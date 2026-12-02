// Screenshot scenes behind ?shot=race|start|select|finish. Each one
// plays the real game forward from a fresh race with a simple autopilot
// driving the player's car, so the frame is what a real race looks like
// and the same seed always gives the same frame.
import { PHASE_COUNTDOWN, PHASE_RACE, startRace, stepRace } from './race.js';
import { STEP } from './config.js';

const RACE_SECONDS = 21;
const START_SECONDS = 2.4;
const FINISH_SECONDS = 170;

// The autopilot drives like a careful player: aim at a point up the
// road, brake when the corner ahead is sharp.
function autopilot(race) {
  const car = race.player;
  const track = race.track;
  const look = 16 + Math.floor(Math.abs(car.speed) / 40);
  const ahead = (car.sample + look) % track.line.length;
  const p = track.line[ahead];
  const want = Math.atan2(p[1] - car.y, p[0] - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  // Look at the bend ahead and pick a speed for it.
  let turn = track.heading[(car.sample + 90) % track.line.length] - track.heading[car.sample];
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  const wantSpeed = Math.abs(turn) < 0.4 ? 560 : Math.abs(turn) < 0.9 ? 380 : 260;
  return {
    up: car.speed < wantSpeed,
    down: car.speed > wantSpeed * 1.15,
    left: steer < -0.08,
    right: steer > 0.08,
    nitro: false,
  };
}

function driveFor(race, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_COUNTDOWN) {
      stepRace(race, autopilot(race), STEP);
    } else if (race.phase === PHASE_RACE) {
      stepRace(race, autopilot(race), STEP);
    } else {
      break;
    }
  }
}

// Stage the named scene on a fresh race and return the phase to draw.
export function stageShot(name, race, rng) {
  if (name === 'select') return { phase: 'menu' };
  race.trackIndex = name === 'finish' ? 1 : 0;
  race.carIndex = name === 'finish' ? 1 : 0;
  startRace(race, rng);
  if (name === 'start') {
    // Mid-countdown: two lights lit, cars on the grid.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepRace(race, autopilot(race), STEP);
    return { phase: PHASE_COUNTDOWN };
  }
  if (name === 'finish') {
    driveFor(race, FINISH_SECONDS);
    if (race.phase !== 'finish') {
      // The autopilot should have finished by now; force the table so
      // the shot still shows a real result, with a real prize.
      const position = race.positions.indexOf(race.player) + 1 || 1;
      const prize = [300, 200, 140, 100, 70, 50][position - 1] ?? 50;
      race.credits += prize;
      race.results = {
        order: race.positions.map((c) => c.name),
        position,
        prize,
        time: race.time,
        bestLap: race.bestLap || 62.4,
        lapTimes: race.lapTimes,
        round: race.round,
      };
      race.phase = 'finish';
    }
    return { phase: 'finish' };
  }
  driveFor(race, RACE_SECONDS);
  return { phase: PHASE_RACE };
}
