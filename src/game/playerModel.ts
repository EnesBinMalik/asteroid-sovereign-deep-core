import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { EquipmentId } from './types';

export interface PlayerAvatar {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  thrusterPlumes: THREE.Mesh[];
  headlamp: THREE.SpotLight;
  muzzleAnchor: THREE.Object3D;
  tools: Record<EquipmentId, THREE.Group>;
  setActiveTool: (id: EquipmentId) => void;
  updateAnimation: (
    dt: number,
    time: number,
    moveSpeed: number,
    isZeroG: boolean,
    isThrusting: boolean,
    swingProgress: number,
    isFiring: boolean
  ) => void;
}

export function createEnesOzturkAvatar(mats: MaterialLibrary): PlayerAvatar {
  const root = new THREE.Group();

  // 1. Torso & Heavy EVA Chestplate (Charcoal + Copper Trim)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 1.18;
  root.add(torsoGroup);

  const torsoCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.62, 0.34),
    mats.darkArmor
  );
  torsoCore.castShadow = true;
  torsoCore.receiveShadow = true;
  torsoGroup.add(torsoCore);

  const chestArmor = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.36, 0.38),
    mats.titaniumHull
  );
  chestArmor.position.set(0, 0.08, 0.02);
  chestArmor.castShadow = true;
  torsoGroup.add(chestArmor);

  const copperCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.038, 12, 24),
    mats.copperTrim
  );
  copperCollar.rotation.x = Math.PI / 2;
  copperCollar.position.set(0, 0.32, 0.01);
  torsoGroup.add(copperCollar);

  const chestTelemetry = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.1, 0.04),
    mats.cyanEnergy
  );
  chestTelemetry.position.set(0, 0.08, 0.21);
  torsoGroup.add(chestTelemetry);

  // Waist belt with copper latches
  const waistBelt = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.11, 0.36),
    mats.copperTrim
  );
  waistBelt.position.set(0, -0.28, 0);
  torsoGroup.add(waistBelt);

  // 2. Nitrogen Thruster Pack (Back-mounted, 4 nozzles + gas plumes)
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.05, -0.27);
  torsoGroup.add(packGroup);

  const packBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.54, 0.22),
    mats.titaniumHull
  );
  packBody.castShadow = true;
  packGroup.add(packBody);

  const foilWrap = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.32, 0.24),
    mats.goldFoil
  );
  foilWrap.position.set(0, -0.04, -0.01);
  packGroup.add(foilWrap);

  const thrusterPlumes: THREE.Mesh[] = [];
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0.72,
  });

  const nozzleOffsets: [number, number, number][] = [
    [-0.18, 0.18, -0.11],
    [0.18, 0.18, -0.11],
    [-0.18, -0.2, -0.11],
    [0.18, -0.2, -0.11],
  ];

  for (const [nx, ny, nz] of nozzleOffsets) {
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.052, 0.1, 12),
      mats.copperTrim
    );
    nozzle.position.set(nx, ny, nz);
    nozzle.rotation.x = Math.PI / 2 + (ny > 0 ? -0.25 : 0.25);
    packGroup.add(nozzle);

    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.32, 10),
      plumeMat
    );
    plume.position.set(0, -0.18, 0);
    plume.rotation.x = Math.PI;
    plume.visible = false;
    nozzle.add(plume);
    thrusterPlumes.push(plume);
  }

  // 3. EVA Helmet with Reflective Gold Visor & Dual Headlamps
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.48, 0.02);
  torsoGroup.add(headGroup);

  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 24, 24),
    mats.titaniumHull
  );
  helmetShell.castShadow = true;
  headGroup.add(helmetShell);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 24, 24, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.24, Math.PI * 0.5),
    mats.goldVisor
  );
  visor.position.set(0, 0.01, 0.035);
  visor.rotation.y = Math.PI / 2;
  headGroup.add(visor);

  const crest = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.08, 0.32),
    mats.copperTrim
  );
  crest.position.set(0, 0.21, -0.02);
  headGroup.add(crest);

  for (const side of [-1, 1]) {
    const lampPod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 0.12, 12),
      mats.darkArmor
    );
    lampPod.rotation.x = Math.PI / 2;
    lampPod.position.set(side * 0.21, 0.05, 0.06);
    headGroup.add(lampPod);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.02, 12),
      mats.cyanEnergy
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(side * 0.21, 0.05, 0.12);
    headGroup.add(lens);
  }

  const headlamp = new THREE.SpotLight(0xdbeafe, 4.2, 42, Math.PI / 4.8, 0.45, 1.3);
  headlamp.position.set(0, 0.06, 0.22);
  const lampTarget = new THREE.Object3D();
  lampTarget.position.set(0, -0.2, 10);
  headGroup.add(lampTarget);
  headlamp.target = lampTarget;
  headGroup.add(headlamp);

  // 4. Articulated Arms + Right-Hand Tool Mount
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.37, 0.22, 0);
  torsoGroup.add(leftArm);

  const lPauldron = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 16),
    mats.copperTrim
  );
  leftArm.add(lPauldron);
  const lForearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.065, 0.48, 12),
    mats.darkArmor
  );
  lForearm.position.set(-0.02, -0.24, 0.06);
  lForearm.rotation.x = -0.25;
  lForearm.castShadow = true;
  leftArm.add(lForearm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.37, 0.22, 0);
  torsoGroup.add(rightArm);

  const rPauldron = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 16),
    mats.copperTrim
  );
  rightArm.add(rPauldron);
  const rForearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.065, 0.48, 12),
    mats.darkArmor
  );
  rForearm.position.set(0.02, -0.18, 0.18);
  rForearm.rotation.x = -0.85;
  rForearm.castShadow = true;
  rightArm.add(rForearm);

  const toolMount = new THREE.Group();
  toolMount.position.set(0.02, -0.34, 0.38);
  rightArm.add(toolMount);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.02, 0.65);
  toolMount.add(muzzleAnchor);

  // Tool 1: Ağır Manyetik Kazı Çekici
  const hammerGroup = new THREE.Group();
  const hShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.92, 12),
    mats.titaniumHull
  );
  hShaft.rotation.x = Math.PI / 2;
  hShaft.position.z = 0.25;
  hammerGroup.add(hShaft);
  const hHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.18, 0.2),
    mats.darkArmor
  );
  hHead.position.z = 0.68;
  hammerGroup.add(hHead);
  const hCoil = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.022, 10, 20),
    mats.cyanEnergy
  );
  hCoil.rotation.y = Math.PI / 2;
  hCoil.position.z = 0.68;
  hammerGroup.add(hCoil);
  const hCaps = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.14, 0.14),
    mats.copperTrim
  );
  hCaps.position.z = 0.68;
  hammerGroup.add(hCaps);
  toolMount.add(hammerGroup);

  // Tool 2: Endüstriyel Plazma Kaynak ve Kesici Tabancası
  const welderGroup = new THREE.Group();
  const wBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.16, 0.44),
    mats.titaniumHull
  );
  wBody.position.z = 0.18;
  welderGroup.add(wBody);
  const wTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.26, 12),
    mats.copperTrim
  );
  wTank.rotation.x = Math.PI / 2;
  wTank.position.set(0, -0.09, 0.18);
  welderGroup.add(wTank);
  const wNozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.042, 0.2, 12),
    mats.darkArmor
  );
  wNozzle.rotation.x = Math.PI / 2;
  wNozzle.position.z = 0.48;
  welderGroup.add(wNozzle);
  const wTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 10, 10),
    mats.cyanEnergy
  );
  wTip.position.z = 0.59;
  welderGroup.add(wTip);
  welderGroup.visible = false;
  toolMount.add(welderGroup);

  // Tool 3: Kinetik Çivi ve Perçin Tüfeği
  const rifleGroup = new THREE.Group();
  const rBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.17, 0.64),
    mats.darkArmor
  );
  rBody.position.z = 0.24;
  rifleGroup.add(rBody);
  const rBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.028, 0.52, 12),
    mats.titaniumHull
  );
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.03, 0.58);
  rifleGroup.add(rBarrel);
  const rMag = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.22, 0.12),
    mats.copperTrim
  );
  rMag.position.set(0, -0.14, 0.26);
  rMag.rotation.x = 0.22;
  rifleGroup.add(rMag);
  const rSight = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.16),
    mats.warningAmber
  );
  rSight.position.set(0, 0.11, 0.25);
  rifleGroup.add(rSight);
  rifleGroup.visible = false;
  toolMount.add(rifleGroup);

  const tools: Record<EquipmentId, THREE.Group> = {
    hammer: hammerGroup,
    welder: welderGroup,
    rifle: rifleGroup,
  };

  // 5. Articulated Legs + Electromagnetic Magnetic Space Boots
  const makeLeg = (side: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0.85, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.085, 0.42, 12),
      mats.darkArmor
    );
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.08, 0.36, 12),
      mats.titaniumHull
    );
    shin.position.y = -0.58;
    shin.castShadow = true;
    leg.add(shin);

    // Heavy Magnetic Boot
    const bootUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.14, 0.3),
      mats.darkArmor
    );
    bootUpper.position.set(0, -0.78, 0.04);
    bootUpper.castShadow = true;
    leg.add(bootUpper);

    const magSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.05, 0.34),
      mats.copperTrim
    );
    magSole.position.set(0, -0.84, 0.04);
    leg.add(magSole);

    const magCoil = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.025, 0.12),
      mats.cyanEnergy
    );
    magCoil.position.set(0, -0.835, 0.04);
    leg.add(magCoil);

    return leg;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg);
  root.add(rightLeg);

  let currentTool: EquipmentId = 'hammer';
  const setActiveTool = (id: EquipmentId) => {
    currentTool = id;
    (Object.keys(tools) as EquipmentId[]).forEach((k) => {
      tools[k].visible = k === id;
    });
  };
  setActiveTool('hammer');

  const updateAnimation = (
    dt: number,
    time: number,
    moveSpeed: number,
    isZeroG: boolean,
    isThrusting: boolean,
    swingProgress: number,
    isFiring: boolean
  ) => {
    // Thruster plumes
    const showPlume = isZeroG && isThrusting;
    for (let i = 0; i < thrusterPlumes.length; i++) {
      const p = thrusterPlumes[i];
      p.visible = showPlume;
      if (showPlume) {
        const flicker = 0.8 + Math.sin(time * 42 + i * 2) * 0.25;
        p.scale.set(1, flicker, 1);
      }
    }

    if (isZeroG) {
      // Zero-G floating posture
      const floatBob = Math.sin(time * 2.2) * 0.08;
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0.25 + floatBob, 6, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -0.15 - floatBob, 6, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.35 + floatBob, 6, dt);
    } else {
      // Heavy magnetic-boot walk cycle
      const stride = Math.min(1, moveSpeed / 6);
      const walkPhase = time * 8.5;
      const legSwing = Math.sin(walkPhase) * 0.55 * stride;
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, legSwing, 12, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -legSwing, 12, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -legSwing * 0.6, 12, dt);
    }

    // Tool arm swing / firing recoil
    if (currentTool === 'hammer' && swingProgress > 0) {
      const arc = Math.sin(swingProgress * Math.PI) * 1.45;
      rightArm.rotation.x = -0.3 - arc;
      rightArm.rotation.y = Math.sin(swingProgress * Math.PI) * 0.4;
    } else if (isFiring && currentTool === 'rifle') {
      rightArm.rotation.x = -0.18 + Math.sin(time * 50) * 0.08;
      rightArm.rotation.y = 0;
    } else if (isFiring && currentTool === 'welder') {
      rightArm.rotation.x = -0.2 + Math.sin(time * 32) * 0.03;
      rightArm.rotation.y = 0;
    } else {
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, 0.05, 10, dt);
      rightArm.rotation.y = THREE.MathUtils.damp(rightArm.rotation.y, 0, 10, dt);
    }
  };

  return {
    root,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    thrusterPlumes,
    headlamp,
    muzzleAnchor,
    tools,
    setActiveTool,
    updateAnimation,
  };
}
