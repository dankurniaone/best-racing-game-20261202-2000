// Track geometry: a closed Catmull-Rom loop through the control points,
// sampled into a centre line with a distance table, so a car can ask
// "where am I on the track" and "which way does the road bend next".
import { TRACK_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 24;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(def) {
  const pts = def.points;
  const count = pts.length;
  const line = [];
  for (let i = 0; i < count; i += 1) {
    const p0 = pts[(i - 1 + count) % count];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % count];
    const p3 = pts[(i + 2) % count];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      line.push(catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Distance along the loop at each sample, and the heading of the road.
  const dist = [0];
  for (let i = 1; i <= line.length; i += 1) {
    const a = line[i - 1];
    const b = line[i % line.length];
    dist.push(dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = dist[line.length];
  const heading = line.map((p, i) => {
    const q = line[(i + 1) % line.length];
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  });
  // Bounds for the minimap and the camera.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of line) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const width = def.width ?? TRACK_WIDTH;
  return {
    def,
    line,
    dist,
    length,
    heading,
    width,
    bounds: { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 },
    // Start line sits on sample 0, cars lined up just behind it.
    start: { x: line[0][0], y: line[0][1], angle: heading[0] },
  };
}

// Nearest centre-line sample to (x, y), searched in a window around a
// previous guess so it stays cheap and never jumps across the track.
export function nearestSample(track, x, y, guess) {
  const n = track.line.length;
  let best = guess;
  let bestD = Infinity;
  const window = 60;
  for (let k = -window; k <= window; k += 1) {
    const i = (((guess + k) % n) + n) % n;
    const p = track.line[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

// How much the road turns ahead of sample i, over the next `ahead` units:
// positive is a left hander. Used by the AI to pick a corner speed.
export function curvatureAhead(track, index, ahead) {
  const n = track.line.length;
  const a = track.heading[index];
  const targetDist = track.dist[index] + ahead;
  let j = index;
  while (track.dist[j] < targetDist && j - index < n) j += 1;
  let turn = track.heading[j % n] - a;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  while (turn < -Math.PI) turn += 2 * Math.PI;
  return turn;
}

export function pointAt(track, index) {
  return track.line[((index % track.line.length) + track.line.length) % track.line.length];
}

export function headingAt(track, index) {
  return track.heading[((index % track.line.length) + track.line.length) % track.line.length];
}

export function distanceAt(track, index) {
  const n = track.line.length;
  const i = ((index % n) + n) % n;
  return track.dist[i];
}
