// Lantern Harbor engine: pure logic, importable from Node for simulation.
import { CARDS } from "./cards.js";

export const LANES = [
  { id: "pier", name: "Pier", icon: "⚓" },
  { id: "market", name: "Market", icon: "🏮" },
  { id: "lighthouse", name: "Lighthouse", icon: "✦" },
];
export const MODES = {
  duel: { name: "Duel vs Keeper", life: 20, rounds: 8 },
  quick: { name: "Quick Duel", life: 12, rounds: 5 },
};
export const SIDES = ["you", "keeper"];
export const foeOf = (side) => (side === "you" ? "keeper" : "you");
export const cardOf = (inst) => CARDS[inst.id];
export const instPower = (inst) => Math.max(0, cardOf(inst).power + (inst.bonus || 0));

function rngStep(s) {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffledDeck(s) {
  const deck = CARDS.map((c) => c.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rngStep(s) * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function makePlayer(life) {
  return {
    life, maxLife: life, shield: 0, energy: 0, maxEnergy: 0,
    hand: [], deck: [], discard: [], lanes: [[], [], []],
  };
}

export function createGame({ seed = 7, mode = "duel" } = {}) {
  const cfg = MODES[mode] || MODES.duel;
  const s = {
    seed, mode, round: 1, maxRounds: cfg.rounds, phase: "player",
    rng: (seed * 2654435761) >>> 0 || 1, uid: 1,
    you: makePlayer(cfg.life), keeper: makePlayer(cfg.life),
    tally: { you: 0, keeper: 0 },
    stats: {
      you: { damage: 0, cards: 0, lanesWon: 0 },
      keeper: { damage: 0, cards: 0, lanesWon: 0 },
    },
    log: [], winner: null, winReason: "", intent: "", lastClash: [],
  };
  for (const side of SIDES) {
    s[side].deck = shuffledDeck(s);
    drawCards(s, side, 5);
  }
  startRound(s, true);
  log(s, `Round 1 — light the harbor. Keeper's hand is open; read the intent.`);
  return s;
}

export function log(s, text) {
  s.log.push(text);
  if (s.log.length > 40) s.log.splice(0, s.log.length - 40);
}

export function drawCards(s, side, n) {
  const p = s[side];
  let drawn = 0;
  while (drawn < n && p.hand.length < 7) {
    if (!p.deck.length) {
      if (!p.discard.length) break;
      p.deck = p.discard.splice(0).reverse();
      log(s, `${side === "you" ? "You" : "Keeper"} reshuffles the discard.`);
    }
    p.hand.push({ uid: s.uid++, id: p.deck.pop(), bonus: 0 });
    drawn++;
  }
  return drawn;
}

export function startRound(s, first = false) {
  for (const side of SIDES) {
    const p = s[side];
    p.maxEnergy = Math.min(8, s.round + 3);
    p.energy = p.maxEnergy;
    p.shield = 0;
    if (!first) drawCards(s, side, Math.max(0, 5 - p.hand.length));
  }
  s.phase = "player";
  s.lastClash = [];
}

export const lanePower = (s, side, lane) =>
  s[side].lanes[lane].reduce((sum, inst) => sum + instPower(inst), 0);

export function laneLeader(s, lane) {
  const a = lanePower(s, "you", lane);
  const b = lanePower(s, "keeper", lane);
  return a === b ? null : a > b ? "you" : "keeper";
}

export function canPlay(s, side, handIndex) {
  const inst = s[side].hand[handIndex];
  if (!inst || s.winner) return false;
  if (side === "you" && s.phase !== "player") return false;
  if (side === "keeper" && s.phase !== "ai") return false;
  return cardOf(inst).cost <= s[side].energy;
}

function dealDamage(s, from, amount, why) {
  const foe = s[foeOf(from)];
  const absorbed = Math.min(foe.shield, amount);
  foe.shield -= absorbed;
  const through = amount - absorbed;
  foe.life -= through;
  s.stats[from].damage += amount;
  log(s, `${why}: ${amount} damage${absorbed ? ` (${absorbed} shielded)` : ""}.`);
  checkLifeEnd(s);
  return { absorbed, through };
}

function applyEffect(s, side, inst, lane) {
  const card = cardOf(inst);
  const p = s[side];
  const allies = p.lanes[lane];
  const foes = s[foeOf(side)].lanes[lane];
  switch (card.effect) {
    case "draw": drawCards(s, side, card.value); break;
    case "energy": p.energy = Math.min(10, p.energy + card.value); break;
    case "heal": p.life = Math.min(p.maxLife, p.life + card.value); break;
    case "damage": dealDamage(s, side, card.value, card.name); break;
    case "shield": p.shield += card.value; break;
    case "boost": for (const a of allies) a.bonus += card.value; break;
    case "weaken": for (const f of foes) f.bonus -= card.value; break;
    case "combo": {
      const mate = allies.some((a) => a !== inst && cardOf(a).suit === card.suit);
      if (mate) inst.bonus += card.value;
      break;
    }
  }
}

export function playCard(s, side, handIndex, lane) {
  if (!canPlay(s, side, handIndex) || lane < 0 || lane > 2) return null;
  const p = s[side];
  const [inst] = p.hand.splice(handIndex, 1);
  const card = cardOf(inst);
  p.energy -= card.cost;
  p.lanes[lane].push(inst);
  s.stats[side].cards++;
  applyEffect(s, side, inst, lane);
  log(s, `${side === "you" ? "You play" : "Keeper plays"} ${card.name} → ${LANES[lane].name} (${instPower(inst)} power).`);
  return inst;
}

export function endPlayerTurn(s) {
  if (s.phase !== "player" || s.winner) return false;
  s.phase = "ai";
  log(s, "You ring the harbor bell. Keeper answers…");
  return true;
}

function checkLifeEnd(s) {
  if (s.winner) return true;
  if (s.keeper.life <= 0 && s.you.life > 0) finish(s, "you", "The Keeper's lanterns go dark.");
  else if (s.you.life <= 0 && s.keeper.life > 0) finish(s, "keeper", "Your harbor light fades.");
  else if (s.you.life <= 0 && s.keeper.life <= 0)
    finish(s, s.tally.you >= s.tally.keeper ? "you" : "keeper", "Both harbors fall; lanterns decide.");
  return !!s.winner;
}

function finish(s, winner, reason) {
  s.winner = winner;
  s.winReason = reason;
  s.phase = "over";
  log(s, reason);
}

export function resolveClash(s) {
  if (s.winner) return s.lastClash;
  s.phase = "clash";
  const results = [];
  for (let lane = 0; lane < 3; lane++) {
    const a = lanePower(s, "you", lane);
    const b = lanePower(s, "keeper", lane);
    let winner = null, damage = 0;
    if (a !== b) {
      winner = a > b ? "you" : "keeper";
      damage = Math.abs(a - b);
      s.tally[winner]++;
      s.stats[winner].lanesWon++;
      dealDamage(s, winner, damage, `${LANES[lane].name} clash ${a}–${b}`);
    } else {
      log(s, `${LANES[lane].name} clash ${a}–${b}: dead calm, no damage.`);
    }
    results.push({ lane, you: a, keeper: b, winner, damage });
    for (const side of SIDES) {
      for (const inst of s[side].lanes[lane]) s[side].discard.push(inst.id);
      s[side].lanes[lane] = [];
    }
    if (s.winner) break;
  }
  s.lastClash = results;
  if (s.winner) return results;
  if (s.round >= s.maxRounds) {
    if (s.you.life !== s.keeper.life)
      finish(s, s.you.life > s.keeper.life ? "you" : "keeper",
        `After ${s.maxRounds} rounds, life decides ${s.you.life}–${s.keeper.life}.`);
    else if (s.tally.you !== s.tally.keeper)
      finish(s, s.tally.you > s.tally.keeper ? "you" : "keeper",
        `Life tied; lantern tally decides ${s.tally.you}–${s.tally.keeper}.`);
    else finish(s, "draw", "Life and lanterns both tied. The harbor shares its light.");
    return results;
  }
  s.round++;
  startRound(s);
  log(s, `Round ${s.round} — energy ${s.you.maxEnergy}. Read the Keeper's intent.`);
  return results;
}
