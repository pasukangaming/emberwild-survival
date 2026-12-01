// Emberwild — tuning constants for the survival game.
// One place for every number the game balances on, so a tweak never
// means hunting through the update loop.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The island the player survives on, in world pixels.
export const WORLD_W = 2600;
export const WORLD_H = 1800;

// A full day lasts this long in real seconds; the clock starts at 08:00.
export const DAY_SECONDS = 150;
export const START_HOUR = 8;
export const DAWN_HOUR = 6;
export const DUSK_HOUR = 18;

// How fast the survivor walks, and how far the axe reaches.
export const PLAYER_SPEED = 185;
export const PLAYER_RADIUS = 16;
export const AXE_RANGE = 78;
export const AXE_DAMAGE = 12;
export const SWING_SECONDS = 0.28;

// Hunger drains from full to empty in about four minutes of play.
export const HUNGER_DRAIN_PER_SECOND = 0.42;
export const HUNGER_STARVE_DAMAGE = 2.2;
export const HEALTH_REGEN_PER_SECOND = 1.6;

// What each resource node gives, and how many hits it takes.
export const TREE_HITS = 3;
export const ROCK_HITS = 3;
export const BUSH_BERRIES = 3;
export const WOOD_PER_HIT = 1;
export const STONE_PER_HIT = 1;

// Eating: a berry is a snack, cooked-at-the-fire meat is a meal.
export const BERRY_FOOD = 26;
export const MEAT_FOOD = 38;

// Building costs, paid from the inventory.
export const COSTS = {
  fire: { wood: 5, stone: 3 },
  shelter: { wood: 8, fiber: 4 },
  spikes: { wood: 4, stone: 2 },
};

// The campfire's warm light: wolves will not step inside it.
export const FIRE_LIGHT_RADIUS = 170;
export const FIRE_WOLF_KEEPOUT = 150;

// Wolves: how many hunt each night, how fast, how hard they bite.
export const WOLF_HP = 30;
export const WOLF_SPEED = 128;
export const WOLF_BITE_DAMAGE = 12;
export const WOLF_BITE_COOLDOWN = 1.4;
export const WOLVES_PER_NIGHT = (day) => Math.min(2 + day, 5);

// Survive until the dawn of this day to win.
export const WIN_DAY = 4;

// Berry bushes grow their berries back after this many seconds.
export const BUSH_REGROW_SECONDS = 45;
