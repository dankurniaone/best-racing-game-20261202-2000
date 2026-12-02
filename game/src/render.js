// Everything the player sees during a race: the track, the cars, the
// HUD and the minimap. One camera follows the player; the world is
// drawn in world units and the HUD in screen pixels.
import { formatTime, ordinal } from './race.js';
import { LAP_COUNT } from './config.js';

const INK = '#f5f1e6';
const PANEL = 'rgba(12, 16, 26, 0.82)';
const ACCENT = '#ffcf3d';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 1280;
  let height = 720;
  let scale = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(320, Math.floor(rect.width));
    height = Math.max(240, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(width / 1280, height / 720);
  }
  resize();
  window.addEventListener('resize', resize);

  function worldToScreen(camera, x, y) {
    return [
      width / 2 + (x - camera.x) * camera.zoom,
      height / 2 + (y - camera.y) * camera.zoom,
    ];
  }

  function tracePath(track, camera) {
    ctx.beginPath();
    const n = track.line.length;
    for (let i = 0; i <= n; i += 1) {
      const p = track.line[i % n];
      const [sx, sy] = worldToScreen(camera, p[0], p[1]);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
  }

  // Decoration is fixed per track: trees, stands and water, placed once
  // from a seeded shuffle so the same track always looks the same.
  const decorCache = new Map();
  function decorFor(track) {
    if (decorCache.has(track.def.id)) return decorCache.get(track.def.id);
    let seed = 12345 + track.def.id.length * 977;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const trees = [];
    const water = [];
    const b = track.bounds;
    for (let i = 0; i < 90; i += 1) {
      const x = b.minX - 120 + rnd() * (b.maxX - b.minX + 240);
      const y = b.minY - 120 + rnd() * (b.maxY - b.minY + 240);
      let far = true;
      for (let s = 0; s < track.line.length; s += 8) {
        const p = track.line[s];
        if (Math.hypot(p[0] - x, p[1] - y) < track.width / 2 + 70) {
          far = false;
          break;
        }
      }
      if (far) trees.push([x, y, 14 + rnd() * 18]);
    }
    for (let i = 0; i < 3; i += 1) {
      const x = b.minX + rnd() * (b.maxX - b.minX);
      const y = b.minY + rnd() * (b.maxY - b.minY);
      let far = true;
      for (let s = 0; s < track.line.length; s += 8) {
        const p = track.line[s];
        if (Math.hypot(p[0] - x, p[1] - y) < track.width / 2 + 220) {
          far = false;
          break;
        }
      }
      if (far) water.push([x, y, 120 + rnd() * 160]);
    }
    const decor = { trees, water };
    decorCache.set(track.def.id, decor);
    return decor;
  }

  function drawTrack(camera, track, raceTime) {
    const z = camera.zoom;
    // Ground: deep dusk green with a soft vignette feel from the edges.
    ctx.fillStyle = '#1d3a24';
    ctx.fillRect(0, 0, width, height);
    const decor = decorFor(track);
    for (const [x, y, r] of decor.water) {
      const [sx, sy] = worldToScreen(camera, x, y);
      ctx.fillStyle = '#17456b';
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * z, r * z * 0.6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Runoff: a pale apron hugging the asphalt.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    tracePath(track, camera);
    ctx.strokeStyle = '#c9b489';
    ctx.lineWidth = (track.width + 46) * z;
    ctx.stroke();
    // Asphalt.
    tracePath(track, camera);
    ctx.strokeStyle = '#33363d';
    ctx.lineWidth = track.width * z;
    ctx.stroke();
    // Edge lines.
    tracePath(track, camera);
    ctx.strokeStyle = '#e8e6df';
    ctx.lineWidth = 3 * z;
    ctx.setLineDash([]);
    ctx.stroke();
    // Centre dashes.
    tracePath(track, camera);
    ctx.strokeStyle = 'rgba(232, 230, 223, 0.55)';
    ctx.lineWidth = 3 * z;
    ctx.setLineDash([26 * z, 30 * z]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Red and white curbs where the road bends hard.
    const n = track.line.length;
    for (let i = 0; i < n; i += 6) {
      const a = track.heading[i];
      const b = track.heading[(i + 6) % n];
      let turn = b - a;
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
      if (Math.abs(turn) < 0.12) continue;
      const p = track.line[i];
      const nx = Math.cos(a + Math.PI / 2);
      const ny = Math.sin(a + Math.PI / 2);
      const side = turn > 0 ? -1 : 1;
      const [sx, sy] = worldToScreen(camera, p[0] + nx * side * (track.width / 2 + 8), p[1] + ny * side * (track.width / 2 + 8));
      ctx.fillStyle = Math.floor(i / 6) % 2 === 0 ? '#d23b2e' : '#f5f1e6';
      ctx.beginPath();
      ctx.arc(sx, sy, 7 * z, 0, Math.PI * 2);
      ctx.fill();
    }
    // Start / finish line: a checkered band across the road.
    const s = track.start;
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    for (let k = -6; k < 6; k += 1) {
      for (let r = 0; r < 2; r += 1) {
        const [sx, sy] = worldToScreen(camera, s.x + nx * k * 11 + Math.cos(s.angle) * (r * 11 - 11), s.y + ny * k * 11 + Math.sin(s.angle) * (r * 11 - 11));
        ctx.fillStyle = (k + r) % 2 === 0 ? '#f5f1e6' : '#14161c';
        ctx.fillRect(sx - 6 * z, sy - 6 * z, 12 * z, 12 * z);
      }
    }
    // Trees.
    for (const [x, y, r] of decor.trees) {
      const [sx, sy] = worldToScreen(camera, x, y);
      if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;
      ctx.fillStyle = '#2c5a34';
      ctx.beginPath();
      ctx.arc(sx, sy, r * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a7a44';
      ctx.beginPath();
      ctx.arc(sx - r * z * 0.25, sy - r * z * 0.25, r * z * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    void raceTime;
  }

  function drawCarShape(camera, car) {
    const z = camera.zoom;
    const [sx, sy] = worldToScreen(camera, car.x, car.y);
    const len = car.spec.length * z;
    const wid = car.spec.width * z;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    roundRect(ctx, -len / 2 + 3, -wid / 2 + 4, len, wid, 8 * z);
    ctx.fill();
    // Body.
    ctx.fillStyle = car.color;
    roundRect(ctx, -len / 2, -wid / 2, len, wid, 8 * z);
    ctx.fill();
    // Nose stripe and spoiler.
    ctx.fillStyle = car.spec.trim;
    ctx.fillRect(len * 0.18, -wid / 2 + 2 * z, len * 0.16, wid - 4 * z);
    ctx.fillRect(-len / 2 - 2 * z, -wid / 2 - 2 * z, 5 * z, wid + 4 * z);
    // Windshield and roof.
    ctx.fillStyle = 'rgba(20, 24, 34, 0.9)';
    roundRect(ctx, -len * 0.08, -wid * 0.32, len * 0.26, wid * 0.64, 4 * z);
    ctx.fill();
    // Headlights.
    ctx.fillStyle = '#fff6c9';
    ctx.fillRect(len / 2 - 3 * z, -wid / 2 + 2 * z, 3 * z, 5 * z);
    ctx.fillRect(len / 2 - 3 * z, wid / 2 - 7 * z, 3 * z, 5 * z);
    // Drift smoke.
    if (car.drift > 0.3) {
      ctx.fillStyle = `rgba(230, 230, 220, ${0.25 * car.drift})`;
      ctx.beginPath();
      ctx.arc(-len / 2, -wid / 2, 10 * z * car.drift, 0, Math.PI * 2);
      ctx.arc(-len / 2, wid / 2, 10 * z * car.drift, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Player marker: a small white ring so the eye finds your car.
    if (car.isPlayer) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(len, wid) * 0.75, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawHud(race, position, speedKmh) {
    const pad = 16 * scale;
    const player = race.player;
    // Top-left: lap and times.
    panel(12, 12, 300 * scale, 108 * scale);
    text(`LAP ${Math.min(player.lap, LAP_COUNT)} / ${LAP_COUNT}`, 28, 40, `700 ${24 * scale}px system-ui, sans-serif`, INK);
    text(`TIME ${formatTime(race.time)}`, 28, 68, `500 ${17 * scale}px system-ui, sans-serif`, '#c9c4b4');
    text(`BEST ${formatTime(race.bestLap)}`, 28, 92, `500 ${17 * scale}px system-ui, sans-serif`, '#c9c4b4');
    // Top-right: position, big.
    panel(width - 212, 12, 200, 108);
    text(ordinal(position), width - 112, 62, `700 ${44 * scale}px system-ui, sans-serif`, ACCENT, 'center');
    text(`of ${race.cars.length}`, width - 112, 92, `500 ${17 * scale}px system-ui, sans-serif`, '#c9c4b4', 'center');
    // Bottom-right: speed and nitro.
    panel(width - 252, height - 108, 240, 96);
    text(`${Math.round(speedKmh)}`, width - 132, height - 52, `700 ${46 * scale}px system-ui, sans-serif`, INK, 'center');
    text('km/h', width - 132, height - 28, `500 ${15 * scale}px system-ui, sans-serif`, '#c9c4b4', 'center');
    if (race.upgrades.nitro > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(width - 236, height - 116, 208, 8);
      ctx.fillStyle = '#4db2ff';
      ctx.fillRect(width - 236, height - 116, 208 * player.nitro, 8);
      text('NITRO — hold Shift', width - 132, height - 122, `500 ${12 * scale}px system-ui, sans-serif`, '#9fc6e8', 'center');
    }
    // Centre message (Final lap, Lap 2).
    if (race.messageTime > 0 && race.message) {
      ctx.globalAlpha = Math.min(1, race.messageTime);
      text(race.message, width / 2, 150, `700 ${40 * scale}px system-ui, sans-serif`, ACCENT, 'center');
      ctx.globalAlpha = 1;
    }
    drawMinimap(race);
    // Controls reminder, small and out of the way.
    text('Arrows / WASD drive · Shift nitro · P pause · M mute', 16, height - 12, `500 ${13 * scale}px system-ui, sans-serif`, 'rgba(245, 241, 230, 0.55)');
  }

  function drawMinimap(race) {
    const track = race.track;
    const b = track.bounds;
    const mw = 230 * scale;
    const mh = 150 * scale;
    const mx = 12;
    const my = height - mh - 12;
    panel(mx, my, mw, mh);
    const spanX = b.maxX - b.minX || 1;
    const spanY = b.maxY - b.minY || 1;
    const s = Math.min((mw - 24) / spanX, (mh - 24) / spanY);
    const ox = mx + (mw - spanX * s) / 2;
    const oy = my + (mh - spanY * s) / 2;
    ctx.beginPath();
    for (let i = 0; i <= track.line.length; i += 1) {
      const p = track.line[i % track.line.length];
      const x = ox + (p[0] - b.minX) * s;
      const y = oy + (p[1] - b.minY) * s;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#8a8f9a';
    ctx.lineWidth = 5;
    ctx.stroke();
    for (const car of race.cars) {
      const x = ox + (car.x - b.minX) * s;
      const y = oy + (car.y - b.minY) * s;
      ctx.fillStyle = car === race.player ? '#ffffff' : car.color;
      ctx.beginPath();
      ctx.arc(x, y, car === race.player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
  }

  function text(str, x, y, font, color, align = 'left') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  return {
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    get scale() {
      return scale;
    },
    resize,
    drawRace(race, camera, position) {
      ctx.clearRect(0, 0, width, height);
      drawTrack(camera, race.track, race.time);
      const sorted = [...race.cars].sort((a, b) => a.y - b.y);
      for (const car of sorted) drawCarShape(camera, car);
      const speedKmh = Math.abs(race.player.speed) * 0.62;
      drawHud(race, position, speedKmh);
    },
    drawBackdrop() {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#1a1430');
      grad.addColorStop(0.55, '#3a1f3d');
      grad.addColorStop(1, '#8a3b2e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#ffcf3d';
      ctx.beginPath();
      ctx.arc(width * 0.88, height * 0.14, 58 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 207, 61, 0.25)';
      ctx.beginPath();
      ctx.arc(width * 0.88, height * 0.14, 92 * scale, 0, Math.PI * 2);
      ctx.fill();
    },
    text,
    panel,
    roundRect,
    ctx() {
      return ctx;
    },
  };
}
