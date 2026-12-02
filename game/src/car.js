// One racing car: position, heading, speed and the forces on it.
// Steering bites harder the slower you go; off the road the car drags
// and the wall pushes it back. No car ever leaves the world: the track
// edge is a soft wall, not a crash.
import { OFFROAD_LIMIT } from './config.js';
import { curvatureAhead, nearestSample } from './track.js';

export function createCar(spec, x, y, angle) {
  return {
    spec,
    x,
    y,
    angle,
    speed: 0,
    // Track progress: sample index, laps done, checkpoints passed.
    sample: 0,
    lap: 1,
    checkpoints: 0,
    finished: false,
    finishTime: 0,
    offroad: false,
    drift: 0,
    nitro: 1,
    color: spec.color,
    name: spec.name,
  };
}

// Drive the car one step. steer is -1..1, throttle 0..1, brake 0..1.
// Returns nothing; the car mutates in place.
export function stepCar(car, track, steer, throttle, brake, dt, upgrades) {
  const top = car.spec.topSpeed * (1 + 0.08 * (upgrades.engine || 0));
  const grip = car.spec.grip * (1 + 0.1 * (upgrades.tires || 0));
  const accel = car.spec.accel;

  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.offroad = near.distance > track.width / 2;

  // Steering: full lock at a crawl, gentle at top speed.
  const steerPower = grip * (1 - Math.min(Math.abs(car.speed) / (top * 1.6), 0.55));
  car.angle += steer * steerPower * dt * Math.sign(car.speed || 1) * Math.min(Math.abs(car.speed) / 120 + 0.25, 1);

  // Nitro: a short push, only while moving and only with charge left.
  let boost = 0;
  if (throttle > 0 && car.nitro > 0.02 && upgrades.nitro > 0 && car.wantNitro) {
    boost = 260;
    car.nitro = Math.max(0, car.nitro - dt * 0.55);
  } else if (throttle <= 0) {
    car.nitro = Math.min(1, car.nitro + dt * 0.12);
  }

  if (throttle > 0) car.speed += (accel + boost) * throttle * dt;
  if (brake > 0) car.speed -= 900 * brake * dt;
  // Rolling drag, plus heavy drag off the road.
  car.speed -= car.speed * (car.offroad ? 0.9 : 0.12) * dt;
  if (car.speed < -140) car.speed = -140;
  const cap = car.offroad ? top * 0.42 : top;
  if (car.speed > cap) car.speed = cap;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Soft wall: past the shoulder the road shoves the car back in.
  const after = nearestSample(track, car.x, car.y, car.sample);
  if (after.distance > OFFROAD_LIMIT) {
    const p = track.line[after.index];
    const dx = p[0] - car.x;
    const dy = p[1] - car.y;
    const d = Math.hypot(dx, dy) || 1;
    car.x = p[0] - (dx / d) * OFFROAD_LIMIT;
    car.y = p[1] - (dy / d) * OFFROAD_LIMIT;
    car.speed *= 0.55;
    car.sample = after.index;
  }

  // Drift feel: hard steering at speed kicks the tail out a little.
  car.drift = Math.abs(car.speed) > 200 ? Math.min(1, Math.abs(steer) * (Math.abs(car.speed) / top)) : 0;
  return near;
}

// Corner speed for the AI: slow for a sharp bend, flat out for a straight.
export function cornerSpeed(car, track, skill) {
  const turn = Math.abs(curvatureAhead(track, car.sample, 420));
  const base = car.spec.topSpeed * (1 + 0.08 * (car.upgrades?.engine || 0));
  if (turn < 0.25) return base * skill;
  if (turn < 0.7) return base * 0.62 * skill;
  if (turn < 1.2) return base * 0.45 * skill;
  return base * 0.34 * skill;
}
