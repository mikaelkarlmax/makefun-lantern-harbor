// Keeper AI: greedy lane evaluation on cloned state. The announced intent
// is read from the actual stored plan, and that plan is what gets executed.
import { CARDS, SUITS } from "./cards.js";
import { LANES, foeOf, lanePower, playCard } from "./state.js";

function evaluate(s, side) {
  const foe = foeOf(side);
  let score = (s[side].life - s[foe].life) * 3;
  score += (s.tally[side] - s.tally[foe]) * 2;
  score += (s[side].shield - s[foe].shield) * 0.8;
  score += s[side].hand.length * 0.35 + s[side].energy * 0.15;
  for (let lane = 0; lane < 3; lane++) {
    const diff = lanePower(s, side, lane) - lanePower(s, foe, lane);
    if (diff > 0) score += 2 + Math.min(diff, 9) * 1.15;
    else if (diff < 0) score += Math.max(diff, -9) * 0.75;
  }
  if (s.winner === side) score += 100;
  if (s.winner === foe) score -= 100;
  return score;
}

export function planMoves(s, side) {
  const sim = structuredClone(s);
  sim.phase = side === "you" ? "player" : "ai";
  sim.winner = null;
  const plan = [];
  for (let step = 0; step < 7; step++) {
    const base = evaluate(sim, side);
    let best = null;
    sim[side].hand.forEach((inst, handIndex) => {
      if (CARDS[inst.id].cost > sim[side].energy) return;
      for (let lane = 0; lane < 3; lane++) {
        const trial = structuredClone(sim);
        playCard(trial, side, handIndex, lane);
        const gain = evaluate(trial, side) - base;
        if (!best || gain > best.gain) best = { gain, handIndex, lane, uid: inst.uid, id: inst.id };
      }
    });
    if (!best || best.gain <= 0.25) break;
    playCard(sim, side, best.handIndex, best.lane);
    plan.push({ uid: best.uid, id: best.id, lane: best.lane });
    if (sim.winner) break;
  }
  return plan;
}

export function describeIntent(plan) {
  if (!plan.length) return "Keeper intends: hold its cards and watch the tide";
  const lanePowerPlanned = [0, 0, 0];
  const suitPower = {};
  for (const move of plan) {
    const card = CARDS[move.id];
    lanePowerPlanned[move.lane] += card.power;
    suitPower[card.suit] = (suitPower[card.suit] || 0) + card.power;
  }
  const lane = lanePowerPlanned.indexOf(Math.max(...lanePowerPlanned));
  const suit = Object.entries(suitPower).sort((a, b) => b[1] - a[1])[0][0];
  const weight = lanePowerPlanned[lane] >= 11 ? "heavy" : lanePowerPlanned[lane] >= 6 ? "steady" : "light";
  return `Keeper intends: ${LANES[lane].name} lane, ${weight} ${SUITS[suit].name} (${plan.length} card${plan.length > 1 ? "s" : ""})`;
}

// Compute and store the Keeper plan for this round; returns it.
export function prepareKeeper(s) {
  s.keeperPlan = planMoves(s, "keeper");
  s.intent = describeIntent(s.keeperPlan);
  return s.keeperPlan;
}

// Execute one planned move (by uid, so hand shifts are safe). Returns card or null.
export function executeMove(s, side, move) {
  const handIndex = s[side].hand.findIndex((inst) => inst.uid === move.uid);
  if (handIndex < 0) return null;
  return playCard(s, side, handIndex, move.lane);
}

export function runPlan(s, side, plan) {
  let played = 0;
  for (const move of plan) if (executeMove(s, side, move)) played++;
  return played;
}
