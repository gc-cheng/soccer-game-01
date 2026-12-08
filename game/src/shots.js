// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real match forward from a fresh kickoff for a fixed number of steps,
// steered by a simple autopilot (chase the ball, dribble at the goal, shoot
// in range, pass when pressed), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { FIELD, SHOOT } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 15;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 60;

/** One step of the pilot for the player the world says you steer. */
export function autopilot(state) {
  const controls = { up: false, down: false, left: false, right: false, sprint: false, shoot: false, pass: false };
  const me = state.players[state.controlled];
  const ball = state.ball;
  if (!me) return controls;

  let tx;
  let ty;
  if (ball.carrier === me) {
    // Dribble at the rivals' goal; shoot in range, pass when pressed.
    const goalX = FIELD.width;
    const dist = Math.hypot(goalX - me.x, FIELD.height / 2 - me.y);
    let nearestRival = Infinity;
    for (const p of state.players) {
      if (p.team === me.team) continue;
      nearestRival = Math.min(nearestRival, Math.hypot(p.x - me.x, p.y - me.y));
    }
    if (dist < SHOOT.range) {
      controls.shoot = true;
      return controls;
    }
    if (nearestRival < 22) {
      controls.pass = true;
      return controls;
    }
    tx = me.x + (goalX - me.x) * 0.6;
    ty = me.y + (FIELD.height / 2 - me.y) * 0.6;
    controls.sprint = dist > 200;
  } else {
    tx = ball.x;
    ty = ball.y;
    controls.sprint = Math.hypot(ball.x - me.x, ball.y - me.y) > 220;
  }
  const dx = tx - me.x;
  const dy = ty - me.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return controls;
  controls.right = dx / len > 0.35;
  controls.left = dx / len < -0.35;
  controls.down = dy / len > 0.35;
  controls.up = dy / len < -0.35;
  return controls;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.resetPositions();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) {
      world.step(SAMPLE, { up: false, down: false, left: false, right: false, sprint: false, shoot: false, pass: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / SAMPLE; index += 1) {
    const events = world.step(SAMPLE, autopilot(world.state), false);
    if (world.state.over) break;
    void events;
  }
  const over = world.state.over;
  const screen = !over ? SCREEN_PLAY : world.state.won ? SCREEN_WIN : SCREEN_OVER;
  return { screen, best: world.state.scoreYou };
}
