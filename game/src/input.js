// Keyboard and pointer input. Directions and sprint are held state;
// shoot and pass are edge-triggered presses, taken once per frame.
import { FIELD } from './config.js';

export const ACTION_NONE = 0;
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, sprint: false };
  let shootPressed = false;
  let passPressed = false;
  let actions = ACTION_NONE;
  let pointer = null;

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      shootPressed = true;
      actions |= ACTION_CONFIRM;
      e.preventDefault();
    } else if (e.code === 'KeyX' || e.code === 'KeyK') {
      passPressed = true;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (e.code === 'KeyM') {
      actions |= ACTION_MUTE;
    }
    const dir = KEYMAP[e.code];
    if (dir) {
      held[dir] = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) held[dir] = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointer = null;
  });
  window.addEventListener('pointermove', (e) => {
    if (pointer !== null) pointer = { x: e.clientX, y: e.clientY };
  });

  return {
    controls() {
      return { ...held };
    },
    /** Shoot/pass pressed since the last take, then cleared. */
    takePresses() {
      const out = { shoot: shootPressed, pass: passPressed };
      shootPressed = false;
      passPressed = false;
      return out;
    },
    takeActions() {
      const out = actions;
      actions = ACTION_NONE;
      return out;
    },
    heldPointer() {
      return pointer;
    },
    /** Where the playfield sits inside the window, so a pointer maps onto the pitch. */
    fieldFromClient(clientX, clientY) {
      const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
      const offsetX = (window.innerWidth - FIELD.width * scale) / 2;
      const offsetY = (window.innerHeight - FIELD.height * scale) / 2;
      return { x: (clientX - offsetX) / scale, y: (clientY - offsetY) / scale };
    },
  };
}
