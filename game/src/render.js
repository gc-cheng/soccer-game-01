// Everything the eye sees: the stands and crowd, the striped pitch with
// its markings, the two goals, the kits, the ball with its shadow and loft,
// the scoreboard, and the title, pause and full-time screens.
import { BALL_RADIUS, FIELD, GOAL_DEPTH, GOAL_MOUTH, PLAYER_RADIUS } from './config.js';
import { TEAM_RIVALS, TEAM_YOU } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const CENTER_Y = FIELD.height / 2;
const STAND_TOP = 46;
const STAND_BOTTOM = 46;

function crowdDots(seed) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const dots = [];
  const colors = ['#e8e8e8', '#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'];
  for (let i = 0; i < 260; i += 1) {
    const top = next() < 0.5;
    dots.push({
      x: 24 + next() * (FIELD.width - 48),
      y: top ? 8 + next() * (STAND_TOP - 16) : FIELD.height - STAND_BOTTOM + 8 + next() * (STAND_TOP - 16),
      r: 2.5 + next() * 2.5,
      color: colors[Math.floor(next() * colors.length)],
      jump: next() * Math.PI * 2,
    });
  }
  return dots;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = crowdDots(7);

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.floor(FIELD.width * scale);
    canvas.height = Math.floor(FIELD.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    return scale;
  }

  function drawStands(state, time) {
    ctx.fillStyle = '#101826';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const d of crowd) {
      const jump = state.crowd > 0.5 ? Math.abs(Math.sin(time * 9 + d.jump)) * 7 * state.crowd : 0;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#f5a623';
    ctx.fillRect(0, STAND_TOP - 8, FIELD.width, 8);
    ctx.fillRect(0, FIELD.height - STAND_BOTTOM, FIELD.width, 8);
    ctx.fillStyle = '#101826';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOLDEN BOOT DERBY  •  MAKE.FUN  •  GOLDEN BOOT DERBY  •  MAKE.FUN', FIELD.width / 2, STAND_TOP - 1);
    ctx.fillText('GOLDEN BOOT DERBY  •  MAKE.FUN  •  GOLDEN BOOT DERBY  •  MAKE.FUN', FIELD.width / 2, FIELD.height - STAND_BOTTOM + 7);
  }

  function drawPitch() {
    const top = STAND_TOP;
    const bottom = FIELD.height - STAND_BOTTOM;
    const height = bottom - top;
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
      ctx.fillRect((FIELD.width / 10) * i, top, FIELD.width / 10, height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, top + 4, FIELD.width - 8, height - 8);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(FIELD.width / 2, top + 4);
    ctx.lineTo(FIELD.width / 2, bottom - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, CENTER_Y, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, CENTER_Y, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const left of [true, false]) {
      const x0 = left ? 4 : FIELD.width - 4;
      const dir = left ? 1 : -1;
      ctx.strokeRect(left ? 4 : FIELD.width - 4 - 120, top + 4 + (height - 300) / 2, 120 * dir, 300);
      ctx.strokeRect(left ? 4 : FIELD.width - 4 - 52, top + 4 + (height - 170) / 2, 52 * dir, 170);
      ctx.beginPath();
      ctx.arc(left ? 4 + 84 : FIELD.width - 4 - 84, CENTER_Y, 3, 0, Math.PI * 2);
      ctx.fill();
      void x0;
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [[4, top + 4, 0], [FIELD.width - 4, top + 4, Math.PI / 2], [4, bottom - 4, -Math.PI / 2], [FIELD.width - 4, bottom - 4, Math.PI]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const top = STAND_TOP;
    const bottom = FIELD.height - STAND_BOTTOM;
    void top;
    void bottom;
    for (const left of [true, false]) {
      const x = left ? 2 : FIELD.width - 2;
      const gx = left ? -GOAL_DEPTH + 2 : FIELD.width + GOAL_DEPTH - 2;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(Math.min(x, gx), CENTER_Y - GOAL_MOUTH / 2, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        const gy = CENTER_Y - GOAL_MOUTH / 2 + (GOAL_MOUTH / 5) * i;
        ctx.beginPath();
        ctx.moveTo(Math.min(x, gx), gy);
        ctx.lineTo(Math.max(x, gx), gy);
        ctx.stroke();
      }
    }
  }

  function drawPlayer(p, isControlled, time) {
    // Shadow and kit.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 4, PLAYER_RADIUS, PLAYER_RADIUS * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isControlled) {
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 5 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = p.team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = p.team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_RADIUS + 4), p.y + p.faceY * (PLAYER_RADIUS + 4));
    ctx.stroke();
    // Number.
    ctx.fillStyle = p.team.number;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Stamina bar over the controlled player.
    if (isControlled) {
      const w = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - w / 2, p.y - PLAYER_RADIUS - 14, w, 5);
      ctx.fillStyle = p.stamina > 30 ? '#7CFC00' : '#ff5d5d';
      ctx.fillRect(p.x - w / 2 + 1, p.y - PLAYER_RADIUS - 13, (w - 2) * (p.stamina / 100), 3);
    }
  }

  function drawBall(state) {
    const b = state.ball;
    const speed = Math.hypot(b.vx, b.vy);
    // Motion trail on a hard shot.
    if (speed > 420) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - (b.vx / speed) * 26, b.y - (b.vy / speed) * 26);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Shadow stays on the grass; the ball rises above it.
    const squash = Math.max(0.35, 1 - b.z / 90);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 3, BALL_RADIUS * squash + 2, (BALL_RADIUS * squash + 2) * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(b.x - 2, by - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + 3.5, by + 2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(state) {
    for (const c of state.confetti) {
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function clockText(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 340;
    const x = (FIELD.width - w) / 2;
    const y = 6;
    const h = 48;
    ctx.fillStyle = 'rgba(8,12,20,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAM_YOU.kit;
    ctx.fillText('YOU', x + 52, y + 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${state.scoreYou} — ${state.scoreRivals}`, x + w / 2, y + 16);
    ctx.fillStyle = TEAM_RIVALS.kit;
    ctx.fillText('RIV', x + w - 52, y + 16);
    // Clock sits on its own line under the score.
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#c9d4e6';
    ctx.fillText(clockText(state.clock), x + w / 2, y + 37);
  }

  function overlay(title, lines, hint) {
    ctx.fillStyle = 'rgba(6,10,18,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(title, FIELD.width / 2, FIELD.height / 2 - 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, FIELD.height / 2 - 8 + i * 30);
    });
    ctx.fillStyle = '#9fb2cc';
    ctx.font = '16px sans-serif';
    ctx.fillText(hint, FIELD.width / 2, FIELD.height / 2 + 84);
  }

  function draw(state, screen, best, time) {
    fit();
    drawStands(state, time);
    drawPitch();
    drawGoals();
    for (const p of state.players) {
      drawPlayer(p, screen === SCREEN_PLAY && state.players[state.controlled] === p, time);
    }
    drawBall(state);
    drawConfetti(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawScoreboard(state);
    if (screen === SCREEN_TITLE) {
      overlay('GOLDEN BOOT DERBY', [
        '3-a-side arcade football  •  90 seconds  •  most goals wins',
        'Move WASD or arrows  •  SPACE shoot  •  X pass  •  SHIFT sprint',
      ], 'Press SPACE or click to kick off');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Take a breath. The crowd waits.'], 'Press P or SPACE to play on');
    } else if (screen === SCREEN_WIN || screen === SCREEN_OVER) {
      const win = state.won;
      const draw = state.scoreYou === state.scoreRivals;
      overlay(
        win ? 'YOU WIN!' : draw ? 'DRAW' : 'FULL TIME',
        [
          `YOU ${state.scoreYou} — ${state.scoreRivals} RIVALS`,
          `Most goals in a match: ${Math.max(best, state.scoreYou)}`,
        ],
        'Press SPACE to play again',
      );
    }
    if (state.phase === 'goal' && screen === SCREEN_PLAY) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText('GOAL!', FIELD.width / 2, FIELD.height / 2 - 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(state.goalScorer === TEAM_YOU ? 'YOU score!' : 'RIVALS score!', FIELD.width / 2, FIELD.height / 2 + 12);
    }
  }

  return { draw };
}
