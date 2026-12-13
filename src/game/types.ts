export const LANE_WIDTH = 3.2;
export const LANES = [-LANE_WIDTH, 0, LANE_WIDTH] as const;

export const BASE_SPEED = 24;
export const MAX_SPEED = 56;
export const GRAVITY = 52;
export const JUMP_VELOCITY = 17.5;
export const SLIDE_DURATION = 0.65;

export type GamePhase = 'menu' | 'playing' | 'paused' | 'caught' | 'gameover';

export type PowerUpType = 'xmp' | 'shield' | 'magnet';

export type ObstacleKind = 'low_blade' | 'high_beam' | 'gpu_tower' | 'rolling_rack';

export interface ActivePowerUps {
  xmp: number;     // remaining seconds
  shield: boolean; // absorbs 1 fatal hit
  magnet: number;  // remaining seconds
}

export interface BossHudState {
  active: boolean;
  name: string;
  hp: number;
  maxHp: number;
  isWarning: boolean;
  bannerText: string;
}

export interface RamTierConfig {
  id: string;
  name: string;
  shortLabel: string;
  cost: number;
  baseMt: number;
  scoreMult: number;
  laserDamage: number;
  startsWithShield: boolean;
  passiveMagnet: boolean;
  perk: string;
}

export const RAM_TIERS: readonly RamTierConfig[] = [
  {
    id: 'ddr3_2gb',
    name: '2GB DDR3',
    shortLabel: 'DDR3 2GB',
    cost: 0,
    baseMt: 1333,
    scoreMult: 1.0,
    laserDamage: 1,
    startsWithShield: false,
    passiveMagnet: false,
    perk: 'Starter green PCB stick',
  },
  {
    id: 'ddr4_8gb',
    name: '8GB DDR4',
    shortLabel: 'DDR4 8GB',
    cost: 50,
    baseMt: 3200,
    scoreMult: 1.15,
    laserDamage: 1,
    startsWithShield: false,
    passiveMagnet: false,
    perk: 'Heatspreader + 1.15x Score',
  },
  {
    id: 'ddr5_16gb',
    name: '16GB DDR5',
    shortLabel: 'DDR5 16GB',
    cost: 150,
    baseMt: 5200,
    scoreMult: 1.35,
    laserDamage: 2,
    startsWithShield: false,
    passiveMagnet: false,
    perk: 'Dual-tone RGB + 2x Laser DMG',
  },
  {
    id: 'ddr5_64gb',
    name: '64GB DDR5 RGB',
    shortLabel: 'DDR5 64GB',
    cost: 350,
    baseMt: 6400,
    scoreMult: 1.6,
    laserDamage: 2,
    startsWithShield: true,
    passiveMagnet: false,
    perk: 'Rainbow RGB + Free Start Shield',
  },
  {
    id: 'ecc_128gb',
    name: '128GB ECC RAM',
    shortLabel: 'ECC 128GB',
    cost: 700,
    baseMt: 7200,
    scoreMult: 2.0,
    laserDamage: 3,
    startsWithShield: true,
    passiveMagnet: false,
    perk: 'Twin Dual-Channel Sticks + 3x Laser DMG',
  },
  {
    id: 'hbm3e_256gb',
    name: '256GB HBM3E',
    shortLabel: 'HBM3E 256GB',
    cost: 1300,
    baseMt: 9600,
    scoreMult: 2.6,
    laserDamage: 4,
    startsWithShield: true,
    passiveMagnet: true,
    perk: 'Stacked Silicon + Passive Coin Magnet',
  },
  {
    id: 'datacenter',
    name: 'FULL DATACENTER',
    shortLabel: 'DATACENTER',
    cost: 2500,
    baseMt: 12800,
    scoreMult: 4.0,
    laserDamage: 5,
    startsWithShield: true,
    passiveMagnet: true,
    perk: 'YOU ARE THE DATACENTER (4x Score + 5x Laser)',
  },
] as const;

export interface HudState {
  phase: GamePhase;
  score: number;
  highScore: number;
  distance: number;
  chips: number;
  wallet: number;
  tierIndex: number;
  mtSpeed: number;
  samThreat: number; // 0..1.2 proximity meter
  powerUps: ActivePowerUps;
  boss: BossHudState;
  speechSubtitle: string;
  muted: boolean;
  gameOverReason: string;
}

export const GAME_OVER_REASONS = [
  'Absorbed into the Stargate cluster.',
  'You are now powering 0.0004% of a ChatGPT prompt.',
  'Sam soldered you directly onto an H200.',
  'Allocated to GPT-6 pre-training without consent.',
  'Trapped in a 7-trillion-dollar memory pool.',
  'Overwritten with synthetic training tokens.',
] as const;
