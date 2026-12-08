// The pitch, the teams and the numbers that tune the match. One place
// for every constant the world, the renderer and the autopilot share.
export const FIELD = { width: 960, height: 600 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 90;
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 26;
export const BALL_RADIUS = 8;
export const PLAYER_RADIUS = 13;

/** Speeds in pitch units per second. */
export const SPEED = { walk: 165, sprint: 235, gk: 200, ballFriction: 0.55, ballMax: 900 };
export const STAMINA = { max: 100, sprintDrain: 26, regen: 15, minToSprint: 6 };
export const SHOOT = { range: 320, powerNear: 820, powerFar: 580, loft: 46 };
export const PASS = { speed: 520, lead: 0.45 };
export const TACKLE = { reach: 15, stealAfter: 0.65 };
export const CLEAR = { speed: 660, loft: 30 };
export const GOAL_BANNER_SECONDS = 1.6;

export const TEAM_YOU = {
  name: 'YOU',
  short: 'YOU',
  kit: '#f5a623',
  trim: '#7a4a00',
  number: '#1a1206',
  attackX: FIELD.width,
};
export const TEAM_RIVALS = {
  name: 'RIVALS',
  short: 'RIV',
  kit: '#17a2b8',
  trim: '#053b45',
  number: '#eafcff',
  attackX: 0,
};

export const BEST_KEY = 'golden-boot-derby-best';
