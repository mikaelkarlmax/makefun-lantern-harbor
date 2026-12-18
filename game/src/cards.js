// Lantern Harbor card pool: 36 unique designs, 4 suits, 8 effect kinds.
// Every effect listed here is resolved for real in state.js.
export const SUITS = {
  ember: { name: "Ember", glyph: "▲", color: "#ff6a4d", shape: "triangle" },
  tide: { name: "Tide", glyph: "≈", color: "#4db8ff", shape: "wave" },
  gale: { name: "Gale", glyph: "@", color: "#3fe0c5", shape: "spiral" },
  bloom: { name: "Bloom", glyph: "❧", color: "#7ee06a", shape: "leaf" },
};

export const EFFECT_TEXT = {
  draw: (v) => `Draw ${v}`,
  energy: (v) => `+${v} energy`,
  heal: (v) => `Heal ${v}`,
  damage: (v) => `Deal ${v} to foe`,
  shield: (v) => `Shield ${v}`,
  boost: (v) => `Allies here +${v}`,
  weaken: (v) => `Foes here -${v}`,
  combo: (v) => `Combo suit +${v}`,
};

// [name, suit, cost, power, effect, value]
const RAW = [
  ["Cinder Ferry", "ember", 1, 2, "damage", 1],
  ["Soot Lantern", "ember", 1, 3, "combo", 2],
  ["Brazier Crew", "ember", 2, 4, "boost", 1],
  ["Flare Signal", "ember", 2, 3, "damage", 2],
  ["Kiln Barge", "ember", 3, 5, "shield", 3],
  ["Ember Customs", "ember", 3, 6, "combo", 2],
  ["Forge Anchor", "ember", 4, 7, "weaken", 2],
  ["Ashfall Captain", "ember", 5, 8, "damage", 3],
  ["Harbor Furnace", "ember", 6, 9, "boost", 2],
  ["Tide Ledger", "tide", 1, 1, "draw", 1],
  ["Foam Runner", "tide", 1, 3, "energy", 1],
  ["Moonlit Net", "tide", 2, 4, "weaken", 1],
  ["Salt Scribe", "tide", 2, 3, "draw", 1],
  ["Undertow Bell", "tide", 3, 5, "weaken", 2],
  ["Canal Oracle", "tide", 3, 5, "combo", 2],
  ["Breakwater", "tide", 4, 7, "shield", 4],
  ["Deep Current", "tide", 5, 8, "draw", 2],
  ["Leviathan Wake", "tide", 6, 9, "weaken", 3],
  ["Paper Kite", "gale", 1, 3, "energy", 1],
  ["Gull Postman", "gale", 1, 2, "draw", 1],
  ["Sail Mender", "gale", 2, 4, "heal", 2],
  ["Crosswind Choir", "gale", 2, 4, "combo", 2],
  ["Storm Rigging", "gale", 3, 6, "boost", 1],
  ["Cyclone Broker", "gale", 4, 6, "energy", 2],
  ["Sky Lantern Fleet", "gale", 4, 7, "combo", 3],
  ["Tempest Herald", "gale", 5, 8, "damage", 2],
  ["Harbor Typhoon", "gale", 6, 9, "boost", 2],
  ["Mossy Dockhand", "bloom", 1, 3, "heal", 1],
  ["Ivy Mooring", "bloom", 1, 2, "shield", 2],
  ["Night Market Herb", "bloom", 2, 4, "heal", 3],
  ["Petal Smuggler", "bloom", 2, 4, "combo", 2],
  ["Garden Crane", "bloom", 3, 5, "boost", 1],
  ["Bloom Tidepool", "bloom", 3, 6, "heal", 2],
  ["Vine Bulwark", "bloom", 4, 7, "shield", 5],
  ["Orchid Admiral", "bloom", 5, 8, "combo", 3],
  ["Ancient Mangrove", "bloom", 6, 9, "heal", 4],
];

export const CARDS = RAW.map(([name, suit, cost, power, effect, value], i) => ({
  id: i,
  name,
  suit,
  cost,
  power,
  effect,
  value,
  text: EFFECT_TEXT[effect](value),
}));

export const CARD_COUNT = CARDS.length; // 36
export const EFFECT_KINDS = [...new Set(CARDS.map((c) => c.effect))]; // 8
