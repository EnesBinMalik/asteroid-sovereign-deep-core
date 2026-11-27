import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SpaceAudioEngine } from './audio';
import { MaterialLibrary, createMaterialLibrary } from './materials';
import { PlayerAvatar, createEnesOzturkAvatar } from './playerModel';
import { TextureBundle, createProceduralTextures } from './textures';
import {
  EquipmentId,
  GamePhase,
  HudSnapshot,
  SECTORS,
  SectorId,
} from './types';
import { WorldData, buildAnatolia7World } from './worldBuilder';

// Pre-allocated math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _centerNdc = new THREE.Vector2(0, 0);
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface KineticProjectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  fromEnemy: boolean;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private isSoftwareGl: boolean;

  private textures: TextureBundle;
  private mats: MaterialLibrary;
  private world: WorldData;
  private player: PlayerAvatar;
  private audio: SpaceAudioEngine;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Game & Player State
  private phase: GamePhase = 'title';
  private dockingProgress = 0;
  private selectedTool: EquipmentId = 'hammer';
  private sectorIndex: SectorId = 0;
  private oxygen = 100;
  private pressure = 100;
  private firstPerson = false;

  private playerPos = new THREE.Vector3(0, 0, -6);
  private playerVel = new THREE.Vector3();
  private yaw = Math.PI; // Facing -Z into the station
  private pitch = -0.05;
  private roll = 0;

  private stepDistAccum = 0;
  private swingTimer = 0;
  private rifleCooldown = 0;
  private isMouseDown = false;
  private pointerLocked = false;

  private keys: Record<string, boolean> = {};
  private raycaster = new THREE.Raycaster();
  private welderBeam: THREE.Mesh;
  private particles: SparkParticle[] = [];
  private projectiles: KineticProjectile[] = [];
  private shockwaveRing: THREE.Mesh;
  private shockwaveLife = 0;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private hudEmitTimer = 0;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // 1. Software WebGL detection
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer Setup (ACESFilmic + SRGB + PCFSoftShadowMap)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Studio PMREM Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070e);
    this.scene.fog = new THREE.FogExp2(0x04070e, 0.0028);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmrem.dispose();

    // 4. Camera
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.1, 1200);
    this.camera.position.set(-34, 13, 20);
    this.camera.lookAt(14, 10, -68);

    // 5. Three-Point Solar / Space Lighting Rig (<= 2 shadow casters)
    const sunKey = new THREE.DirectionalLight(0xfff1d6, 2.8);
    sunKey.position.set(85, 65, 35);
    sunKey.castShadow = !this.isSoftwareGl;
    sunKey.shadow.mapSize.set(2048, 2048);
    sunKey.shadow.camera.near = 10;
    sunKey.shadow.camera.far = 260;
    const d = 55;
    sunKey.shadow.camera.left = -d;
    sunKey.shadow.camera.right = d;
    sunKey.shadow.camera.top = d;
    sunKey.shadow.camera.bottom = -d;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.02;
    this.scene.add(sunKey);

    const hemiFill = new THREE.HemisphereLight(0x60a5fa, 0x261d17, 0.55);
    this.scene.add(hemiFill);

    // Subtle interior station accent lights (non-shadow)
    for (const [lx, ly, lz, col, int] of [
      [0, 8, -28, 0x93c5fd, 18],
      [0, 10, -168, 0xfb923c, 22],
      [0, 7, -245, 0x38bdf8, 18],
      [0, 18, -342, 0x38bdf8, 42],
    ] as const) {
      const pt = new THREE.PointLight(col, int, 75, 1.5);
      pt.position.set(lx, ly, lz);
      this.scene.add(pt);
    }

    // 6. Textures, Materials, World, Character & Audio
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.mats = createMaterialLibrary(this.textures, this.isSoftwareGl);
    this.world = buildAnatolia7World(this.mats, this.textures);
    this.scene.add(this.world.root);

    this.player = createEnesOzturkAvatar(this.mats);
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.yaw;
    this.scene.add(this.player.root);

    // Welder plasma beam mesh
    this.welderBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.055, 1, 8),
      this.mats.plasmaBeam
    );
    this.welderBeam.visible = false;
    this.scene.add(this.welderBeam);

    // Hammer magnetic shockwave ring
    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.52, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.shockwaveRing.visible = false;
    this.scene.add(this.shockwaveRing);

    this.audio = new SpaceAudioEngine();

    // 7. Post-Processing Bloom on Hardware GPU
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        0.38,
        0.42,
        0.86
      );
      this.composer.addPass(bloom);
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.tick();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost
    );
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked =
      document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked && this.phase === 'playing') {
      this.isMouseDown = false;
      this.keys = {};
      this.phase = 'paused';
      this.emitHud();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;
    if (e.code === 'Escape') {
      if (this.phase === 'playing') {
        this.isMouseDown = false;
        this.keys = {};
        this.phase = 'paused';
        document.exitPointerLock?.();
        this.emitHud();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }
    if (this.phase !== 'playing') return;

    if (e.code === 'Digit1') this.selectTool('hammer');
    else if (e.code === 'Digit2') this.selectTool('welder');
    else if (e.code === 'Digit3') this.selectTool('rifle');
    else if (e.code === 'KeyV') {
      this.firstPerson = !this.firstPerson;
      this.player.root.visible = !this.firstPerson;
      this.audio.playRadioClick();
      this.emitHud();
    } else if (e.code === 'KeyF') {
      this.tryInteractAirlock();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (this.pointerLocked || this.isMouseDown) {
      const sensitivity = 0.0022;
      this.yaw -= e.movementX * sensitivity;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * sensitivity,
        -1.35,
        1.35
      );
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    if (this.phase === 'playing') {
      if (!this.pointerLocked) {
        this.requestLock();
      }
      this.isMouseDown = true;
      this.triggerPrimaryAction();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.isMouseDown = false;
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    const order: EquipmentId[] = ['hammer', 'welder', 'rifle'];
    const idx = order.indexOf(this.selectedTool);
    const next = (idx + (e.deltaY > 0 ? 1 : 2)) % order.length;
    this.selectTool(order[next]);
  };

  public requestLock(): void {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag look remains active
    }
  }

  public startDockingSequence(): void {
    this.audio.init();
    this.audio.playRadioClick();
    this.phase = 'docking';
    this.dockingProgress = 0;
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.requestLock();
      this.emitHud();
    }
  }

  public restartGame(): void {
    this.oxygen = 100;
    this.pressure = 100;
    this.sectorIndex = 0;
    this.teleportToSector(0);
    for (const r of this.world.repairs) {
      r.repaired = false;
      r.progress = 0;
      (r.beaconMesh.material as THREE.MeshStandardMaterial).color.setHex(0xf59e0b);
      (r.beaconMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xf59e0b);
    }
    for (const d of this.world.drones) {
      d.alive = true;
      d.hp = d.maxHp;
      d.armorHp = 60;
      d.vented = false;
      d.position.copy(d.homePosition);
      d.group.position.copy(d.homePosition);
      d.group.visible = true;
      d.armorShield.visible = true;
    }
    const boss = this.world.boss;
    boss.alive = true;
    boss.hp = boss.maxHp;
    boss.armorHp = 220;
    boss.group.visible = true;
    boss.armorPlates.forEach((p) => (p.visible = true));
    for (const a of this.world.airlocks) {
      a.isOpen = false;
      a.ventTriggered = false;
      a.doorLeft.position.x = -0.92;
      a.doorRight.position.x = 0.92;
    }
    this.phase = 'playing';
    this.requestLock();
    this.emitHud();
  }

  public teleportToSector(sectorId: SectorId): void {
    const s = SECTORS[sectorId];
    this.sectorIndex = sectorId;
    this.playerPos.set(0, s.spawnY, s.spawnZ);
    this.playerVel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.pitch = -0.05;
    this.roll = 0;
    this.oxygen = Math.max(this.oxygen, 75);
    this.pressure = Math.max(this.pressure, 75);
    this.emitHud();
  }

  public selectTool(id: EquipmentId): void {
    if (this.selectedTool === id) return;
    this.selectedTool = id;
    this.player.setActiveTool(id);
    this.audio.playRadioClick();
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  private triggerPrimaryAction(): void {
    if (this.selectedTool === 'hammer') {
      if (this.swingTimer <= 0) {
        this.swingTimer = 0.42;
        this.audio.playHammerSwing();
        this.performHammerStrike();
      }
    } else if (this.selectedTool === 'rifle') {
      if (this.rifleCooldown <= 0) {
        this.rifleCooldown = 0.22;
        this.fireKineticRivet();
      }
    }
  }

  private performHammerStrike(): void {
    this.raycaster.setFromCamera(_centerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.world.raycastTargets, false);
    if (hits.length > 0 && hits[0].distance < 5.5) {
      const hit = hits[0];
      this.audio.playHammerImpact();
      this.spawnSparks(hit.point, 18, 0x38bdf8);

      // Visual shockwave ring at hit point
      this.shockwaveRing.position.copy(hit.point);
      this.shockwaveRing.lookAt(this.camera.position);
      this.shockwaveRing.scale.setScalar(0.4);
      this.shockwaveRing.visible = true;
      this.shockwaveLife = 0.28;

      const ud = hit.object.userData;
      if (ud.droneId) {
        const drone = this.world.drones.find((d) => d.id === ud.droneId);
        if (drone && drone.alive) {
          drone.armorHp = Math.max(0, drone.armorHp - 60);
          if (drone.armorHp <= 0) drone.armorShield.visible = false;
          drone.hp -= 55;
          if (drone.hp <= 0) this.destroyDrone(drone);
        }
      } else if (ud.boss) {
        const boss = this.world.boss;
        if (boss.alive) {
          if (boss.armorHp > 0) {
            boss.armorHp = Math.max(0, boss.armorHp - 95);
            const brokenCount = Math.floor((1 - boss.armorHp / 220) * 4);
            boss.armorPlates.forEach((p, idx) => {
              if (idx < brokenCount) p.visible = false;
            });
          } else {
            boss.hp -= 75;
          }
          if (boss.hp <= 0) this.defeatBoss();
        }
      }
    }
  }

  private fireKineticRivet(): void {
    this.audio.playRifleShot();

    // Get nozzle world position
    const muzzlePos = new THREE.Vector3();
    if (this.firstPerson) {
      muzzlePos.copy(this.camera.position).add(
        _v1.set(0.22, -0.18, -0.5).applyQuaternion(this.camera.quaternion)
      );
    } else {
      this.player.muzzleAnchor.getWorldPosition(muzzlePos);
    }

    const dir = new THREE.Vector3(0, 0, -1)
      .applyQuaternion(this.camera.quaternion)
      .normalize();

    const rivet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.45, 6),
      this.mats.warningAmber
    );
    rivet.quaternion.setFromUnitVectors(_v1.set(0, 1, 0), dir);
    rivet.position.copy(muzzlePos);
    this.scene.add(rivet);

    this.projectiles.push({
      mesh: rivet,
      vel: dir.multiplyScalar(72),
      life: 1.8,
      fromEnemy: false,
    });

    this.spawnSparks(muzzlePos, 4, 0xfbbf24);
  }

  private tryInteractAirlock(): void {
    for (const airlock of this.world.airlocks) {
      if (airlock.position.distanceTo(this.playerPos) < 8.5) {
        airlock.isOpen = !airlock.isOpen;
        this.audio.playAirlockVent();
        if (airlock.isEmergencyVent && airlock.isOpen && !airlock.ventTriggered) {
          airlock.ventTriggered = true;
          // Vacuum blast: suck nearby drones & debris in Layer 3 outward!
          for (const d of this.world.drones) {
            if (d.sectorId === 2 && d.alive) {
              d.vented = true;
            }
          }
          for (const deb of this.world.animated.floatingDebris) {
            deb.vel.set(-16, 2, (Math.random() - 0.5) * 4);
          }
          this.pressure = Math.max(32, this.pressure - 22);
        }
        break;
      }
    }
  }

  private destroyDrone(drone: (typeof this.world.drones)[number]): void {
    drone.alive = false;
    drone.group.visible = false;
    this.spawnSparks(drone.position, 28, 0xf97316);
    this.audio.playHammerImpact();
  }

  private defeatBoss(): void {
    const boss = this.world.boss;
    boss.alive = false;
    boss.laserBeamMesh.visible = false;
    boss.group.visible = false;
    this.spawnSparks(
      boss.position.clone().add(_v1.set(0, 8, 0)),
      65,
      0x38bdf8
    );
    this.audio.playRepairSuccess();
    this.phase = 'victory';
    document.exitPointerLock?.();
    this.emitHud();
  }

  private spawnSparks(pos: THREE.Vector3, count: number, colorHex: number): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const geo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 140) break;
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.2) * 9,
          (Math.random() - 0.5) * 9
        ),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  private detectSector(z: number): SectorId {
    if (z > -58) return 0;
    if (z > -130) return 1;
    if (z > -205) return 2;
    if (z > -285) return 3;
    return 4;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.updateWorldAnimations(dt, elapsed);

    if (this.phase === 'title') {
      // Smooth orbital vista outside Anatolia-7 observation deck framing station, mining lasers & ringed gas giant
      const angle = elapsed * 0.08;
      this.camera.position.set(
        -34 + Math.sin(angle) * 8,
        13 + Math.sin(elapsed * 0.22) * 2.2,
        20 + Math.cos(angle) * 8
      );
      this.camera.lookAt(14, 10, -68);
      this.player.root.visible = false;
    } else if (this.phase === 'docking') {
      this.dockingProgress += dt * 0.55;
      const t = THREE.MathUtils.smoothstep(this.dockingProgress, 0, 1);
      const targetCamPos = _v1.set(0.65, 2.35, -1.8);
      this.camera.position.lerpVectors(_v2.set(-34, 13, 20), targetCamPos, t);
      this.camera.lookAt(0, 1.8, -32);

      if (this.dockingProgress >= 1) {
        this.phase = 'playing';
        this.player.root.visible = !this.firstPerson;
        this.requestLock();
        this.emitHud();
      }
    } else if (this.phase === 'playing') {
      this.updateGameplay(dt, elapsed);
    }

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateWorldAnimations(dt: number, elapsed: number): void {
    const a = this.world.animated;
    a.gasGiant.rotation.y += dt * 0.012;
    a.radarDish.rotation.y += dt * 0.45;
    a.holoRings.rotation.y += dt * 0.7;
    a.holoRings.rotation.z = Math.sin(elapsed * 0.8) * 0.25;

    for (let i = 0; i < a.centrifugeDrums.length; i++) {
      a.centrifugeDrums[i].rotation.z += dt * (i % 2 === 0 ? 0.9 : -0.9);
    }
    for (const ms of a.moltenSpheres) {
      ms.mesh.position.y =
        ms.basePos.y + Math.sin(elapsed * 1.4 + ms.phase) * 0.85;
      ms.mesh.rotation.y += dt * 0.6;
    }

    for (let i = 0; i < a.reactorRings.length; i++) {
      a.reactorRings[i].rotation.x += dt * (0.45 + i * 0.22);
      a.reactorRings[i].rotation.y += dt * (0.35 - i * 0.18);
    }
    a.singularityMesh.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.06);

    for (const laser of a.miningLasers) {
      const pulse = 0.88 + Math.sin(elapsed * 18) * 0.15;
      laser.scale.set(pulse, 1, pulse);
    }

    for (const deb of a.floatingDebris) {
      deb.mesh.rotation.x += dt * 0.4;
      deb.mesh.rotation.y += dt * 0.3;
      if (deb.vel.lengthSq() > 0.01) {
        deb.mesh.position.addScaledVector(deb.vel, dt);
      } else {
        deb.mesh.position.y =
          deb.basePos.y + Math.sin(elapsed + deb.basePos.x) * 0.35;
      }
    }

    // Airlock smooth sliding (transition bulkheads open automatically on approach)
    for (const al of this.world.airlocks) {
      if (!al.isEmergencyVent && this.phase === 'playing') {
        const dist = al.position.distanceTo(this.playerPos);
        if (dist < 7.5 && !al.isOpen) {
          al.isOpen = true;
          this.audio.playAirlockVent();
        }
      }
      const targetOffset = al.isOpen ? 2.4 : 0.92;
      al.doorLeft.position.x = THREE.MathUtils.damp(
        al.doorLeft.position.x,
        -targetOffset,
        6,
        dt
      );
      al.doorRight.position.x = THREE.MathUtils.damp(
        al.doorRight.position.x,
        targetOffset,
        6,
        dt
      );
    }
  }

  private updateGameplay(dt: number, elapsed: number): void {
    const prevSector = this.sectorIndex;
    this.sectorIndex = this.detectSector(this.playerPos.z);
    if (this.sectorIndex !== prevSector) {
      this.audio.playRadioClick();
    }
    const sector = SECTORS[this.sectorIndex];
    const isZeroG = sector.isZeroG;
    const isVacuum = sector.isVacuum;

    // 1. Movement Physics (Zero-G 360° Thrusters vs Magnetic Boot Grounded Walk)
    _euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    const forward = _v1.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const right = _v2.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = _v3.set(0, 1, 0).applyQuaternion(this.camera.quaternion);

    const moveInput =
      (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0);
    const strafeInput =
      (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0);
    const vertInput =
      (this.keys['Space'] ? 1 : 0) -
      (this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? 1 : 0);

    let isThrusting = false;
    if (isZeroG) {
      // 360 Zero-G roll
      if (this.keys['KeyQ']) this.roll += dt * 1.6;
      else if (this.keys['KeyE']) this.roll -= dt * 1.6;
      else this.roll = THREE.MathUtils.damp(this.roll, 0, 2.5, dt);

      const accel = 16;
      if (moveInput !== 0) {
        this.playerVel.addScaledVector(forward, moveInput * accel * dt);
        isThrusting = true;
      }
      if (strafeInput !== 0) {
        this.playerVel.addScaledVector(right, strafeInput * accel * dt);
        isThrusting = true;
      }
      if (vertInput !== 0) {
        this.playerVel.addScaledVector(up, vertInput * accel * dt);
        isThrusting = true;
      }
      // Gentle inertial stabilizer damping
      this.playerVel.multiplyScalar(Math.exp(-1.5 * dt));
      this.playerPos.addScaledVector(this.playerVel, dt);
      this.playerPos.y = THREE.MathUtils.clamp(this.playerPos.y, 0.9, 14.5);
    } else {
      this.roll = THREE.MathUtils.damp(this.roll, 0, 8, dt);
      const flatForward = forward.setY(0).normalize();
      const flatRight = right.setY(0).normalize();
      const walkSpeed = 9.5;

      const targetVx =
        (flatForward.x * moveInput + flatRight.x * strafeInput) * walkSpeed;
      const targetVz =
        (flatForward.z * moveInput + flatRight.z * strafeInput) * walkSpeed;

      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, 12, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, 12, dt);

      // Jump / magnetic disengage
      if (this.keys['Space'] && this.playerPos.y <= 0.1) {
        this.playerVel.y = 6.2;
      }
      this.playerVel.y -= 16 * dt;
      this.playerPos.addScaledVector(this.playerVel, dt);

      if (this.playerPos.y < 0) {
        if (this.playerVel.y < -3) {
          this.audio.playBootStep();
          this.spawnSparks(this.playerPos, 5, 0x38bdf8);
        }
        this.playerPos.y = 0;
        this.playerVel.y = 0;
      }

      // Magnetic boot step cadence ("tok-klik" + micro-sparks)
      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (this.playerPos.y <= 0.05 && horizSpeed > 1.2) {
        this.stepDistAccum += horizSpeed * dt;
        if (this.stepDistAccum > 2.3) {
          this.stepDistAccum = 0;
          this.audio.playBootStep();
          this.spawnSparks(this.playerPos, 3, 0x67e8f9);
        }
      }
    }

    // Clamp player inside station bounds
    const maxW = this.sectorIndex === 4 ? 36 : this.sectorIndex === 1 ? 8 : 15;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -maxW, maxW);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -372, 6);

    // Update Enes Öztürk Avatar & Camera
    this.player.root.position.copy(this.playerPos);
    this.player.root.rotation.y = this.yaw + Math.PI;
    this.player.headGroup.rotation.x = -this.pitch * 0.45;

    if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
    if (this.rifleCooldown > 0)
      this.rifleCooldown = Math.max(0, this.rifleCooldown - dt);

    const isWelding =
      this.isMouseDown && this.selectedTool === 'welder';
    this.player.updateAnimation(
      dt,
      elapsed,
      this.playerVel.length(),
      isZeroG,
      isThrusting,
      this.swingTimer > 0 ? 1 - this.swingTimer / 0.42 : 0,
      this.isMouseDown
    );

    if (this.firstPerson) {
      this.camera.position.set(
        this.playerPos.x,
        this.playerPos.y + 1.68,
        this.playerPos.z
      );
    } else {
      // Over-the-shoulder EVA camera showing Enes Öztürk's suit & thruster pack
      const camOffset = _v1
        .set(0.68, 2.05, 3.15)
        .applyAxisAngle(_v2.set(0, 1, 0), this.yaw);
      const desired = _v3.copy(this.playerPos).add(camOffset);
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        desired.x,
        14,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        desired.y,
        14,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        desired.z,
        14,
        dt
      );
    }

    // 2. Continuous Tool Action (Welder Beam & Auto-Rifle)
    if (isWelding) {
      this.updatePlasmaWelder(dt);
    } else {
      this.welderBeam.visible = false;
    }

    if (this.isMouseDown && this.selectedTool === 'rifle' && this.rifleCooldown <= 0) {
      this.rifleCooldown = 0.22;
      this.fireKineticRivet();
    }

    // 3. Oxygen & Pressure Integrity Simulation
    const unsealedInSector = this.world.repairs.some(
      (r) => r.sectorId === this.sectorIndex && !r.repaired
    );
    if (isVacuum || unsealedInSector) {
      this.oxygen = Math.max(0, this.oxygen - dt * (isVacuum ? 0.65 : 0.3));
    } else {
      this.oxygen = Math.min(100, this.oxygen + dt * 4.5);
      this.pressure = Math.min(100, this.pressure + dt * 2.5);
    }

    if (this.oxygen <= 0 || this.pressure <= 0) {
      this.phase = 'defeat';
      document.exitPointerLock?.();
      this.emitHud();
      return;
    }

    // 4. Update Drones, Boss, Projectiles, Particles
    const inCombat = this.updateDronesAndBoss(dt, elapsed);
    this.updateProjectilesAndParticles(dt);

    // 5. Update Audio Bus
    this.audio.update(
      dt,
      isVacuum,
      inCombat,
      this.oxygen,
      this.pressure,
      isZeroG && isThrusting,
      isWelding
    );

    // 6. Emit HUD state smoothly at ~15Hz
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.066) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePlasmaWelder(dt: number): void {
    this.raycaster.setFromCamera(_centerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.world.raycastTargets,
      false
    );

    const muzzlePos = new THREE.Vector3();
    if (this.firstPerson) {
      muzzlePos
        .copy(this.camera.position)
        .add(_v1.set(0.22, -0.18, -0.5).applyQuaternion(this.camera.quaternion));
    } else {
      this.player.muzzleAnchor.getWorldPosition(muzzlePos);
    }

    let endPos = muzzlePos
      .clone()
      .add(
        _v1
          .set(0, 0, -10)
          .applyQuaternion(this.camera.quaternion)
      );

    if (hits.length > 0 && hits[0].distance < 11.5) {
      endPos = hits[0].point;
      if (Math.random() < 0.45) {
        this.spawnSparks(endPos, 2, 0x38bdf8);
      }

      const ud = hits[0].object.userData;
      if (ud.repairId) {
        const rep = this.world.repairs.find((r) => r.id === ud.repairId);
        if (rep && !rep.repaired) {
          rep.progress = Math.min(1, rep.progress + dt * 0.55);
          if (rep.progress >= 1) {
            rep.repaired = true;
            (rep.beaconMesh.material as THREE.MeshStandardMaterial).color.setHex(
              0x38bdf8
            );
            (rep.beaconMesh.material as THREE.MeshStandardMaterial).emissive.setHex(
              0x0ea5e9
            );
            this.pressure = Math.min(100, this.pressure + 25);
            this.oxygen = Math.min(100, this.oxygen + 20);
            this.audio.playRepairSuccess();
            this.spawnSparks(endPos, 22, 0x38bdf8);
          }
        }
      } else if (ud.droneId) {
        const drone = this.world.drones.find((d) => d.id === ud.droneId);
        if (drone && drone.alive) {
          drone.hp -= dt * 52;
          if (drone.hp <= 0) this.destroyDrone(drone);
        }
      } else if (ud.boss) {
        const boss = this.world.boss;
        if (boss.alive) {
          boss.hp -= dt * (boss.armorHp > 0 ? 18 : 48);
          if (boss.hp <= 0) this.defeatBoss();
        }
      }
    }

    const dist = muzzlePos.distanceTo(endPos);
    this.welderBeam.visible = true;
    this.welderBeam.position.lerpVectors(muzzlePos, endPos, 0.5);
    this.welderBeam.scale.set(1, dist, 1);
    this.welderBeam.quaternion.setFromUnitVectors(
      _v1.set(0, 1, 0),
      _v2.subVectors(endPos, muzzlePos).normalize()
    );
  }

  private updateDronesAndBoss(dt: number, elapsed: number): boolean {
    let inCombat = false;

    for (const r of this.world.repairs) {
      if (!r.repaired) {
        r.ringMesh.rotation.y += dt * 1.4;
        r.beaconMesh.rotation.y += dt * 2.5;
      }
    }

    for (const d of this.world.drones) {
      if (!d.alive) continue;

      if (d.vented) {
        // Sucked out through emergency airlock into deep space!
        d.position.x -= dt * 28;
        d.group.position.copy(d.position);
        d.group.rotation.z += dt * 6;
        if (d.position.x < -75) {
          d.alive = false;
          d.group.visible = false;
        }
        continue;
      }

      const dist = d.position.distanceTo(this.playerPos);
      if (dist < 42) {
        inCombat = true;
        d.group.lookAt(this.playerPos.x, this.playerPos.y + 1.1, this.playerPos.z);
        d.drillLeft.rotation.z += dt * 12;
        d.drillRight.rotation.z -= dt * 12;

        // Orbit & approach smoothly
        if (dist > 9) {
          _v1.subVectors(this.playerPos, d.position).normalize();
          d.position.addScaledVector(_v1, dt * 3.8);
        }
        d.position.y =
          d.homePosition.y + Math.sin(elapsed * 2 + d.homePosition.x) * 0.65;
        d.group.position.copy(d.position);

        d.fireCooldown -= dt;
        if (d.fireCooldown <= 0 && dist < 34) {
          d.fireCooldown = 2.4 + Math.random() * 0.9;
          this.fireEnemyBolt(d.position, this.playerPos);
        }
      }
    }

    // Core Borer Boss (Layer 5)
    const boss = this.world.boss;
    if (boss.alive && this.sectorIndex === 4) {
      inCombat = true;
      boss.drillCrown.rotation.y += dt * 2.8;

      const toPlayer = _v1.subVectors(this.playerPos, boss.position);
      toPlayer.y = 0;
      const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
      boss.group.rotation.y = THREE.MathUtils.damp(
        boss.group.rotation.y,
        targetYaw,
        1.8,
        dt
      );

      // Periodic sweeping mining laser attack
      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        boss.isSweepingLaser = !boss.isSweepingLaser;
        boss.attackTimer = boss.isSweepingLaser ? 2.6 : 3.2;
        boss.laserBeamMesh.visible = boss.isSweepingLaser;
      }

      if (boss.isSweepingLaser) {
        boss.laserSweepAngle += dt * 0.9;
        boss.laserBeamMesh.rotation.y = Math.sin(boss.laserSweepAngle) * 0.55;
        // Check if laser grazes player
        const bossToPlayer = _v2
          .subVectors(this.playerPos, boss.position)
          .normalize();
        const beamDir = _v3
          .set(0, 0, 1)
          .applyEuler(
            _euler.set(0, boss.group.rotation.y + boss.laserBeamMesh.rotation.y, 0)
          );
        if (
          bossToPlayer.dot(beamDir) > 0.965 &&
          this.playerPos.y < 3.5 &&
          this.playerPos.distanceTo(boss.position) < 42
        ) {
          this.pressure = Math.max(0, this.pressure - dt * 16);
        }
      } else if (Math.random() < dt * 0.9) {
        this.fireEnemyBolt(
          boss.position.clone().add(_v2.set(0, 9.5, 0)),
          this.playerPos
        );
      }
    }

    return inCombat;
  }

  private fireEnemyBolt(from: THREE.Vector3, target: THREE.Vector3): void {
    const dir = _v1
      .subVectors(target.clone().add(_v2.set(0, 1.0, 0)), from)
      .normalize();
    const bolt = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      this.mats.laserRed
    );
    bolt.position.copy(from);
    this.scene.add(bolt);
    this.projectiles.push({
      mesh: bolt,
      vel: dir.clone().multiplyScalar(28),
      life: 2.5,
      fromEnemy: true,
    });
  }

  private updateProjectilesAndParticles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      let remove = p.life <= 0;

      if (p.fromEnemy) {
        if (
          p.mesh.position.distanceTo(
            _v1.copy(this.playerPos).add(_v2.set(0, 1.1, 0))
          ) < 1.05
        ) {
          this.pressure = Math.max(0, this.pressure - 9);
          this.audio.playDamageHit();
          this.spawnSparks(p.mesh.position, 8, 0xff3b30);
          remove = true;
        }
      } else {
        // Player Kinetic Rivet collision
        for (const d of this.world.drones) {
          if (d.alive && p.mesh.position.distanceTo(d.position) < 1.35) {
            const dmg = d.armorHp > 0 ? 18 : 38;
            d.hp -= dmg;
            this.spawnSparks(p.mesh.position, 10, 0xfbbf24);
            if (d.hp <= 0) this.destroyDrone(d);
            remove = true;
            break;
          }
        }
        const boss = this.world.boss;
        if (
          !remove &&
          boss.alive &&
          p.mesh.position.distanceTo(
            _v1.copy(boss.position).add(_v2.set(0, 8.5, 0))
          ) < 5.2
        ) {
          const dmg = boss.armorHp > 0 ? 14 : 46;
          boss.hp -= dmg;
          this.spawnSparks(p.mesh.position, 12, 0xfbbf24);
          if (boss.hp <= 0) this.defeatBoss();
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const sp = this.particles[i];
      sp.life -= dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.scale.setScalar(Math.max(0.01, sp.life / sp.maxLife));
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        this.particles.splice(i, 1);
      }
    }

    if (this.shockwaveLife > 0) {
      this.shockwaveLife -= dt;
      const prog = 1 - this.shockwaveLife / 0.28;
      this.shockwaveRing.scale.setScalar(0.5 + prog * 5.2);
      if (this.shockwaveLife <= 0) {
        this.shockwaveRing.visible = false;
      }
    }
  }

  private emitHud(): void {
    const boss = this.world.boss;
    const sector = SECTORS[this.sectorIndex];
    const allRepaired = this.world.repairs.every((r) => r.repaired);

    this.onHudUpdate({
      oxygen: Math.round(this.oxygen),
      pressure: Math.round(this.pressure),
      selectedTool: this.selectedTool,
      sectorIndex: this.sectorIndex,
      isZeroG: sector.isZeroG,
      isVacuum: sector.isVacuum,
      inCombat: this.sectorIndex === 4 && boss.alive,
      bossHealthRatio:
        this.sectorIndex === 4 && boss.alive
          ? Math.max(0, boss.hp / boss.maxHp)
          : null,
      allSectorsComplete: allRepaired && !boss.alive,
      phase: this.phase,
      audioMuted: this.audio.isMuted(),
      firstPerson: this.firstPerson,
      pointerLocked: this.pointerLocked,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener(
      'pointerlockchange',
      this.handlePointerLockChange
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.handleContextLost
    );

    this.audio.dispose();
    this.textures.dispose();
    this.mats.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
