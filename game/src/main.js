// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, won and full time. The pointer steers too: hold it and the player
// runs toward it.
//
// ?seed=N fixes the bounce and the crowd. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP, TEAM_YOU } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_SAVE, EVENT_SHOT,
  EVENT_WHISTLE, EVENT_WIN,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.resetPositions();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle();
    announce('Playing. 90 seconds, most goals wins.');
  }

  function endGame() {
    screen = world.state.won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.scoreYou > best) {
      best = world.state.scoreYou;
      saveBest(best);
    }
    announce(world.state.won
      ? `Full time. You win ${world.state.scoreYou} to ${world.state.scoreRivals}.`
      : `Full time. ${world.state.scoreYou} to ${world.state.scoreRivals}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  /** Keyboard controls, with the held pointer steering instead when it is down. */
  function controls() {
    const keys = input.controls();
    const presses = input.takePresses();
    const pointer = input.heldPointer();
    const out = { ...keys, shoot: presses.shoot, pass: presses.pass };
    if (pointer === null || screen !== SCREEN_PLAY) return out;
    const me = world.state.players[world.state.controlled];
    const target = input.fieldFromClient(pointer.x, pointer.y);
    const dx = target.x - me.x;
    const dy = target.y - me.y;
    const len = Math.hypot(dx, dy);
    if (len < 8) return out;
    return {
      ...out,
      up: dy / len < -0.35,
      down: dy / len > 0.35,
      left: dx / len < -0.35,
      right: dx / len > 0.35,
      sprint: false,
    };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { up: false, down: false, left: false, right: false, sprint: false, shoot: false, pass: false }, true);
      return;
    }
    const events = world.step(STEP, controls(), false);
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_SHOT) audio.shot();
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_GOAL) {
      audio.goal();
      announce(world.state.goalScorer === TEAM_YOU ? 'GOAL! You score!' : 'GOAL! Rivals score!');
    }
    if (events & EVENT_WHISTLE) audio.whistle(true);
    if (events & EVENT_WIN) announce('You win!');
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  // Test hooks: the keyboard smoke test reads the live world and screen.
  window.__world = world;
  window.__getScreen = () => screen;

  announce('Golden Boot Derby. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
