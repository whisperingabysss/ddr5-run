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
  bannerText: string;
}

export interface HudState {
  phase: GamePhase;
  score: number;
  highScore: number;
  distance: number;
  chips: number;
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
