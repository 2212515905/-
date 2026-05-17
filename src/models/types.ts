export const FLIGHT_PHASES = {
  TAKEOFF: { id: 'TAKEOFF', name: '起飞', color: '#ff6b35' },
  CLIMB: { id: 'CLIMB', name: '爬升', color: '#4ecdc4' },
  GLIDE: { id: 'GLIDE', name: '滑翔', color: '#45b7d1' },
  DESCENT: { id: 'DESCENT', name: '回落', color: '#96ceb4' },
  LAND: { id: 'LAND', name: '落地', color: '#8b7355' },
};

export const PHASE_SEQUENCE = ['TAKEOFF', 'CLIMB', 'GLIDE', 'DESCENT', 'LAND'];

export interface FlightSample {
  x: number;
  y: number;
  t: number;
  phase: { id: string; name: string; color: string };
  speed: number;
}

export interface FlightResult {
  score: number;
  distance: number;
  airtime: number;
  stability: number;
  windResistance: number;
  label: string;
  diagnostics: Diagnostic[];
  params: FlightParams;
  mission: string;
  trialNumber?: number;
}

export interface Diagnostic {
  type: 'success' | 'warning' | 'info';
  title: string;
  detail: string;
}

export interface FlightParams {
  wingArea: number;
  centerOfMass: number;
  wingTipAngle: number;
  foldAngle: number;
  windSpeed: number;
  windDirection: number;
}

export interface Motion {
  samples: FlightSample[];
  maxHeight: number;
  rafId?: number;
}

export const MISSION_MODES = {
  DISTANCE: {
    id: 'DISTANCE',
    name: '飞最远',
    icon: '📏',
    description: '追求最大飞行距离',
    weight: { distance: 0.65, airtime: 0.15, stability: 0.15, windResistance: 0.05 },
  },
  AIRTIME: {
    id: 'AIRTIME',
    name: '滞空最长',
    icon: '⏱️',
    description: '追求最长滞空时间',
    weight: { distance: 0.15, airtime: 0.65, stability: 0.15, windResistance: 0.05 },
  },
  PRECISION: {
    id: 'PRECISION',
    name: '精准落点',
    icon: '🎯',
    description: '追求精确的落点控制',
    weight: { distance: 0.25, airtime: 0.25, stability: 0.20, windResistance: 0.30 },
  },
} as const;

export const presetConfig = {
  '远程型': { wingArea: 78, centerOfMass: 42, wingTipAngle: 18, foldAngle: 24 },
  '稳定型': { wingArea: 66, centerOfMass: 35, wingTipAngle: 28, foldAngle: 18 },
  '机动型': { wingArea: 58, centerOfMass: 28, wingTipAngle: 36, foldAngle: 30 },
} as const;

export const windConfig = {
  min: -15,
  max: 15,
  default: 0,
  name: '风速',
  unit: 'm/s',
  direction: {
    name: '风向',
    options: ['逆风', '侧风', '顺风'] as const,
  },
};

export const engineeringParams = {
  wingArea: {
    name: '翼面面积',
    unit: 'cm²',
    min: 48,
    max: 90,
    default: 78,
    description: '升力与阻力的权衡',
  },
  centerOfMass: {
    name: '重心位置',
    unit: '%',
    min: 20,
    max: 60,
    default: 42,
    description: '俯仰稳定性的核心',
  },
  wingTipAngle: {
    name: '翼尖角度',
    unit: '°',
    min: 10,
    max: 40,
    default: 18,
    description: '横向控制的来源',
  },
  foldAngle: {
    name: '折叠角度',
    unit: '°',
    min: 12,
    max: 36,
    default: 24,
    description: '初始迎角的决定因素',
  },
};
