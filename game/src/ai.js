// The AI drivers: each one chases a point up the road, brakes for the
// corner it can see coming, and keeps the field close by easing off when
// it is far ahead and pushing a little when it is far behind.
import { cornerSpeed, stepCar } from './car.js';
import { headingAt, pointAt } from './track.js';

export function createAi(car, skill, lane) {
  return { car, skill, lane, target: 0 };
}

// Steer the car toward a point `look` samples ahead, on its own lane
// (a few units left or right of the centre line so rivals spread out).
export function stepAi(driver, track, dt, upgrades, playerProgress, myProgress) {
  const car = driver.car;
  const look = 14 + Math.floor(Math.abs(car.speed) / 40);
  const ahead = (car.sample + look) % track.line.length;
  const p = pointAt(track, ahead);
  const roadAngle = headingAt(track, ahead);
  const nx = Math.cos(roadAngle + Math.PI / 2);
  const ny = Math.sin(roadAngle + Math.PI / 2);
  const tx = p[0] + nx * driver.lane;
  const ty = p[1] + ny * driver.lane;

  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Rubber band: the pack stays a race, not a parade.
  const gap = playerProgress - myProgress;
  let skill = driver.skill;
  if (gap > 900) skill *= 1.06;
  else if (gap < -900) skill *= 0.94;

  const wantSpeed = cornerSpeed(car, track, skill);
  const throttle = car.speed < wantSpeed ? 1 : 0;
  const brake = car.speed > wantSpeed * 1.12 ? 1 : 0;
  car.wantNitro = false;
  stepCar(car, track, steer, throttle, brake, dt, upgrades);
}
