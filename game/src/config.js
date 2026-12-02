// Sunset Grand Prix: the numbers that tune the whole game.
// Cars, tracks, upgrades and race rules live here so a tweak is one line.
export const STEP = 1 / 60;
export const LAP_COUNT = 3;
export const RACERS = 6;

// World units are roughly metres. The camera shows about 1500 of them across.
export const TRACK_WIDTH = 150;
export const OFFROAD_LIMIT = 210;

export const CARS = [
  {
    id: 'comet',
    name: 'Comet',
    color: '#ffcf3d',
    trim: '#1c1c22',
    topSpeed: 560,
    accel: 430,
    grip: 3.4,
    length: 46,
    width: 24,
    blurb: 'Steady all-rounder.',
  },
  {
    id: 'falcon',
    name: 'Falcon GT',
    color: '#e8442e',
    trim: '#ffd9d2',
    topSpeed: 640,
    accel: 380,
    grip: 2.9,
    length: 50,
    width: 22,
    blurb: 'Fast on straights, twitchy in corners.',
  },
  {
    id: 'mule',
    name: 'Mule',
    color: '#2e9e5b',
    trim: '#e8f5ec',
    topSpeed: 520,
    accel: 560,
    grip: 3.2,
    length: 44,
    width: 26,
    blurb: 'Quick off the line.',
  },
  {
    id: 'viper',
    name: 'Viper',
    color: '#3d7bff',
    trim: '#dbe7ff',
    topSpeed: 580,
    accel: 440,
    grip: 4.1,
    length: 48,
    width: 23,
    blurb: 'Grips the road like glue.',
  },
];

// Each track is a loop of control points. The track builder smooths them
// into a centre line, so a track reads as its shape: oval, esses, hairpins.
export const TRACKS = [
  {
    id: 'harbor',
    name: 'Harbor Loop',
    place: 'Sunset Bay',
    width: 160,
    difficulty: 1,
    laps: 3,
    points: [
      [300, 700], [700, 560], [1300, 540], [1900, 560], [2250, 700],
      [2280, 1000], [2050, 1180], [1500, 1240], [1000, 1220], [500, 1150],
      [280, 950],
    ],
  },
  {
    id: 'canyon',
    name: 'Canyon Run',
    place: 'Red Rock',
    width: 140,
    difficulty: 2,
    laps: 3,
    points: [
      [320, 620], [900, 480], [1500, 560], [2050, 480], [2300, 700],
      [2050, 900], [1500, 820], [1100, 1000], [1500, 1180], [2100, 1160],
      [2280, 950], [1900, 760], [1300, 980], [700, 1080], [330, 900],
    ],
  },
  {
    id: 'oldtown',
    name: 'Old Town Circuit',
    place: 'Marina District',
    width: 130,
    difficulty: 3,
    laps: 3,
    points: [
      [400, 800], [800, 520], [1400, 500], [1900, 560], [2200, 800],
      [2000, 1050], [1600, 900], [1400, 1150], [1000, 1000], [700, 1200],
      [350, 1050],
    ],
  },
];

export const UPGRADES = [
  { id: 'engine', name: 'Engine', desc: '+8% top speed per level', base: 150, max: 3 },
  { id: 'tires', name: 'Tires', desc: '+10% grip per level', base: 120, max: 3 },
  { id: 'nitro', name: 'Nitro', desc: 'Hold Shift for a boost', base: 180, max: 3 },
];

export const PRIZES = [300, 200, 140, 100, 70, 50];
export const BEST_KEY = 'sunsetgp.best';
export const SAVE_KEY = 'sunsetgp.save';
