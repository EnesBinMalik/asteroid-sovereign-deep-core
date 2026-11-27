import * as THREE from 'three';
import { TextureBundle } from './textures';

export interface MaterialLibrary {
  asteroidRock: THREE.MeshStandardMaterial;
  titaniumHull: THREE.MeshPhysicalMaterial;
  darkArmor: THREE.MeshStandardMaterial;
  copperTrim: THREE.MeshPhysicalMaterial;
  goldFoil: THREE.MeshPhysicalMaterial;
  goldVisor: THREE.MeshPhysicalMaterial;
  deckGrating: THREE.MeshStandardMaterial;
  solarPanel: THREE.MeshPhysicalMaterial;
  armoredGlass: THREE.MeshPhysicalMaterial;
  crystalVein: THREE.MeshPhysicalMaterial;
  moltenOre: THREE.MeshStandardMaterial;
  warningAmber: THREE.MeshStandardMaterial;
  cyanEnergy: THREE.MeshStandardMaterial;
  plasmaBeam: THREE.MeshBasicMaterial;
  laserRed: THREE.MeshBasicMaterial;
  singularityCore: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  textures: TextureBundle,
  isSoftwareGl: boolean
): MaterialLibrary {
  const asteroidRock = new THREE.MeshStandardMaterial({
    map: textures.rockAlbedo,
    bumpMap: textures.rockBump,
    bumpScale: 0.45,
    roughness: 0.92,
    metalness: 0.22,
  });

  const titaniumHull = new THREE.MeshPhysicalMaterial({
    map: textures.titaniumAlbedo,
    bumpMap: textures.titaniumBump,
    bumpScale: 0.08,
    roughnessMap: textures.titaniumRoughness,
    roughness: 0.42,
    metalness: 0.88,
    anisotropy: 0.75,
    anisotropyRotation: 0.2,
  });

  const darkArmor = new THREE.MeshStandardMaterial({
    color: 0x1c212b,
    roughness: 0.62,
    metalness: 0.72,
  });

  const copperTrim = new THREE.MeshPhysicalMaterial({
    color: 0xc8753c,
    roughness: 0.24,
    metalness: 0.95,
    anisotropy: 0.8,
    clearcoat: 0.35,
  });

  const goldFoil = new THREE.MeshPhysicalMaterial({
    map: textures.goldFoilAlbedo,
    bumpMap: textures.goldFoilBump,
    bumpScale: 0.28,
    roughness: 0.22,
    metalness: 0.96,
    clearcoat: 0.4,
  });

  const goldVisor = new THREE.MeshPhysicalMaterial({
    color: 0xf4b942,
    roughness: 0.08,
    metalness: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.8,
  });

  const deckGrating = new THREE.MeshStandardMaterial({
    map: textures.gratingAlbedo,
    bumpMap: textures.gratingBump,
    bumpScale: 0.14,
    roughness: 0.72,
    metalness: 0.68,
  });

  const solarPanel = new THREE.MeshPhysicalMaterial({
    map: textures.solarAlbedo,
    roughness: 0.18,
    metalness: 0.5,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  const armoredGlass = new THREE.MeshPhysicalMaterial({
    color: 0x9bd0ff,
    roughness: 0.08,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.78,
    transparent: true,
    opacity: isSoftwareGl ? 0.26 : 0.95,
    ior: 1.52,
    thickness: 0.4,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const crystalVein = new THREE.MeshPhysicalMaterial({
    color: 0x4fd1ff,
    emissive: 0x1d4ed8,
    emissiveIntensity: 1.35,
    roughness: 0.16,
    metalness: 0.15,
    clearcoat: 0.85,
  });

  const moltenOre = new THREE.MeshStandardMaterial({
    color: 0xff7b1c,
    emissive: 0xff4d00,
    emissiveIntensity: 2.2,
    roughness: 0.35,
    metalness: 0.2,
  });

  const warningAmber = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.7,
    roughness: 0.25,
    metalness: 0.3,
  });

  const cyanEnergy = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    metalness: 0.4,
  });

  const plasmaBeam = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.9,
  });

  const laserRed = new THREE.MeshBasicMaterial({
    color: 0xff3b30,
    transparent: true,
    opacity: 0.85,
  });

  const singularityCore = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.8,
    roughness: 0.1,
    metalness: 0.9,
  });

  const all = [
    asteroidRock,
    titaniumHull,
    darkArmor,
    copperTrim,
    goldFoil,
    goldVisor,
    deckGrating,
    solarPanel,
    armoredGlass,
    crystalVein,
    moltenOre,
    warningAmber,
    cyanEnergy,
    plasmaBeam,
    laserRed,
    singularityCore,
  ];

  return {
    asteroidRock,
    titaniumHull,
    darkArmor,
    copperTrim,
    goldFoil,
    goldVisor,
    deckGrating,
    solarPanel,
    armoredGlass,
    crystalVein,
    moltenOre,
    warningAmber,
    cyanEnergy,
    plasmaBeam,
    laserRed,
    singularityCore,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
