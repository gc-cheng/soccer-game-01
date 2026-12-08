// The match itself: players, ball, goals, stamina, tackles and the clock.
// One fixed step at a time; the renderer only paints what is here.
import {
  BALL_RADIUS, CLEAR, FIELD, GOAL_BANNER_SECONDS, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS,
  PASS, PLAYER_RADIUS, SHOOT, SPEED, STAMINA, TACKLE, TEAM_RIVALS, TEAM_YOU,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_KICK = 1;
export const EVENT_SHOT = 2;
export const EVENT_GOAL = 4;
export const EVENT_SAVE = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;
export const EVENT_WHISTLE = 64;

const CENTER_Y = FIELD.height / 2;

function makePlayer(team, role, number, x, y) {
  return {
    team, role, number, x, y, vx: 0, vy: 0,
    faceX: team === TEAM_YOU ? 1 : -1, faceY: 0,
    stamina: STAMINA.max, sprinting: false, stealTimer: 0, holdTimer: 0,
  };
}

function formation(team) {
  const dir = team === TEAM_YOU ? 1 : -1;
  const gx = team === TEAM_YOU ? 48 : FIELD.width - 48;
  return [
    makePlayer(team, 'gk', 1, gx, CENTER_Y),
    makePlayer(team, 'out', 9, FIELD.width / 2 - dir * 170, CENTER_Y - 110),
    makePlayer(team, 'out', 7, FIELD.width / 2 - dir * 60, CENTER_Y + 120),
  ];
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: FIELD.width / 2, y: CENTER_Y, z: 0, vz: 0, vx: 0, vy: 0, carrier: null, lastTouch: null, grace: 0 },
    scoreYou: 0,
    scoreRivals: 0,
    clock: MATCH_SECONDS,
    phase: 'play',
    goalTimer: 0,
    goalScorer: null,
    won: false,
    over: false,
    crowd: 0.25,
    confetti: [],
    controlled: 1,
    shotsYou: 0,
    random,
  };

  function resetPositions(kickoffTeam = TEAM_YOU) {
    state.players = [...formation(TEAM_YOU), ...formation(TEAM_RIVALS)];
    const ball = state.ball;
    ball.z = 0;
    ball.vz = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.grace = 0;
    // The conceding team kicks off with the ball at its number 9's feet.
    const kicker = state.players.find((p) => p.team === kickoffTeam && p.number === 9);
    kicker.x = FIELD.width / 2;
    kicker.y = CENTER_Y;
    kicker.faceX = kickoffTeam === TEAM_YOU ? 1 : -1;
    kicker.faceY = 0;
    ball.carrier = kicker;
    ball.lastTouch = kicker;
    ball.x = kicker.x + kicker.faceX * (PLAYER_RADIUS + BALL_RADIUS - 2);
    ball.y = kicker.y;
    state.controlled = 1;
  }

  resetPositions(TEAM_YOU);

  function nearestOutfielder(team) {
    let best = null;
    let bestDist = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p.role !== 'out') continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function teamHasBall(team) {
    return state.ball.carrier !== null && state.ball.carrier.team === team;
  }

  function movePlayer(p, tx, ty, sprint, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      p.vx = 0;
      p.vy = 0;
      return;
    }
    const wantSprint = sprint && p.stamina > STAMINA.minToSprint;
    const speed = wantSprint ? SPEED.sprint : SPEED.walk;
    p.sprinting = wantSprint;
    p.vx = (dx / dist) * speed;
    p.vy = (dy / dist) * speed;
    p.faceX = dx / dist;
    p.faceY = dy / dist;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(PLAYER_RADIUS, Math.min(FIELD.width - PLAYER_RADIUS, p.x));
    p.y = Math.max(PLAYER_RADIUS, Math.min(FIELD.height - PLAYER_RADIUS, p.y));
    if (wantSprint) p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
    else p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
  }

  function goalCenterX(team) {
    return team === TEAM_YOU ? FIELD.width : 0;
  }

  function shoot(p) {
    const ball = state.ball;
    const gx = goalCenterX(p.team);
    const aimY = CENTER_Y + (p.team === TEAM_YOU ? -1 : 1) * (GOAL_MOUTH / 2 - 14) * (state.random.next() < 0.5 ? 1 : -1);
    const dx = gx - ball.x;
    const dy = aimY - ball.y;
    const dist = Math.hypot(dx, dy);
    const power = dist < 180 ? SHOOT.powerNear : SHOOT.powerFar;
    const spread = (state.random.next() - 0.5) * 0.09;
    const angle = Math.atan2(dy, dx) + spread;
    ball.vx = Math.cos(angle) * power;
    ball.vy = Math.sin(angle) * power;
    ball.vz = SHOOT.loft * (0.7 + state.random.next() * 0.6);
    ball.carrier = null;
    ball.lastTouch = p;
    if (p.team === TEAM_YOU) state.shotsYou += 1;
    return EVENT_SHOT;
  }

  function passBall(p) {
    const ball = state.ball;
    const mates = state.players.filter((q) => q.team === p.team && q !== p);
    let best = mates[0];
    let bestScore = -Infinity;
    for (const m of mates) {
      const forward = p.team === TEAM_YOU ? m.x - p.x : p.x - m.x;
      const openness = 90 - nearestRivalDistance(m);
      const score = forward * 1.2 + openness;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    const tx = best.x + best.vx * PASS.lead;
    const ty = best.y + best.vy * PASS.lead;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const dist = Math.hypot(dx, dy);
    ball.vx = (dx / Math.max(1, dist)) * PASS.speed;
    ball.vy = (dy / Math.max(1, dist)) * PASS.speed;
    ball.vz = 8;
    ball.carrier = null;
    ball.lastTouch = p;
    return EVENT_KICK;
  }

  /** A keeper's clearance: high and long, over the press, to the farthest-forward mate. */
  function clearBall(p) {
    const ball = state.ball;
    const mates = state.players.filter((q) => q.team === p.team && q !== p);
    let best = mates[0];
    for (const m of mates) {
      const forward = p.team === TEAM_YOU ? m.x : -m.x;
      const bestForward = p.team === TEAM_YOU ? best.x : -best.x;
      if (forward > bestForward) best = m;
    }
    const dx = best.x - ball.x;
    const dy = best.y - ball.y;
    const dist = Math.hypot(dx, dy);
    ball.vx = (dx / Math.max(1, dist)) * CLEAR.speed;
    ball.vy = (dy / Math.max(1, dist)) * CLEAR.speed;
    ball.vz = CLEAR.loft;
    ball.z = CLEAR.loft;
    ball.carrier = null;
    ball.lastTouch = p;
    return EVENT_KICK;
  }

  function nearestRivalDistance(p) {
    let best = Infinity;
    for (const q of state.players) {
      if (q.team === p.team) continue;
      best = Math.min(best, Math.hypot(q.x - p.x, q.y - p.y));
    }
    return best;
  }

  function gkTarget(gk) {
    const ball = state.ball;
    const lineX = gk.team === TEAM_YOU ? 34 : FIELD.width - 34;
    const closing = (gk.team === TEAM_YOU && ball.vx < -260) || (gk.team === TEAM_RIVALS && ball.vx > 260);
    const danger = Math.abs(ball.x - lineX) < 220 && closing;
    const y = CENTER_Y + Math.max(-GOAL_MOUTH / 2 + 8, Math.min(GOAL_MOUTH / 2 - 8, (ball.y - CENTER_Y) * 0.45));
    return { x: lineX + (danger ? (gk.team === TEAM_YOU ? 14 : -14) : 0), y, dive: danger };
  }

  function aiMove(p, dt) {
    const ball = state.ball;
    const myGoalX = goalCenterX(p.team);
    if (p.role === 'gk') {
      const t = gkTarget(p);
      movePlayer(p, t.x, t.y, t.dive, dt);
      return;
    }
    if (ball.carrier === p) {
      // Dribble at the goal; shoot in range, pass when pressed.
      const dx = myGoalX - p.x;
      const dy = CENTER_Y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < SHOOT.range * 0.85) {
        return shoot(p);
      }
      if (nearestRivalDistance(p) < 30) {
        return passBall(p);
      }
      movePlayer(p, p.x + dx * 0.5, p.y + dy * 0.5, dist > 240, dt);
      return EVENT_NONE;
    }
    if (teamHasBall(p.team)) {
      // Support: one ahead, one wide, both goal-side of the ball.
      const dir = p.team === TEAM_YOU ? 1 : -1;
      const ahead = p.number === 9;
      movePlayer(p, ball.x + dir * (ahead ? 130 : -70), ball.y + (ahead ? -130 : 130), false, dt);
      return EVENT_NONE;
    }
    if (ball.carrier !== null) {
      // Press: nearest outfielder cuts off the carrier's run at the goal,
      // the other drops goal-side between the ball and our own goal.
      const chaser = nearestOutfielder(p.team);
      if (chaser === p) {
        const c = ball.carrier;
        movePlayer(p, c.x + c.vx * 0.3, c.y + c.vy * 0.3, true, dt);
      } else {
        const ownGoalX = p.team === TEAM_YOU ? 0 : FIELD.width;
        movePlayer(p, ball.x + (ownGoalX - ball.x) * 0.4, CENTER_Y + (ball.y - CENTER_Y) * 0.6, false, dt);
      }
      return EVENT_NONE;
    }
    // Loose ball: nearest of the team goes for it.
    const chaser = nearestOutfielder(p.team);
    if (chaser === p) movePlayer(p, ball.x, ball.y, true, dt);
    else movePlayer(p, FIELD.width / 2, CENTER_Y + (p.number === 9 ? -150 : 150), false, dt);
    return EVENT_NONE;
  }

  function burstConfetti() {
    const colors = ['#f5a623', '#17a2b8', '#ffffff', '#ff5d5d', '#7CFC00'];
    for (let i = 0; i < 90; i += 1) {
      state.confetti.push({
        x: FIELD.width / 2 + (state.random.next() - 0.5) * 420,
        y: 60 + state.random.next() * 120,
        vx: (state.random.next() - 0.5) * 120,
        vy: 40 + state.random.next() * 120,
        color: colors[i % colors.length],
        size: 3 + state.random.next() * 4,
        life: 1.6 + state.random.next(),
      });
    }
  }

  function scoreGoal(team) {
    if (team === TEAM_YOU) state.scoreYou += 1;
    else state.scoreRivals += 1;
    state.phase = 'goal';
    state.goalTimer = GOAL_BANNER_SECONDS;
    state.goalScorer = team;
    state.crowd = 1;
    burstConfetti();
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.carrier !== null) {
      const c = ball.carrier;
      ball.x = c.x + c.faceX * (PLAYER_RADIUS + BALL_RADIUS - 2);
      ball.y = c.y + c.faceY * (PLAYER_RADIUS + BALL_RADIUS - 2);
      ball.z = 0;
      ball.vz = 0;
      return EVENT_NONE;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= 900 * dt;
      ball.z += ball.vz * dt;
      if (ball.z < 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    const drag = Math.exp(-SPEED.ballFriction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) > SPEED.ballMax) {
      const s = SPEED.ballMax / Math.hypot(ball.vx, ball.vy);
      ball.vx *= s;
      ball.vy *= s;
    }
    // Top and bottom boards bounce.
    if (ball.y < BALL_RADIUS) {
      ball.y = BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * 0.7;
    }
    if (ball.y > FIELD.height - BALL_RADIUS) {
      ball.y = FIELD.height - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.7;
    }
    // End lines: a goal the moment the ball's centre crosses the line inside
    // the mouth, a bounce off the boards outside it.
    // The left goal is yours to defend: a ball crossing it scores for the rivals.
    const inMouth = Math.abs(ball.y - CENTER_Y) < GOAL_MOUTH / 2;
    if (ball.x < 2) {
      if (inMouth && ball.z < 60) {
        scoreGoal(TEAM_RIVALS);
        return EVENT_GOAL;
      }
      ball.x = 2;
      ball.vx = Math.abs(ball.vx) * 0.6;
    }
    if (ball.x > FIELD.width - 2) {
      if (inMouth && ball.z < 60) {
        scoreGoal(TEAM_YOU);
        return EVENT_GOAL;
      }
      ball.x = FIELD.width - 2;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
    // Pickups: a player on a slow, low ball takes it (not just after a tackle pops it loose).
    if (ball.grace > 0) ball.grace -= dt;
    if (ball.grace <= 0 && ball.z < 14 && Math.hypot(ball.vx, ball.vy) < 340) {
      for (const p of state.players) {
        if (Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER_RADIUS + BALL_RADIUS + 2) {
          ball.carrier = p;
          ball.lastTouch = p;
          ball.vx = 0;
          ball.vy = 0;
          ball.vz = 0;
          return EVENT_NONE;
        }
      }
    }
    // A keeper smothers a fast ball on his line: a save, then a clearance.
    // Slow balls are picked up by the rule above, not smothered, and only a
    // ball travelling at the goal counts — never the keeper's own clearance.
    for (const p of state.players) {
      if (p.role !== 'gk') continue;
      const atGoal = p.team === TEAM_YOU ? ball.vx < -200 : ball.vx > 200;
      if (ball.carrier === null && ball.grace <= 0 && atGoal && Math.hypot(ball.vx, ball.vy) > 320 && Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER_RADIUS + BALL_RADIUS + 6 && ball.z < 30) {
        ball.carrier = p;
        ball.lastTouch = p;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        p.holdTimer = 0.5;
        return EVENT_SAVE;
      }
    }
    return EVENT_NONE;
  }

  function stepTackles(dt) {
    const ball = state.ball;
    if (ball.carrier === null) return;
    const carrier = ball.carrier;
    for (const p of state.players) {
      if (p.team === carrier.team) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < TACKLE.reach) {
        p.stealTimer += dt;
        if (p.stealTimer >= TACKLE.stealAfter) {
          p.stealTimer = 0;
          const angle = state.random.next() * Math.PI * 2;
          ball.vx = Math.cos(angle) * 260;
          ball.vy = Math.sin(angle) * 260;
          ball.vz = 10;
          ball.carrier = null;
          ball.lastTouch = p;
          ball.grace = 0.45;
          return;
        }
      } else {
        p.stealTimer = 0;
      }
    }
  }

  function step(dt, controls, attract) {
    let events = EVENT_NONE;
    state.crowd = Math.max(0.22, state.crowd - 0.22 * dt);
    for (const c of state.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 60 * dt;
      c.life -= dt;
    }
    state.confetti = state.confetti.filter((c) => c.life > 0);

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      for (const p of state.players) {
        p.vx = 0;
        p.vy = 0;
      }
      if (state.goalTimer <= 0) {
        state.phase = 'play';
        resetPositions(state.goalScorer === TEAM_YOU ? TEAM_RIVALS : TEAM_YOU);
        events |= EVENT_WHISTLE;
      }
      return events;
    }
    if (state.phase === 'over') return events;

    if (attract) {
      // Title-screen drift: everyone holds formation, the ball sits at centre.
      for (const p of state.players) {
        const home = formation(p.team).find((q) => q.role === p.role && q.number === p.number);
        movePlayer(p, home.x, home.y, false, dt);
      }
      return events;
    }

    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'over';
      state.over = true;
      state.won = state.scoreYou > state.scoreRivals;
      return events | EVENT_OVER | (state.won ? EVENT_WIN : EVENT_NONE) | EVENT_WHISTLE;
    }

    // Who you steer: the ball carrier when it is one of your outfielders,
    // else the amber outfielder nearest the ball.
    const carrier = state.ball.carrier;
    const ctrl = carrier !== null && carrier.team === TEAM_YOU && carrier.role === 'out'
      ? carrier
      : nearestOutfielder(TEAM_YOU);
    state.controlled = state.players.indexOf(ctrl);
    const me = state.players[state.controlled];

    // Keeper with the ball clears it upfield after a beat.
    for (const p of state.players) {
      if (p.role === 'gk' && state.ball.carrier === p) {
        p.holdTimer -= dt;
        if (p.holdTimer <= 0) events |= clearBall(p);
      }
    }

    // The controlled player: move, sprint, shoot, pass.
    const mx = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    const my = (controls.down ? 1 : 0) - (controls.up ? 1 : 0);
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      const tx = me.x + (mx / len) * 60;
      const ty = me.y + (my / len) * 60;
      movePlayer(me, tx, ty, controls.sprint, dt);
    } else {
      me.vx = 0;
      me.vy = 0;
      me.sprinting = false;
      me.stamina = Math.min(STAMINA.max, me.stamina + STAMINA.regen * dt);
    }
    if (controls.shoot && state.ball.carrier === me) events |= shoot(me);
    else if (controls.pass && state.ball.carrier === me) events |= passBall(me);

    for (let i = 0; i < state.players.length; i += 1) {
      if (i === state.controlled) continue;
      events |= aiMove(state.players[i], dt);
    }

    events |= stepBall(dt);
    stepTackles(dt);
    return events;
  }

  return { state, step, resetPositions };
}
