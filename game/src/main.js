// Boot and the one loop: input every frame, the race advancing in fixed
// 1/60 s steps, and the renderer painting what is there. The game moves
// between menu, countdown, race, results and shop screens.
//
// ?seed=N fixes the rivals and the race. ?shot=race|start|select|finish
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { SAVE_KEY, STEP, TRACKS, UPGRADES } from './config.js';
import { createRandom } from './random.js';
import {
  PHASE_COUNTDOWN,
  PHASE_FINISH,
  PHASE_MENU,
  PHASE_RACE,
  PHASE_SHOP,
  createRace,
  nextRound,
  startRace,
  stepRace,
} from './race.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createScreens } from './screens.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const race = createRace();
const renderer = createRenderer(canvas);
const screens = createScreens(renderer);
const audio = createAudio();

function readSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && typeof saved.credits === 'number') race.credits = saved.credits;
    if (saved && saved.upgrades) race.upgrades = { ...race.upgrades, ...saved.upgrades };
    if (saved && typeof saved.round === 'number') race.round = saved.round;
  } catch {
    // A missing or broken save just starts a fresh championship.
  }
}

function writeSave() {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify({
      credits: race.credits,
      upgrades: race.upgrades,
      round: race.round,
    }));
  } catch {
    // Storage can be off: the championship then lasts this visit only.
  }
}

function readBest(trackId) {
  try {
    const raw = window.localStorage.getItem(`${BEST_KEY}.${trackId}`);
    return Number.parseFloat(raw ?? '') || 0;
  } catch {
    return 0;
  }
}

function writeBest(trackId, value) {
  try {
    window.localStorage.setItem(`${BEST_KEY}.${trackId}`, String(value));
  } catch {
    // Best lap is a nice-to-have; the race goes on without it.
  }
}

readSave();

function cameraFor() {
  const player = race.player;
  const zoom = Math.min(renderer.width / 1500, renderer.height / 850);
  return { x: player.x, y: player.y, zoom };
}

function runShot(name) {
  const staged = stageShot(name, race, rng);
  let painted = 0;
  function paint() {
    if (staged.phase === 'menu') {
      renderer.drawBackdrop();
      screens.drawMenu(race, null);
    } else if (staged.phase === PHASE_COUNTDOWN) {
      const camera = cameraFor();
      renderer.drawRace(race, camera, 1);
      screens.drawCountdown(race);
    } else if (staged.phase === 'finish') {
      screens.drawResults(race);
    } else {
      const camera = cameraFor();
      renderer.drawRace(race, camera, race.positions.indexOf(race.player) + 1 || 1);
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = PHASE_MENU;
  let position = 1;
  let paused = false;
  let accumulator = 0;
  let last = performance.now();
  let menuButtons = null;
  let shopButtons = null;
  let lastBeep = -1;

  function announce(message) {
    status.textContent = message;
  }

  function beginRace() {
    audio.unlock();
    startRace(race, rng);
    screen = PHASE_COUNTDOWN;
    lastBeep = -1;
    announce(`${TRACKS[race.trackIndex].name}. ${race.cars.length} cars, 3 laps.`);
  }

  function openShop() {
    writeSave();
    screen = PHASE_SHOP;
    announce('Upgrade shop. Spend your credits, then start the next round.');
  }

  function buyUpgrade(id) {
    const up = UPGRADES.find((u) => u.id === id);
    if (!up) return;
    const level = race.upgrades[id];
    if (level >= up.max) return;
    const cost = up.base * (level + 1);
    if (race.credits < cost) return;
    race.credits -= cost;
    race.upgrades[id] = level + 1;
    audio.beep();
    writeSave();
  }

  function handleMenuClick(click) {
    if (!click || !menuButtons) return false;
    for (const b of menuButtons.carButtons) {
      if (screens.inside(b, click)) {
        race.carIndex = b.index;
        return true;
      }
    }
    for (const b of menuButtons.trackButtons) {
      if (screens.inside(b, click)) {
        race.trackIndex = b.index;
        return true;
      }
    }
    if (screens.inside(menuButtons.start, click)) {
      beginRace();
      return true;
    }
    return false;
  }

  function handleShopClick(click) {
    if (!click || !shopButtons) return false;
    for (const b of shopButtons.buyButtons) {
      if (!b.maxed && screens.inside(b, click)) {
        buyUpgrade(b.id);
        return true;
      }
    }
    if (screens.inside(shopButtons.next, click)) {
      nextRound(race);
      screen = PHASE_MENU;
      return true;
    }
    return false;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === PHASE_MENU) {
      if (actions & ACTION_CONFIRM) beginRace();
    } else if (screen === PHASE_FINISH) {
      if (actions & ACTION_CONFIRM) openShop();
    } else if (screen === PHASE_SHOP) {
      if (actions & ACTION_CONFIRM) {
        nextRound(race);
        screen = PHASE_MENU;
      }
    } else if (actions & ACTION_PAUSE) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
    }
  }

  function step() {
    if (screen === PHASE_COUNTDOWN) {
      const before = Math.ceil(race.countdown);
      stepRace(race, input, STEP);
      const after = Math.ceil(race.countdown);
      if (after !== before && after > 0) {
        audio.beep();
        lastBeep = after;
      }
      if (race.phase === PHASE_RACE) {
        audio.go();
        announce('Go.');
      }
    } else if (screen === PHASE_RACE && !paused) {
      const wasOffroad = race.player.offroad;
      position = stepRace(race, input, STEP) || position;
      audio.setEngine(Math.abs(race.player.speed) / 640, true);
      if (race.player.offroad && !wasOffroad) audio.scrape();
      if (race.phase === PHASE_FINISH) {
        audio.finish();
        audio.setEngine(0, false);
        if (race.results && race.results.bestLap > 0) {
          const prev = readBest(TRACKS[race.trackIndex].id);
          if (!prev || race.results.bestLap < prev) writeBest(TRACKS[race.trackIndex].id, race.results.bestLap);
        }
        writeSave();
        screen = PHASE_FINISH;
        announce(`Finished ${race.results.position === 1 ? 'first' : `in place ${race.results.position}`}. ${race.results.prize} credits.`);
      }
    } else {
      audio.setEngine(0, false);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const click = input.takeClick();
    if (screen === PHASE_MENU) handleMenuClick(click);
    else if (screen === PHASE_SHOP) handleShopClick(click);

    if (screen === PHASE_COUNTDOWN || screen === PHASE_RACE) {
      while (accumulator >= STEP && (screen === PHASE_COUNTDOWN || screen === PHASE_RACE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    if (screen === PHASE_MENU) {
      renderer.drawBackdrop();
      menuButtons = screens.drawMenu(race, input.mouse);
    } else if (screen === PHASE_COUNTDOWN) {
      const camera = cameraFor();
      renderer.drawRace(race, camera, 1);
      screens.drawCountdown(race);
    } else if (screen === PHASE_RACE) {
      const camera = cameraFor();
      renderer.drawRace(race, camera, position);
      if (paused) screens.drawPaused();
    } else if (screen === PHASE_FINISH) {
      screens.drawResults(race);
    } else if (screen === PHASE_SHOP) {
      shopButtons = screens.drawShop(race, input.mouse);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === PHASE_RACE) paused = true;
  });

  announce('Sunset Grand Prix. Pick a car and a track, then press Space to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
