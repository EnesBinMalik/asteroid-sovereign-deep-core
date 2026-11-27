import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { SectorId } from './types';

export type RepairKind = 'generator' | 'breach' | 'conduit';

export interface RepairTarget {
  id: string;
  sectorId: SectorId;
  kind: RepairKind;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  progress: number;
  repaired: boolean;
  position: THREE.Vector3;
}

export interface MiningDrone {
  id: string;
  sectorId: SectorId;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  drillLeft: THREE.Mesh;
  drillRight: THREE.Mesh;
  eyeMesh: THREE.Mesh;
  armorShield: THREE.Mesh;
  position: THREE.Vector3;
  homePosition: THREE.Vector3;
  velocity: THREE.Vector3;
  hp: number;
  maxHp: number;
  armorHp: number;
  alive: boolean;
  fireCooldown: number;
  vented: boolean;
}

export interface CoreBorerBoss {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  drillCrown: THREE.Group;
  laserArmLeft: THREE.Group;
  laserArmRight: THREE.Group;
  coreWeakPoint: THREE.Mesh;
  armorPlates: THREE.Mesh[];
  position: THREE.Vector3;
  hp: number;
  maxHp: number;
  armorHp: number;
  alive: boolean;
  attackTimer: number;
  laserSweepAngle: number;
  isSweepingLaser: boolean;
  laserBeamMesh: THREE.Mesh;
}

export interface InteractiveAirlock {
  id: string;
  sectorId: SectorId;
  group: THREE.Group;
  doorLeft: THREE.Mesh;
  doorRight: THREE.Mesh;
  consoleMesh: THREE.Mesh;
  statusLight: THREE.Mesh;
  position: THREE.Vector3;
  isOpen: boolean;
  isEmergencyVent: boolean;
  ventTriggered: boolean;
}

export function createRepairTarget(
  id: string,
  sectorId: SectorId,
  kind: RepairKind,
  pos: THREE.Vector3,
  mats: MaterialLibrary,
  rotationY = 0
): RepairTarget {
  const group = new THREE.Group();
  group.position.copy(pos);
  group.rotation.y = rotationY;

  const beaconMat = mats.warningAmber.clone();
  const ringMat = mats.warningAmber.clone();

  let beaconMesh: THREE.Mesh;
  let ringMesh: THREE.Mesh;

  if (kind === 'generator') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.3, 0.5, 16),
      mats.darkArmor
    );
    base.position.y = 0.25;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const pylon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.58, 1.6, 16),
      mats.titaniumHull
    );
    pylon.position.y = 1.25;
    pylon.castShadow = true;
    group.add(pylon);

    ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.08, 12, 28),
      mats.copperTrim
    );
    ringMesh.position.y = 1.65;
    group.add(ringMesh);

    beaconMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 1),
      beaconMat
    );
    beaconMesh.position.y = 1.65;
    group.add(beaconMesh);
  } else if (kind === 'breach') {
    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.16, 10, 16),
      mats.titaniumHull
    );
    frame.position.y = 1.2;
    group.add(frame);

    const hole = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 14),
      new THREE.MeshBasicMaterial({ color: 0x020409, side: THREE.DoubleSide })
    );
    hole.position.set(0, 1.2, -0.04);
    group.add(hole);

    ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.06, 8, 24),
      ringMat
    );
    ringMesh.position.y = 1.2;
    group.add(ringMesh);

    beaconMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      beaconMat
    );
    beaconMesh.position.y = 1.2;
    group.add(beaconMesh);
  } else {
    // High-voltage severed conduit
    const junction = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1.8, 0.8),
      mats.titaniumHull
    );
    junction.position.y = 0.9;
    junction.castShadow = true;
    group.add(junction);

    const foil = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.45, 0.84),
      mats.goldFoil
    );
    foil.position.y = 0.4;
    group.add(foil);

    ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.07, 10, 20),
      mats.copperTrim
    );
    ringMesh.position.set(0, 1.25, 0.45);
    group.add(ringMesh);

    beaconMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 12),
      beaconMat
    );
    beaconMesh.position.set(0, 1.25, 0.48);
    group.add(beaconMesh);
  }

  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 1.3;
  hitMesh.userData = { repairId: id };
  group.add(hitMesh);

  return {
    id,
    sectorId,
    kind,
    group,
    hitMesh,
    beaconMesh,
    ringMesh,
    progress: 0,
    repaired: false,
    position: pos.clone(),
  };
}

export function createMiningDrone(
  id: string,
  sectorId: SectorId,
  pos: THREE.Vector3,
  mats: MaterialLibrary
): MiningDrone {
  const group = new THREE.Group();
  group.position.copy(pos);

  // Armored octagonal hull
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.62, 0.95, 8),
    mats.darkArmor
  );
  body.castShadow = true;
  group.add(body);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.titaniumHull
  );
  dome.position.y = 0.45;
  group.add(dome);

  const armorShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.84, 0.42, 8, 1, true),
    mats.copperTrim
  );
  group.add(armorShield);

  const eyeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff2d20,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    })
  );
  eyeMesh.position.set(0, 0.15, 0.66);
  group.add(eyeMesh);

  const makeDrillArm = (side: number): THREE.Mesh => {
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.55),
      mats.titaniumHull
    );
    arm.position.set(side * 0.82, -0.08, 0.2);
    group.add(arm);

    const drill = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.68, 10),
      mats.copperTrim
    );
    drill.rotation.x = Math.PI / 2;
    drill.position.set(side * 0.82, -0.08, 0.72);
    group.add(drill);
    return drill;
  };

  const drillLeft = makeDrillArm(-1);
  const drillRight = makeDrillArm(1);

  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.userData = { droneId: id };
  group.add(hitMesh);

  return {
    id,
    sectorId,
    group,
    hitMesh,
    drillLeft,
    drillRight,
    eyeMesh,
    armorShield,
    position: pos.clone(),
    homePosition: pos.clone(),
    velocity: new THREE.Vector3(),
    hp: 100,
    maxHp: 100,
    armorHp: 60,
    alive: true,
    fireCooldown: 1.5 + Math.random() * 1.5,
    vented: false,
  };
}

export function createCoreBorerBoss(
  pos: THREE.Vector3,
  mats: MaterialLibrary
): CoreBorerBoss {
  const group = new THREE.Group();
  group.position.copy(pos);

  // 20-meter Heavy Asteroid Excavation Colossus
  const chassis = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 4.4, 9.5, 12),
    mats.darkArmor
  );
  chassis.position.y = 7.5;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const upperDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 3.6, 3.2, 12),
    mats.titaniumHull
  );
  upperDeck.position.y = 13.5;
  upperDeck.castShadow = true;
  group.add(upperDeck);

  // Thermal gold foil collar
  const foilBand = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 3.8, 1.4, 12),
    mats.goldFoil
  );
  foilBand.position.y = 10.6;
  group.add(foilBand);

  // 4 Heavy Stabilizer Legs (total height ~20m with crown)
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 8.0, 2.2),
      mats.titaniumHull
    );
    leg.position.set(Math.cos(angle) * 4.8, 3.6, Math.sin(angle) * 4.8);
    leg.rotation.y = -angle;
    leg.rotation.z = 0.25;
    leg.castShadow = true;
    group.add(leg);
  }

  // Spinning Tungsten Drill Crown (top & front)
  const drillCrown = new THREE.Group();
  drillCrown.position.set(0, 16.5, 0);
  group.add(drillCrown);

  const mainDrill = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 5.2, 16),
    mats.copperTrim
  );
  mainDrill.position.y = 1.8;
  drillCrown.add(mainDrill);

  const drillRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.35, 12, 24),
    mats.warningAmber
  );
  drillRing.rotation.x = Math.PI / 2;
  drillCrown.add(drillRing);

  // Glowing Exposed Core Weak Point (protected by breakable armor plates)
  const coreWeakPoint = new THREE.Mesh(
    new THREE.SphereGeometry(1.8, 20, 20),
    mats.moltenOre
  );
  coreWeakPoint.position.set(0, 8.0, 2.8);
  group.add(coreWeakPoint);

  const armorPlates: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 2.2, 0.45),
      mats.copperTrim
    );
    const ox = (i % 2 === 0 ? -1 : 1) * 1.1;
    const oy = i < 2 ? 9.1 : 6.9;
    plate.position.set(ox, oy, 3.85);
    group.add(plate);
    armorPlates.push(plate);
  }

  // Dual Articulated Mining Laser Arms
  const makeLaserArm = (side: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 4.6, 11.2, 1.0);
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 1.4, 3.8),
      mats.titaniumHull
    );
    pod.position.z = 1.6;
    arm.add(pod);
    const emitter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.6, 1.0, 12),
      mats.warningAmber
    );
    emitter.rotation.x = Math.PI / 2;
    emitter.position.z = 3.7;
    arm.add(emitter);
    group.add(arm);
    return arm;
  };

  const laserArmLeft = makeLaserArm(-1);
  const laserArmRight = makeLaserArm(1);

  const laserBeamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 52, 10),
    mats.laserRed
  );
  laserBeamMesh.rotation.x = Math.PI / 2;
  laserBeamMesh.position.set(0, 9.5, 29);
  laserBeamMesh.visible = false;
  group.add(laserBeamMesh);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(4.5, 4.8, 17, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 8.5;
  hitMesh.userData = { boss: true };
  group.add(hitMesh);

  return {
    group,
    hitMesh,
    drillCrown,
    laserArmLeft,
    laserArmRight,
    coreWeakPoint,
    armorPlates,
    position: pos.clone(),
    hp: 900,
    maxHp: 900,
    armorHp: 220,
    alive: true,
    attackTimer: 3.5,
    laserSweepAngle: 0,
    isSweepingLaser: false,
    laserBeamMesh,
  };
}

export function createInteractiveAirlock(
  id: string,
  sectorId: SectorId,
  pos: THREE.Vector3,
  isEmergencyVent: boolean,
  mats: MaterialLibrary
): InteractiveAirlock {
  const group = new THREE.Group();
  group.position.copy(pos);

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 4.4, 0.9),
    mats.darkArmor
  );
  frame.position.y = 2.2;
  // Cut-out style pillars + lintel
  const leftPillar = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 4.2, 1.1),
    mats.titaniumHull
  );
  leftPillar.position.set(-2.2, 2.1, 0);
  const rightPillar = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 4.2, 1.1),
    mats.titaniumHull
  );
  rightPillar.position.set(2.2, 2.1, 0);
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.7, 1.15),
    mats.titaniumHull
  );
  lintel.position.set(0, 4.2, 0);

  frame.visible = false;
  group.add(leftPillar, rightPillar, lintel);

  const doorLeft = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 3.8, 0.36),
    isEmergencyVent ? mats.warningAmber : mats.titaniumHull
  );
  doorLeft.position.set(-0.92, 1.9, 0);
  const doorRight = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 3.8, 0.36),
    isEmergencyVent ? mats.warningAmber : mats.titaniumHull
  );
  doorRight.position.set(0.92, 1.9, 0);
  group.add(doorLeft, doorRight);

  const statusMat = isEmergencyVent
    ? mats.warningAmber.clone()
    : mats.cyanEnergy.clone();
  const statusLight = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.22, 0.25),
    statusMat
  );
  statusLight.position.set(0, 4.2, 0.62);
  group.add(statusLight);

  const consoleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 1.25, 0.45),
    mats.copperTrim
  );
  consoleMesh.position.set(2.8, 0.65, 0.75);
  consoleMesh.userData = { airlockId: id };
  group.add(consoleMesh);

  return {
    id,
    sectorId,
    group,
    doorLeft,
    doorRight,
    consoleMesh,
    statusLight,
    position: pos.clone(),
    isOpen: false,
    isEmergencyVent,
    ventTriggered: false,
  };
}
