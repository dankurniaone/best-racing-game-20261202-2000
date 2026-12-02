// The race itself: countdown lights, laps, timing, positions, the
// finish, and what happens between races — credits, upgrades and the
// next round of the championship.
import { CARS, LAP_COUNT, PRIZES, TRACKS } from './config.js';
import { buildTrack, distanceAt } from './track.js';
import { createCar, stepCar } from './car.js';
import { createAi, stepAi } from './ai.js';

export const PHASE_MENU = 'menu';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_FINISH = 'finish';
export const PHASE_SHOP = 'shop';

const COUNTDOWN_TIME = 3.2;
const CHECKPOINTS = [0.25, 0.5, 0.75];

export function createRace() {
  return {
    phase: PHASE_MENU,
    trackIndex: 0,
    carIndex: 0,
    round: 1,
    track: null,
    cars: [],
    drivers: [],
    player: null,
    countdown: 0,
    time: 0,
    lapTimes: [],
    bestLap: 0,
    positions: [],
    results: null,
    credits: 0,
    upgrades: { engine: 0, tires: 0, nitro: 0 },
    message: '',
    messageTime: 0,
    finishedCount: 0,
  };
}

export function progressOf(race, car) {
  const lapDist = (car.lap - 1) * race.track.length;
  return lapDist + distanceAt(race.track, car.sample);
}

export function startRace(race, rng) {
  const def = TRACKS[race.trackIndex];
  race.track = buildTrack(def);
  race.cars = [];
  race.drivers = [];
  const start = race.track.start;
  const back = { x: -Math.cos(start.angle), y: -Math.sin(start.angle) };
  const side = { x: -Math.sin(start.angle), y: Math.cos(start.angle) };
  // Player picks their car; rivals take the rest plus repeats in new paint.
  const rivalPaints = ['#e8442e', '#3d7bff', '#2e9e5b', '#ff7a1a', '#b04dff'];
  const chosen = CARS[race.carIndex];
  for (let i = 0; i < 6; i += 1) {
    const isPlayer = i === 0;
    const spec = isPlayer ? chosen : {
      id: `rival${i}`,
      name: `Rival ${i}`,
      color: rivalPaints[i - 1],
      trim: '#111318',
      topSpeed: 540 + rng.range(-25, 35),
      accel: 400 + rng.range(-30, 40),
      grip: 3.0 + rng.range(-0.3, 0.4),
      length: 46,
      width: 24,
    };
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -1 : 1;
    const x = start.x + back.x * (40 + row * 62) + side.x * col * 42;
    const y = start.y + back.y * (40 + row * 62) + side.y * col * 42;
    const car = createCar(spec, x, y, start.angle);
    car.sample = 0;
    car.isPlayer = isPlayer;
    race.cars.push(car);
    if (isPlayer) race.player = car;
    else {
      const skill = 0.88 + race.round * 0.05 + rng.range(-0.03, 0.03);
      race.drivers.push(createAi(car, skill, (i % 3 - 1) * 34));
    }
  }
  race.phase = PHASE_COUNTDOWN;
  race.countdown = COUNTDOWN_TIME;
  race.time = 0;
  race.lapTimes = [];
  race.bestLap = 0;
  race.results = null;
  race.finishedCount = 0;
  race.message = '';
}

function updateCheckpoints(race, car) {
  // Checkpoints keep lap counting honest: a lap only counts when the car
  // has passed the quarter, half and three-quarter marks in order, moving
  // forward. The car starts just behind the line (fraction near 1), so a
  // checkpoint only counts when the fraction crosses it going up.
  const fraction = distanceAt(race.track, car.sample) / race.track.length;
  const prev = car.prevFraction ?? fraction;
  car.prevFraction = fraction;
  if (fraction < prev - 0.5) return; // Wrapped past the start line.
  for (let i = 0; i < CHECKPOINTS.length; i += 1) {
    if (car.checkpoints === i && prev < CHECKPOINTS[i] && fraction >= CHECKPOINTS[i]) {
      car.checkpoints = i + 1;
    }
  }
}

function crossLine(race, car, before, after) {
  // Laps count when the car crosses the start line having passed the
  // checkpoints in order; cutting across the infield earns nothing.
  const n = race.track.line.length;
  const wrapped = after < before - n / 2;
  if (!wrapped) return;
  if (car.checkpoints < CHECKPOINTS.length) return;
  car.checkpoints = 0;
  car.lap += 1;
  const lapTime = race.time - (car.lapStart || 0);
  car.lapStart = race.time;
  if (car === race.player) {
    race.lapTimes.push(lapTime);
    if (race.bestLap === 0 || lapTime < race.bestLap) race.bestLap = lapTime;
    if (car.lap > LAP_COUNT && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
    } else if (!car.finished) {
      race.message = car.lap === LAP_COUNT ? 'Final lap' : `Lap ${car.lap}`;
      race.messageTime = 2;
    }
  } else if (car.lap > LAP_COUNT && !car.finished) {
    car.finished = true;
    car.finishTime = race.time;
  }
}

function updatePositions(race) {
  const scored = race.cars
    .map((car) => ({ car, progress: car.finished ? Infinity - car.finishTime : progressOf(race, car) }))
    .sort((a, b) => b.progress - a.progress);
  race.positions = scored.map((s) => s.car);
  return scored.findIndex((s) => s.car === race.player) + 1;
}

export function stepRace(race, input, dt) {
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = PHASE_RACE;
      race.time = 0;
    }
    return 0;
  }
  if (race.phase !== PHASE_RACE) return 0;
  race.time += dt;
  if (race.messageTime > 0) race.messageTime -= dt;

  const player = race.player;
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const throttle = input.up ? 1 : 0;
  const brake = input.down ? 1 : 0;
  player.wantNitro = !!input.nitro;
  const before = player.sample;
  stepCar(player, race.track, steer, throttle, brake, dt, race.upgrades);
  updateCheckpoints(race, player);
  crossLine(race, player, before, player.sample);

  const playerProgress = progressOf(race, player);
  for (const driver of race.drivers) {
    const car = driver.car;
    const b = car.sample;
    stepAi(driver, race.track, dt, race.upgrades, playerProgress, progressOf(race, car));
    updateCheckpoints(race, car);
    crossLine(race, car, b, car.sample);
  }

  // Light car-to-car bumps: push overlapping cars apart, trade a little speed.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      const a = race.cars[i];
      const b = race.cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 44) {
        const push = (44 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.94;
        b.speed = avg * 0.94;
      }
    }
  }

  const position = updatePositions(race);
  const allDone = race.cars.every((c) => c.finished);
  const playerDone = player.finished;
  if (playerDone && race.time - player.finishTime > 2.5 || allDone) {
    finishRace(race, position);
  }
  return position;
}

function finishRace(race, playerPosition) {
  const order = [...race.positions];
  const prize = PRIZES[Math.max(0, Math.min(PRIZES.length - 1, playerPosition - 1))];
  race.credits += prize;
  race.results = {
    order: order.map((c) => c.name),
    position: playerPosition,
    prize,
    time: race.player.finishTime,
    bestLap: race.bestLap,
    lapTimes: [...race.lapTimes],
    round: race.round,
  };
  race.phase = PHASE_FINISH;
}

export function nextRound(race) {
  race.round += 1;
  race.trackIndex = (race.trackIndex + 1) % TRACKS.length;
  race.phase = PHASE_SHOP;
}

export function formatTime(seconds) {
  if (!seconds || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
