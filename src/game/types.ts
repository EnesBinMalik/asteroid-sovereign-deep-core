export type EquipmentId = 'hammer' | 'welder' | 'rifle';

export type SectorId = 0 | 1 | 2 | 3 | 4;

export type GamePhase =
  | 'title'
  | 'docking'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'defeat';

export interface SectorMetadata {
  id: SectorId;
  name: string;
  subtitle: string;
  isZeroG: boolean;
  isVacuum: boolean;
  spawnZ: number;
  spawnY: number;
}

export const SECTORS: SectorMetadata[] = [
  {
    id: 0,
    name: 'Katman 1: Kenetlenme İskelesi ve Ana Komuta Köprüsü',
    subtitle: 'Merkez istasyon gözlem güvertesi ve kenetlenme iskelesi',
    isZeroG: false,
    isVacuum: false,
    spawnZ: -6,
    spawnY: 1.8,
  },
  {
    id: 1,
    name: 'Katman 2: Dış Gövde Güneş Panelleri ve İletişim Kulesi',
    subtitle: 'Dış uzay yürüyüşü, güneş kanatları ve yüksek gerilim hatları',
    isZeroG: true,
    isVacuum: true,
    spawnZ: -66,
    spawnY: 3.0,
  },
  {
    id: 2,
    name: 'Katman 3: Sıfır Yerçekimi Cevher Rafinerisi',
    subtitle: 'Erimiş metal küreleri ve santrifüj tambur odası',
    isZeroG: true,
    isVacuum: true,
    spawnZ: -138,
    spawnY: 3.5,
  },
  {
    id: 3,
    name: 'Katman 4: Derin Çekirdek Kazı Tünelleri',
    subtitle: 'Kristal kaya damarları ve otonom lazer kazı galerileri',
    isZeroG: false,
    isVacuum: false,
    spawnZ: -214,
    spawnY: 1.8,
  },
  {
    id: 4,
    name: 'Katman 5: Merkez Yerçekimi Reaktörü',
    subtitle: 'Tekillik çekirdeği ve Ağır Asteroid Kazı Makinesi arenası',
    isZeroG: false,
    isVacuum: false,
    spawnZ: -298,
    spawnY: 2.0,
  },
];

export interface EquipmentInfo {
  id: EquipmentId;
  name: string;
  keyLabel: string;
}

export const EQUIPMENT_LIST: EquipmentInfo[] = [
  {
    id: 'hammer',
    name: 'Ağır Manyetik Kazı Çekici',
    keyLabel: '1',
  },
  {
    id: 'welder',
    name: 'Endüstriyel Plazma Kaynak ve Kesici Tabancası',
    keyLabel: '2',
  },
  {
    id: 'rifle',
    name: 'Kinetik Çivi ve Perçin Tüfeği',
    keyLabel: '3',
  },
];

export interface HudSnapshot {
  oxygen: number;
  pressure: number;
  selectedTool: EquipmentId;
  sectorIndex: SectorId;
  isZeroG: boolean;
  isVacuum: boolean;
  inCombat: boolean;
  bossHealthRatio: number | null;
  allSectorsComplete: boolean;
  phase: GamePhase;
  audioMuted: boolean;
  firstPerson: boolean;
  pointerLocked: boolean;
}
