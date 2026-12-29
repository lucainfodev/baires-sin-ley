/**
 * Central balance, state machine, atmosphere, and quality configuration
 * for BAIRES: SIN LEY v2.0.
 */

export const GAME_STATES = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER'
};

export const QUALITY_PRESETS = {
  low: {
    id: 'low',
    label: 'BAJA',
    pixelRatioCap: 1.0,
    shadows: false,
    shadowSize: 512,
    bloom: false,
    bloomStrength: 0,
    rainRatio: 0.35
  },
  medium: {
    id: 'medium',
    label: 'MEDIA',
    pixelRatioCap: 1.25,
    shadows: true,
    shadowSize: 1024,
    bloom: true,
    bloomStrength: 0.32,
    rainRatio: 0.72
  },
  high: {
    id: 'high',
    label: 'ALTA',
    pixelRatioCap: 1.5,
    shadows: true,
    shadowSize: 2048,
    bloom: true,
    bloomStrength: 0.42,
    rainRatio: 1.0
  }
};

export const TIME_MODES = {
  auto: { id: 'auto', label: 'AUTOMÁTICO' },
  sunset: { id: 'sunset', label: 'ATARDECER', phase: 0.08 },
  night: { id: 'night', label: 'NOCHE NOIR', phase: 0.5 },
  dawn: { id: 'dawn', label: 'MADRUGADA', phase: 0.88 }
};

export const WEATHER_MODES = {
  auto: { id: 'auto', label: 'AUTOMÁTICO' },
  clear: { id: 'clear', label: 'SECO', rain: 0, fogMult: 0.72 },
  rain: { id: 'rain', label: 'LLOVIZNA', rain: 1, fogMult: 1.05 },
  fog: { id: 'fog', label: 'NIEBLA', rain: 0.15, fogMult: 1.55 }
};

export const GARAGE_SERVICES = {
  RESPRAY_COST: 500,
  TUNE_COST: 2500,
  ZONE_X: -188,
  ZONE_Z: 120,
  ZONE_RADIUS: 7.2
};

export const NITRO_CONFIG = {
  MAX: 100,
  DRAIN_PER_SEC: 36,
  REGEN_PER_SEC: 13,
  BOOST_ACCEL: 15,
  MAX_SPEED_MULT: 1.28
};

export const RADIO_STATIONS = [
  { id: 0, name: 'RADIO APAGADA', freq: '---', genre: 'off' },
  { id: 1, name: 'TANGO NOIR', freq: '98.3 FM', genre: 'tango' },
  { id: 2, name: 'ROCK NACIONAL', freq: '101.5 FM', genre: 'rock' },
  { id: 3, name: 'RITMO 2001', freq: '104.9 FM', genre: 'cumbia' }
];

export const PICKUP_SPOTS = [
  { x: -176, z: 118, type: 'health' },
  { x: -200, z: 118, type: 'armor' },
  { x: -116, z: -102, type: 'health' },
  { x: -44, z: 164, type: 'armor' },
  { x: 250, z: 44, type: 'health' },
  { x: 18, z: 18, type: 'armor' },
  { x: -90, z: -260, type: 'armor' },
  { x: -340, z: 30, type: 'health' }
];
