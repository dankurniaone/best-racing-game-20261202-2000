// The screens around the race: title and car/track pick, the countdown
// lights, the results table and the upgrade shop between rounds.
// Buttons are drawn here and hit-tested here, so the menu is one file.
import { CARS, LAP_COUNT, TRACKS, UPGRADES } from './config.js';
import { formatTime, ordinal } from './race.js';

const INK = '#f5f1e6';
const DIM = '#c9c4b4';
const ACCENT = '#ffcf3d';
const PANEL = 'rgba(12, 16, 26, 0.85)';

export function createScreens(renderer) {
  const ctx = renderer.ctx();
  let width = renderer.width;
  let height = renderer.height;
  let scale = renderer.scale;

  function sync() {
    width = renderer.width;
    height = renderer.height;
    scale = renderer.scale;
  }

  function title(str, y, size, color = INK) {
    ctx.font = `800 ${size * scale}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(str, width / 2, y);
  }

  function line(str, y, size, color = DIM) {
    ctx.font = `500 ${size * scale}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(str, width / 2, y);
  }

  function button(x, y, w, h, label, active, hot) {
    ctx.fillStyle = active ? ACCENT : hot ? 'rgba(255, 207, 61, 0.25)' : 'rgba(255, 255, 255, 0.1)';
    renderer.roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? ACCENT : 'rgba(245, 241, 230, 0.35)';
    ctx.lineWidth = active ? 3 : 1;
    renderer.roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.font = `700 ${17 * scale}px system-ui, sans-serif`;
    ctx.fillStyle = active ? '#14161c' : INK;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 6 * scale);
    return { x, y, w, h };
  }

  function inside(box, p) {
    return p && p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
  }

  // Title + pick your car and track. Returns the buttons hit-tested.
  function drawMenu(race, hover) {
    sync();
    renderer.drawBackdrop();
    title('SUNSET GRAND PRIX', 96 * scale, 64);
    line('Three tracks. Four cars. One sunset. Win the round, spend the prize.', 132 * scale, 19);
    line(`Round ${race.round} of the championship · ${race.credits} credits in the bank`, 162 * scale, 16, ACCENT);

    // Car cards.
    line('PICK YOUR CAR', 210 * scale, 15, ACCENT);
    const cardW = 260 * scale;
    const cardH = 150 * scale;
    const gap = 20 * scale;
    const totalW = CARS.length * cardW + (CARS.length - 1) * gap;
    let x = (width - totalW) / 2;
    const carButtons = [];
    CARS.forEach((car, i) => {
      const hot = hover && hover.x >= x && hover.x <= x + cardW && hover.y >= 226 * scale && hover.y <= 226 * scale + cardH;
      ctx.fillStyle = race.carIndex === i ? 'rgba(255, 207, 61, 0.16)' : PANEL;
      renderer.roundRect(ctx, x, 226 * scale, cardW, cardH, 12);
      ctx.fill();
      ctx.strokeStyle = race.carIndex === i ? ACCENT : 'rgba(245, 241, 230, 0.25)';
      ctx.lineWidth = race.carIndex === i ? 3 : 1;
      renderer.roundRect(ctx, x, 226 * scale, cardW, cardH, 12);
      ctx.stroke();
      // A top-down sketch of the car.
      ctx.save();
      ctx.translate(x + cardW / 2, 272 * scale);
      ctx.fillStyle = car.color;
      renderer.roundRect(ctx, -46 * scale, -13 * scale, 92 * scale, 26 * scale, 8 * scale);
      ctx.fill();
      ctx.fillStyle = car.trim;
      ctx.fillRect(-14 * scale, -10 * scale, 20 * scale, 20 * scale);
      ctx.restore();
      ctx.font = `700 ${20 * scale}px system-ui, sans-serif`;
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.fillText(car.name, x + cardW / 2, 316 * scale);
      ctx.font = `500 ${13 * scale}px system-ui, sans-serif`;
      ctx.fillStyle = DIM;
      ctx.fillText(`Top ${Math.round(car.topSpeed * 0.62)} km/h · Grip ${car.grip.toFixed(1)}`, x + cardW / 2, 340 * scale);
      ctx.fillText(car.blurb, x + cardW / 2, 360 * scale);
      carButtons.push({ x, y: 226 * scale, w: cardW, h: cardH, index: i });
      void hot;
      x += cardW + gap;
    });

    // Track cards.
    line('PICK YOUR TRACK', 420 * scale, 15, ACCENT);
    const trackButtons = [];
    const tw = 300 * scale;
    const th = 96 * scale;
    const tTotal = TRACKS.length * tw + (TRACKS.length - 1) * gap;
    let tx = (width - tTotal) / 2;
    TRACKS.forEach((track, i) => {
      ctx.fillStyle = race.trackIndex === i ? 'rgba(255, 207, 61, 0.16)' : PANEL;
      renderer.roundRect(ctx, tx, 440 * scale, tw, th, 12);
      ctx.fill();
      ctx.strokeStyle = race.trackIndex === i ? ACCENT : 'rgba(245, 241, 230, 0.25)';
      ctx.lineWidth = race.trackIndex === i ? 3 : 1;
      renderer.roundRect(ctx, tx, 440 * scale, tw, th, 12);
      ctx.stroke();
      ctx.font = `700 ${19 * scale}px system-ui, sans-serif`;
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.fillText(track.name, tx + tw / 2, 476 * scale);
      ctx.font = `500 ${13 * scale}px system-ui, sans-serif`;
      ctx.fillStyle = DIM;
      ctx.fillText(`${track.place} · ${'★'.repeat(track.difficulty)}${'☆'.repeat(3 - track.difficulty)} · ${LAP_COUNT} laps`, tx + tw / 2, 500 * scale);
      trackButtons.push({ x: tx, y: 440 * scale, w: tw, h: th, index: i });
      tx += tw + gap;
    });

    const start = button(width / 2 - 130 * scale, 570 * scale, 260 * scale, 54 * scale, 'START RACE', false, false);
    line('Arrows or WASD to drive · Shift for nitro · P pauses · M mutes', 660 * scale, 14);
    return { carButtons, trackButtons, start };
  }

  function drawCountdown(race) {
    sync();
    const t = race.countdown;
    const lit = t > 2.2 ? 0 : t > 1.2 ? 1 : t > 0.2 ? 2 : 3;
    const cx = width / 2;
    const cy = 220 * scale;
    ctx.fillStyle = PANEL;
    renderer.roundRect(ctx, cx - 190 * scale, cy - 60 * scale, 380 * scale, 120 * scale, 14);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < lit ? '#ff3b30' : 'rgba(255, 255, 255, 0.15)';
      ctx.beginPath();
      ctx.arc(cx - 110 * scale + i * 110 * scale, cy, 34 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    if (lit === 3) title('GO', cy + 130 * scale, 56, ACCENT);
    else title('READY', cy + 130 * scale, 40);
    line(`${race.track.def.name} · ${LAP_COUNT} laps · ${race.cars.length} cars`, cy + 170 * scale, 17);
  }

  function drawResults(race) {
    sync();
    renderer.drawBackdrop();
    const r = race.results;
    title(r.position === 1 ? 'YOU WIN' : `YOU FINISHED ${ordinal(r.position).toUpperCase()}`, 110 * scale, 56, r.position === 1 ? ACCENT : INK);
    line(`${race.track.def.name} · Round ${r.round} · ${formatTime(r.time)} · Best lap ${formatTime(r.bestLap)}`, 148 * scale, 18);
    line(`Prize: ${r.prize} credits · Bank now ${race.credits} credits`, 178 * scale, 18, ACCENT);
    // Results table.
    const tw = 460 * scale;
    const x0 = (width - tw) / 2;
    let y = 220 * scale;
    ctx.fillStyle = PANEL;
    renderer.roundRect(ctx, x0, y - 30 * scale, tw, (r.order.length + 1) * 34 * scale + 20 * scale, 12);
    ctx.fill();
    r.order.forEach((name, i) => {
      const isPlayer = name === race.player.name;
      ctx.font = `${isPlayer ? 700 : 500} ${17 * scale}px system-ui, sans-serif`;
      ctx.fillStyle = isPlayer ? ACCENT : INK;
      ctx.textAlign = 'left';
      ctx.fillText(`${ordinal(i + 1)}`, x0 + 20 * scale, y);
      ctx.fillText(name + (isPlayer ? '  (you)' : ''), x0 + 80 * scale, y);
      if (i === 0) {
        ctx.textAlign = 'right';
        ctx.fillText(formatTime(r.time), x0 + tw - 20 * scale, y);
      }
      y += 34 * scale;
    });
    ctx.font = `500 ${15 * scale}px system-ui, sans-serif`;
    ctx.fillStyle = DIM;
    ctx.textAlign = 'center';
    ctx.fillText('Press Space for the upgrade shop', width / 2, y + 30 * scale);
  }

  function drawShop(race, hover) {
    sync();
    renderer.drawBackdrop();
    title('UPGRADE SHOP', 96 * scale, 48);
    line(`Round ${race.round + 1} is next: ${TRACKS[(race.trackIndex + 1) % TRACKS.length].name} · You hold ${race.credits} credits`, 132 * scale, 18, ACCENT);
    const bw = 560 * scale;
    const x0 = (width - bw) / 2;
    let y = 190 * scale;
    const buyButtons = [];
    UPGRADES.forEach((up) => {
      const level = race.upgrades[up.id];
      const cost = up.base * (level + 1);
      const maxed = level >= up.max;
      ctx.fillStyle = PANEL;
      renderer.roundRect(ctx, x0, y, bw, 76 * scale, 12);
      ctx.fill();
      ctx.font = `700 ${20 * scale}px system-ui, sans-serif`;
      ctx.fillStyle = INK;
      ctx.textAlign = 'left';
      ctx.fillText(up.name, x0 + 20 * scale, y + 32 * scale);
      ctx.font = `500 ${15 * scale}px system-ui, sans-serif`;
      ctx.fillStyle = DIM;
      ctx.fillText(`${up.desc} · Level ${level}/${up.max}`, x0 + 20 * scale, y + 58 * scale);
      const label = maxed ? 'MAXED' : `${cost} credits`;
      const btn = button(x0 + bw - 170 * scale, y + 16 * scale, 150 * scale, 44 * scale, label, false, false);
      buyButtons.push({ ...btn, id: up.id, cost, maxed });
      y += 92 * scale;
    });
    const next = button(width / 2 - 130 * scale, y + 10 * scale, 260 * scale, 54 * scale, 'NEXT ROUND', false, false);
    line('Upgrades stay with your car for the whole championship', y + 100 * scale, 14);
    return { buyButtons, next };
  }

  function drawPaused() {
    sync();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.6)';
    ctx.fillRect(0, 0, width, height);
    title('PAUSED', 300 * scale, 56);
    line('Press P or Space to keep racing', 350 * scale, 18);
  }

  return { drawMenu, drawCountdown, drawResults, drawShop, drawPaused, inside, button };
}
