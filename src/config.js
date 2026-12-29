export const CITY_HALF = 110; // playable square half-extent
export const ROAD_WIDTH = 16;
export const LOOP_OFFSET = 64; // outer ring road center at x = ±64, z = ±64

// Road grid: outer ring at ±64 and central cross at 0
export const ROAD_LINES = [-LOOP_OFFSET, 0, LOOP_OFFSET];

export const SQUADS = [
  { id: 'jhatpat', name: 'Jhatpat', tagline: '10 min ya free', color: 0xff6b2b, accent: 0xffe066, hex: '#ff6b2b' },
  { id: 'blitzo', name: 'Blitzo', tagline: 'Rocket scooter', color: 0xfacc15, accent: 0x1e293b, hex: '#facc15' },
  { id: 'zoomoo', name: 'Zoomoo', tagline: 'Full horn mode', color: 0xe63946, accent: 0xffffff, hex: '#e63946' },
  { id: 'swishy', name: 'Swishy', tagline: 'Cut & drift', color: 0x2563eb, accent: 0x93c5fd, hex: '#2563eb' },
  { id: 'chaicart', name: 'ChaiCart', tagline: 'Adrak turbo', color: 0x10b981, accent: 0xfef3c7, hex: '#10b981' },
  { id: 'pappu', name: 'PappuParcel', tagline: 'No fear delivery', color: 0xec4899, accent: 0xfde047, hex: '#ec4899' },
];

export const BOT_NAMES = ['Raju_OP', 'Banti_Drift', 'Chintu_Fast', 'Pinky_Express', 'Golu_Kalesh'];

export const POWERUP_TYPES = [
  { id: 'chai', label: 'Garam Chai', short: 'CHAI BOOST', color: 0xf59e0b, hex: '#f59e0b', kind: 'instant' },
  { id: 'chappal', label: 'Hawai Chappal', short: 'CHAPPAL', color: 0x38bdf8, hex: '#38bdf8', kind: 'throw' },
  { id: 'bomb', label: 'Sutli Bomb', short: 'SUTLI BOMB', color: 0xef4444, hex: '#ef4444', kind: 'throw' },
  { id: 'shield', label: 'Gold Helmet', short: 'SHIELD', color: 0x22c55e, hex: '#22c55e', kind: 'instant' },
];

// Key drop points along the roads (for Race mode deliveries)
export const DROP_ZONES = [
  { name: 'Silk Chowk', x: 64, z: -64 },
  { name: 'Chai Corner', x: -64, z: -64 },
  { name: 'Bazaar Gate', x: -64, z: 64 },
  { name: 'Tech Circle', x: 64, z: 64 },
  { name: 'Mandi Road', x: 0, z: -64 },
  { name: 'Metro Gate', x: 64, z: 0 },
  { name: 'Park Lane', x: 0, z: 64 },
  { name: 'Station Rd', x: -64, z: 0 },
];

// Street powerup spawn points
export const POWERUP_SPAWNS = [
  { x: 32, z: -64 }, { x: -32, z: -64 },
  { x: 32, z: 64 }, { x: -32, z: 64 },
  { x: 64, z: -32 }, { x: 64, z: 32 },
  { x: -64, z: -32 }, { x: -64, z: 32 },
  { x: 0, z: -32 }, { x: 0, z: 32 },
  { x: -32, z: 0 }, { x: 32, z: 0 },
];

export const RIDER_RADIUS = 1.15;
export const RACE_WIN_DELIVERIES = 3;
export const DEATHMATCH_SECONDS = 90;
