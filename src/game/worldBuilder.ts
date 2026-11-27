import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { TextureBundle } from './textures';
import {
  CoreBorerBoss,
  InteractiveAirlock,
  MiningDrone,
  RepairTarget,
  createCoreBorerBoss,
  createInteractiveAirlock,
  createMiningDrone,
  createRepairTarget,
} from './enemiesAndProps';

export interface AnimatedWorldRefs {
  gasGiant: THREE.Mesh;
  planetRing: THREE.Mesh;
  radarDish: THREE.Group;
  holoRings: THREE.Group;
  centrifugeDrums: THREE.Mesh[];
  moltenSpheres: { mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number }[];
  reactorRings: THREE.Mesh[];
  singularityMesh: THREE.Mesh;
  miningLasers: THREE.Mesh[];
  floatingDebris: { mesh: THREE.Mesh; basePos: THREE.Vector3; vel: THREE.Vector3 }[];
}

export interface WorldData {
  root: THREE.Group;
  repairs: RepairTarget[];
  drones: MiningDrone[];
  boss: CoreBorerBoss;
  airlocks: InteractiveAirlock[];
  animated: AnimatedWorldRefs;
  raycastTargets: THREE.Object3D[];
}

export function buildAnatolia7World(
  mats: MaterialLibrary,
  textures: TextureBundle
): WorldData {
  const root = new THREE.Group();
  const repairs: RepairTarget[] = [];
  const drones: MiningDrone[] = [];
  const airlocks: InteractiveAirlock[] = [];
  const raycastTargets: THREE.Object3D[] = [];

  const centrifugeDrums: THREE.Mesh[] = [];
  const moltenSpheres: { mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number }[] = [];
  const reactorRings: THREE.Mesh[] = [];
  const miningLasers: THREE.Mesh[] = [];
  const floatingDebris: { mesh: THREE.Mesh; basePos: THREE.Vector3; vel: THREE.Vector3 }[] = [];

  // =========================================================================
  // 0. DEEP SPACE VISTA: STARFIELD, NEBULA DOME, RINGED GAS GIANT, ASTEROID
  // =========================================================================
  // Subtle procedural nebula sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {},
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float band = smoothstep(-0.35, 0.55, vDir.y + vDir.x * 0.35);
        vec3 deepSpace = vec3(0.015, 0.022, 0.042);
        vec3 cosmicSlate = vec3(0.045, 0.068, 0.115);
        vec3 warmDust = vec3(0.085, 0.052, 0.032);
        float dustWave = sin(vDir.x * 4.5 + vDir.z * 3.0) * 0.5 + 0.5;
        vec3 col = mix(deepSpace, cosmicSlate, band * 0.65);
        col = mix(col, warmDust, dustWave * (1.0 - abs(vDir.y)) * 0.25);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(780, 32, 24), skyMat);
  root.add(skyDome);

  // Instanced Starfield (3,200 crisp stars with subtle color variation)
  const starCount = 3200;
  const starGeo = new THREE.OctahedronGeometry(0.48, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
  const dummy = new THREE.Object3D();
  const sColor = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = 520 + Math.random() * 190;
    dummy.position.set(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
    const sc = 0.4 + Math.random() * 1.4;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);

    const tint = Math.random();
    if (tint > 0.78) sColor.setHex(0xfde68a);
    else if (tint > 0.55) sColor.setHex(0xbae6fd);
    else sColor.setHex(0xf8fafc);
    stars.setColorAt(i, sColor);
  }
  stars.instanceMatrix.needsUpdate = true;
  if (stars.instanceColor) stars.instanceColor.needsUpdate = true;
  stars.computeBoundingSphere();
  root.add(stars);

  // Colossal Ringed Gas Giant in the vista (seen from Title Screen, Layer 1 & Layer 2)
  const planetGroup = new THREE.Group();
  planetGroup.position.set(145, 78, -210);
  root.add(planetGroup);

  const gasGiant = new THREE.Mesh(
    new THREE.SphereGeometry(92, 48, 36),
    new THREE.MeshStandardMaterial({
      map: textures.gasGiantAlbedo,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  planetGroup.add(gasGiant);

  const planetRing = new THREE.Mesh(
    new THREE.RingGeometry(118, 210, 80, 2),
    new THREE.MeshBasicMaterial({
      map: textures.planetRingAlbedo,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  planetRing.rotation.x = Math.PI * 0.42;
  planetRing.rotation.y = 0.25;
  planetGroup.add(planetRing);

  // Massive Iron-Nickel Asteroid Base Hull & Surrounding Asteroid Boulders
  const asteroidMass = new THREE.Mesh(
    new THREE.DodecahedronGeometry(95, 2),
    mats.asteroidRock
  );
  asteroidMass.scale.set(1.2, 0.55, 2.9);
  asteroidMass.position.set(0, -56, -185);
  asteroidMass.receiveShadow = true;
  root.add(asteroidMass);

  // Instanced floating asteroid chunks around station perimeter
  const boulderCount = 90;
  const boulderGeo = new THREE.DodecahedronGeometry(2.6, 1);
  const boulders = new THREE.InstancedMesh(boulderGeo, mats.asteroidRock, boulderCount);
  for (let i = 0; i < boulderCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    dummy.position.set(
      side * (34 + Math.random() * 95),
      -18 + Math.random() * 68,
      15 - Math.random() * 390
    );
    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    const sc = 0.6 + Math.random() * 2.4;
    dummy.scale.set(sc, sc * (0.7 + Math.random() * 0.5), sc);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
  }
  boulders.instanceMatrix.needsUpdate = true;
  boulders.computeBoundingSphere();
  root.add(boulders);

  // Distant Mining Lasers boring into the asteroid depths (visible on opening screen)
  for (const [lx, lz] of [
    [-28, -42],
    [32, -88],
  ]) {
    const rig = new THREE.Group();
    rig.position.set(lx, 24, lz);
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 2.2, 6, 8),
      mats.titaniumHull
    );
    rig.add(housing);
    const foil = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 2.2, 8),
      mats.goldFoil
    );
    foil.position.y = 1;
    rig.add(foil);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.35, 48, 12),
      mats.warningAmber
    );
    beam.position.y = -24;
    rig.add(beam);
    miningLasers.push(beam);
    root.add(rig);
  }

  // Helper to build titanium deck + walls cleanly
  const addDeckFloor = (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    mat: THREE.Material = mats.deckGrating
  ) => {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), mat);
    floor.position.set(x, y - 0.25, z);
    floor.receiveShadow = true;
    root.add(floor);
    return floor;
  };

  // =========================================================================
  // LAYER 1: KENETLENME İSKELESİ VE ANA KOMUTA KÖPRÜSÜ (z: 10 to -58)
  // =========================================================================
  addDeckFloor(0, 0, -24, 34, 68, mats.deckGrating);
  // Roof truss ribs
  for (let z = 6; z >= -54; z -= 12) {
    const archLeft = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 11, 1.4),
      mats.titaniumHull
    );
    archLeft.position.set(-16.5, 5.5, z);
    archLeft.castShadow = true;
    const archRight = archLeft.clone();
    archRight.position.x = 16.5;
    const crossBeam = new THREE.Mesh(
      new THREE.BoxGeometry(34, 1.1, 1.4),
      mats.titaniumHull
    );
    crossBeam.position.set(0, 11.2, z);
    root.add(archLeft, archRight, crossBeam);
  }

  // Giant Armored Observation Windows on right/left framing the gas giant
  const obsGlassRight = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 9.5),
    mats.armoredGlass
  );
  obsGlassRight.rotation.y = -Math.PI / 2;
  obsGlassRight.position.set(16.6, 5.5, -24);
  obsGlassRight.renderOrder = 2;
  root.add(obsGlassRight);

  const obsGlassLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 9.5),
    mats.armoredGlass
  );
  obsGlassLeft.rotation.y = Math.PI / 2;
  obsGlassLeft.position.set(-16.6, 5.5, -24);
  obsGlassLeft.renderOrder = 2;
  root.add(obsGlassLeft);

  // Docked Exploration Shuttle (Composite 8-part spacecraft in Docking Bay)
  const shuttleGroup = new THREE.Group();
  shuttleGroup.position.set(-9.5, 1.6, -12);
  shuttleGroup.rotation.y = 0.28;
  root.add(shuttleGroup);

  const sHull = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.2, 9.6),
    mats.titaniumHull
  );
  sHull.castShadow = true;
  shuttleGroup.add(sHull);
  const sNose = new THREE.Mesh(
    new THREE.ConeGeometry(2.1, 3.8, 6),
    mats.darkArmor
  );
  sNose.rotation.x = Math.PI / 2;
  sNose.position.z = 6.6;
  shuttleGroup.add(sNose);
  const sCanopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 16, 12),
    mats.goldVisor
  );
  sCanopy.scale.set(1.2, 0.7, 1.6);
  sCanopy.position.set(0, 0.9, 3.6);
  shuttleGroup.add(sCanopy);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.25, 4.2),
      mats.titaniumHull
    );
    wing.position.set(side * 3.6, -0.2, -1.5);
    shuttleGroup.add(wing);
    const engine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.8, 2.4, 14),
      mats.copperTrim
    );
    engine.rotation.x = Math.PI / 2;
    engine.position.set(side * 1.3, 0, -5.4);
    shuttleGroup.add(engine);
  }

  // Central Holographic Command Table (Ana Komuta Köprüsü)
  const holoTableBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 3.2, 1.0, 16),
    mats.darkArmor
  );
  holoTableBase.position.set(0, 0.5, -34);
  holoTableBase.castShadow = true;
  root.add(holoTableBase);

  const holoMapDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.5, 0.08, 32),
    new THREE.MeshBasicMaterial({ map: textures.holoMapTexture })
  );
  holoMapDisc.position.set(0, 1.04, -34);
  root.add(holoMapDisc);

  const holoRings = new THREE.Group();
  holoRings.position.set(0, 2.2, -34);
  root.add(holoRings);
  for (let i = 0; i < 3; i++) {
    const hr = new THREE.Mesh(
      new THREE.TorusGeometry(0.9 + i * 0.42, 0.03, 8, 32),
      mats.cyanEnergy
    );
    hr.rotation.x = i * 0.6;
    holoRings.add(hr);
  }

  // Layer 1 Repair Target: Flickering Gravity Stabilizer
  const rep1 = createRepairTarget(
    'rep-1-gen',
    0,
    'generator',
    new THREE.Vector3(8.5, 0, -34),
    mats
  );
  repairs.push(rep1);
  root.add(rep1.group);
  raycastTargets.push(rep1.hitMesh);

  // Airlock 1 -> Layer 2
  const airlock1 = createInteractiveAirlock(
    'airlock-1',
    0,
    new THREE.Vector3(0, 0, -56),
    false,
    mats
  );
  airlocks.push(airlock1);
  root.add(airlock1.group);
  raycastTargets.push(airlock1.consoleMesh);

  // =========================================================================
  // LAYER 2: DIŞ GÖVDE GÜNEŞ PANELLERİ VE İLETİŞİM KULESİ (z: -58 to -130)
  // =========================================================================
  // Exterior Gold-Foil Truss Walkways (Zero-G Vacuum)
  const trussWalkway = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 0.6, 72),
    mats.titaniumHull
  );
  trussWalkway.position.set(0, -0.3, -94);
  trussWalkway.receiveShadow = true;
  root.add(trussWalkway);

  // Gold Kapton Foil thermal spine modules along walkway
  for (let z = -66; z >= -122; z -= 14) {
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.4, 6.2),
      mats.goldFoil
    );
    spine.position.set(0, -1.3, z);
    root.add(spine);
  }

  // 4 Massive Articulated Solar Wings extending outward into deep space
  for (const [sx, sz, rotZ] of [
    [-16, -78, 0.12],
    [16, -78, -0.12],
    [-16, -110, -0.1],
    [16, -110, 0.1],
  ]) {
    const wingArm = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.25, 8.5),
      mats.solarPanel
    );
    wingArm.position.set(sx, 2.2, sz);
    wingArm.rotation.z = rotZ;
    wingArm.castShadow = true;
    root.add(wingArm);

    const boom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 26, 8),
      mats.goldFoil
    );
    boom.rotation.z = Math.PI / 2;
    boom.position.set(sx, 2.2, sz);
    root.add(boom);
  }

  // Rotating Deep Space Comms Radar Tower
  const commsTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.8, 11, 10),
    mats.titaniumHull
  );
  commsTower.position.set(-10, 5.5, -94);
  root.add(commsTower);

  const radarDish = new THREE.Group();
  radarDish.position.set(-10, 11.5, -94);
  const dishBowl = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.36),
    mats.titaniumHull
  );
  dishBowl.rotation.x = Math.PI * 0.65;
  radarDish.add(dishBowl);
  const dishFeed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.35, 3.2, 8),
    mats.copperTrim
  );
  dishFeed.rotation.x = Math.PI * 0.15;
  dishFeed.position.set(0, 1.0, 1.4);
  radarDish.add(dishFeed);
  root.add(radarDish);

  // Layer 2 Repairs: 2 Severed Power Conduits + 1 Hull Breach
  const rep2a = createRepairTarget(
    'rep-2-conduit-a',
    1,
    'conduit',
    new THREE.Vector3(3.6, 0, -80),
    mats,
    -Math.PI / 2
  );
  const rep2b = createRepairTarget(
    'rep-2-conduit-b',
    1,
    'conduit',
    new THREE.Vector3(-3.6, 0, -108),
    mats,
    Math.PI / 2
  );
  repairs.push(rep2a, rep2b);
  root.add(rep2a.group, rep2b.group);
  raycastTargets.push(rep2a.hitMesh, rep2b.hitMesh);

  // Layer 2 Rogue Maintenance Drones
  for (const [dx, dy, dz] of [
    [6, 4.5, -84],
    [-6, 3.5, -104],
  ]) {
    const d = createMiningDrone(
      `drone-2-${drones.length}`,
      1,
      new THREE.Vector3(dx, dy, dz),
      mats
    );
    drones.push(d);
    root.add(d.group);
    raycastTargets.push(d.hitMesh);
  }

  const airlock2 = createInteractiveAirlock(
    'airlock-2',
    1,
    new THREE.Vector3(0, 0, -128),
    false,
    mats
  );
  airlocks.push(airlock2);
  root.add(airlock2.group);
  raycastTargets.push(airlock2.consoleMesh);

  // =========================================================================
  // LAYER 3: SIFIR YERÇEKİMİ CEVHER RAFİNERİSİ (z: -130 to -205)
  // =========================================================================
  addDeckFloor(0, 0, -167, 36, 75, mats.deckGrating);
  // Refinery armored side walls & ceiling catwalk
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 16, 75),
      mats.titaniumHull
    );
    wall.position.set(side * 18.5, 8, -167);
    root.add(wall);
  }
  const refCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(38, 1.0, 75),
    mats.darkArmor
  );
  refCeiling.position.set(0, 16.5, -167);
  root.add(refCeiling);

  // Rotating Centrifuge Drums + Floating Molten Ore Spheres
  for (const [cz, cx] of [
    [-152, -7],
    [-176, 7],
  ]) {
    const drum = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.52, 14, 36),
      mats.copperTrim
    );
    drum.position.set(cx, 7.2, cz);
    root.add(drum);
    centrifugeDrums.push(drum);

    const ore = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 24, 24),
      mats.moltenOre
    );
    ore.position.set(cx, 7.2, cz);
    root.add(ore);
    moltenSpheres.push({
      mesh: ore,
      basePos: ore.position.clone(),
      phase: Math.random() * Math.PI * 2,
    });
  }

  // Loose floating ore crates / debris (can be vented out via Emergency Airlock!)
  for (let i = 0; i < 10; i++) {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.1, 1.1),
      i % 2 === 0 ? mats.goldFoil : mats.titaniumHull
    );
    crate.position.set(
      (Math.random() - 0.5) * 18,
      2.5 + Math.random() * 8,
      -145 - Math.random() * 48
    );
    root.add(crate);
    floatingDebris.push({
      mesh: crate,
      basePos: crate.position.clone(),
      vel: new THREE.Vector3(),
    });
  }

  // Layer 3 Repairs: 2 Meteor Hull Breaches
  const rep3a = createRepairTarget(
    'rep-3-breach-a',
    2,
    'breach',
    new THREE.Vector3(-17.4, 3.2, -158),
    mats,
    Math.PI / 2
  );
  const rep3b = createRepairTarget(
    'rep-3-breach-b',
    2,
    'breach',
    new THREE.Vector3(17.4, 5.2, -184),
    mats,
    -Math.PI / 2
  );
  repairs.push(rep3a, rep3b);
  root.add(rep3a.group, rep3b.group);
  raycastTargets.push(rep3a.hitMesh, rep3b.hitMesh);

  // Emergency Airlock on the side wall (opening it vents drones/debris into vacuum!)
  const emergencyAirlock = createInteractiveAirlock(
    'airlock-emergency-3',
    2,
    new THREE.Vector3(-17.8, 0.5, -172),
    true,
    mats
  );
  emergencyAirlock.group.rotation.y = Math.PI / 2;
  airlocks.push(emergencyAirlock);
  root.add(emergencyAirlock.group);
  raycastTargets.push(emergencyAirlock.consoleMesh);

  // Layer 3 Rogue Drones
  for (const [dx, dy, dz] of [
    [-4, 5, -154],
    [5, 6.5, -172],
    [0, 4.5, -190],
  ]) {
    const d = createMiningDrone(
      `drone-3-${drones.length}`,
      2,
      new THREE.Vector3(dx, dy, dz),
      mats
    );
    drones.push(d);
    root.add(d.group);
    raycastTargets.push(d.hitMesh);
  }

  const airlock3 = createInteractiveAirlock(
    'airlock-3',
    2,
    new THREE.Vector3(0, 0, -203),
    false,
    mats
  );
  airlocks.push(airlock3);
  root.add(airlock3.group);
  raycastTargets.push(airlock3.consoleMesh);

  // =========================================================================
  // LAYER 4: DERİN ÇEKİRDEK KAZI TÜNELLERİ (z: -205 to -285)
  // =========================================================================
  addDeckFloor(0, 0, -245, 22, 80, mats.deckGrating);
  // Claustrophobic asteroid cavern walls with titanium ribs & crystal veins
  for (const side of [-1, 1]) {
    const rockWall = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 13, 80),
      mats.asteroidRock
    );
    rockWall.position.set(side * 12.2, 5.5, -245);
    rockWall.receiveShadow = true;
    root.add(rockWall);
  }
  const cavernRoof = new THREE.Mesh(
    new THREE.BoxGeometry(26, 4.0, 80),
    mats.asteroidRock
  );
  cavernRoof.position.set(0, 12.5, -245);
  root.add(cavernRoof);

  // Instanced glowing crystal veins embedded along the deep core rock walls
  const crystalCount = 36;
  const crystalGeo = new THREE.OctahedronGeometry(0.85, 0);
  const crystals = new THREE.InstancedMesh(crystalGeo, mats.crystalVein, crystalCount);
  for (let i = 0; i < crystalCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    dummy.position.set(
      side * (9.6 + Math.random() * 0.6),
      1.2 + Math.random() * 7.5,
      -210 - (i / crystalCount) * 70
    );
    dummy.rotation.set(Math.random(), Math.random(), Math.random());
    dummy.scale.set(0.6, 1.8 + Math.random() * 1.4, 0.6);
    dummy.updateMatrix();
    crystals.setMatrixAt(i, dummy.matrix);
  }
  crystals.instanceMatrix.needsUpdate = true;
  crystals.computeBoundingSphere();
  root.add(crystals);

  // Titanium tunnel support ribs
  for (let z = -212; z >= -278; z -= 11) {
    const ribL = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 10.5, 1.1),
      mats.titaniumHull
    );
    ribL.position.set(-9.4, 5.2, z);
    const ribR = ribL.clone();
    ribR.position.x = 9.4;
    const ribTop = new THREE.Mesh(
      new THREE.BoxGeometry(20, 1.0, 1.1),
      mats.titaniumHull
    );
    ribTop.position.set(0, 10.2, z);
    root.add(ribL, ribR, ribTop);
  }

  // Layer 4 Repairs: 2 Gravity/Seismic Stabilizers
  const rep4a = createRepairTarget(
    'rep-4-gen-a',
    3,
    'generator',
    new THREE.Vector3(-6.2, 0, -234),
    mats
  );
  const rep4b = createRepairTarget(
    'rep-4-gen-b',
    3,
    'generator',
    new THREE.Vector3(6.2, 0, -262),
    mats
  );
  repairs.push(rep4a, rep4b);
  root.add(rep4a.group, rep4b.group);
  raycastTargets.push(rep4a.hitMesh, rep4b.hitMesh);

  // Layer 4 Mining Drones
  for (const [dx, dy, dz] of [
    [0, 2.8, -228],
    [-4, 3.2, -248],
    [4, 2.8, -268],
  ]) {
    const d = createMiningDrone(
      `drone-4-${drones.length}`,
      3,
      new THREE.Vector3(dx, dy, dz),
      mats
    );
    drones.push(d);
    root.add(d.group);
    raycastTargets.push(d.hitMesh);
  }

  const airlock4 = createInteractiveAirlock(
    'airlock-4',
    3,
    new THREE.Vector3(0, 0, -283),
    false,
    mats
  );
  airlocks.push(airlock4);
  root.add(airlock4.group);
  raycastTargets.push(airlock4.consoleMesh);

  // =========================================================================
  // LAYER 5: MERKEZ YERÇEKİMİ REAKTÖRÜ & THE CORE BORER BOSS (z: -285 to -385)
  // =========================================================================
  // Monumental Circular Reactor Arena Floor
  const arenaFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(42, 44, 1.2, 48),
    mats.deckGrating
  );
  arenaFloor.position.set(0, -0.6, -336);
  arenaFloor.receiveShadow = true;
  root.add(arenaFloor);

  // Arena Cover Pylons
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 4.2, 2.2),
      mats.titaniumHull
    );
    pylon.position.set(
      Math.cos(ang) * 22,
      2.1,
      -336 + Math.sin(ang) * 22
    );
    pylon.rotation.y = -ang;
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    root.add(pylon);
  }

  // Outer Reactor Containment Wall Ring
  const arenaWall = new THREE.Mesh(
    new THREE.CylinderGeometry(43, 43, 36, 36, 1, true),
    mats.asteroidRock
  );
  arenaWall.material = mats.asteroidRock.clone();
  arenaWall.material.side = THREE.BackSide;
  arenaWall.position.set(0, 16, -336);
  root.add(arenaWall);

  // 3 Colossal Rotating Concentric Singularity Reactor Rings
  const ringConfigs: [number, number, THREE.Material][] = [
    [16, 0.85, mats.titaniumHull],
    [12.5, 0.7, mats.copperTrim],
    [9.0, 0.55, mats.goldFoil],
  ];
  for (const [r, tube, mat] of ringConfigs) {
    const rMesh = new THREE.Mesh(
      new THREE.TorusGeometry(r, tube, 14, 48),
      mat
    );
    rMesh.position.set(0, 22, -356);
    root.add(rMesh);
    reactorRings.push(rMesh);
  }

  const singularityMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.6, 32, 32),
    mats.singularityCore
  );
  singularityMesh.position.set(0, 22, -356);
  root.add(singularityMesh);

  // Layer 5 Repairs (Reactor Plasma Leaks)
  const rep5a = createRepairTarget(
    'rep-5-gen-a',
    4,
    'generator',
    new THREE.Vector3(-14, 0, -324),
    mats
  );
  const rep5b = createRepairTarget(
    'rep-5-gen-b',
    4,
    'generator',
    new THREE.Vector3(14, 0, -324),
    mats
  );
  repairs.push(rep5a, rep5b);
  root.add(rep5a.group, rep5b.group);
  raycastTargets.push(rep5a.hitMesh, rep5b.hitMesh);

  // 20-meter Heavy Asteroid Excavation Machine (The Core Borer Boss)
  const boss = createCoreBorerBoss(new THREE.Vector3(0, 0, -350), mats);
  root.add(boss.group);
  raycastTargets.push(boss.hitMesh);

  return {
    root,
    repairs,
    drones,
    boss,
    airlocks,
    animated: {
      gasGiant,
      planetRing,
      radarDish,
      holoRings,
      centrifugeDrums,
      moltenSpheres,
      reactorRings,
      singularityMesh,
      miningLasers,
      floatingDebris,
    },
    raycastTargets,
  };
}
