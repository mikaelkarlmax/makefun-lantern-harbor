// Lantern Harbor boot, mode flow, AI/clash sequencing, shot states.
import { createGame, endPlayerTurn, lanePower, playCard, resolveClash } from "./state.js";
import { describeIntent, executeMove, prepareKeeper } from "./ai.js";
import { renderGame, renderTitle } from "./render.js";
import { bindInput, LANE_KEYS } from "./input.js";
import { isMuted, sounds, toggleMute } from "./audio.js";

const root = document.getElementById("app");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");
let seed = Number(params.get("seed")) || 7;

const ctx = {
  screen: "title", state: null, selected: -1, selectedLane: 1,
  help: false, muted: false, floaters: [], clashLane: -1,
};
let busy = false;
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

function render() {
  ctx.muted = isMuted();
  if (ctx.screen === "title") renderTitle(root, ctx);
  else renderGame(root, ctx);
}

function startGame(mode, gameSeed = seed) {
  clearTimers();
  busy = false;
  ctx.state = createGame({ seed: gameSeed, mode });
  prepareKeeper(ctx.state);
  ctx.screen = "game";
  ctx.selected = -1;
  ctx.selectedLane = 1;
  ctx.help = false;
  ctx.floaters = [];
  ctx.clashLane = -1;
  render();
}

function tryPlay(lane) {
  const s = ctx.state;
  if (!s || busy || ctx.selected < 0) return false;
  const inst = playCard(s, "you", ctx.selected, lane);
  if (!inst) return false;
  sounds.play();
  ctx.selected = -1;
  ctx.selectedLane = lane;
  if (s.winner) sounds.win();
  render();
  return true;
}

function runKeeperThenClash() {
  const s = ctx.state;
  busy = true;
  const plan = [...(s.keeperPlan || [])];
  const step = (i) => {
    if (s.winner) { busy = false; sounds.loss(); render(); return; }
    if (i < plan.length) {
      if (executeMove(s, "keeper", plan[i])) sounds.keeper();
      render();
      later(() => step(i + 1), 680);
      return;
    }
    clashSequence();
  };
  later(() => step(0), 550);
}

function clashSequence() {
  const s = ctx.state;
  s.phase = "clash";
  const preview = [0, 1, 2].map((lane) => ({
    lane, you: lanePower(s, "you", lane), keeper: lanePower(s, "keeper", lane),
  }));
  const showLane = (i) => {
    if (i < 3) {
      const p = preview[i];
      ctx.clashLane = p.lane;
      const diff = Math.abs(p.you - p.keeper);
      ctx.floaters = diff
        ? [{ text: `-${diff}`, x: 240 + p.lane * 300, y: p.you > p.keeper ? 210 : 470, cls: p.you > p.keeper ? "good" : "" }]
        : [{ text: "tied", x: 240 + p.lane * 300, y: 340, cls: "good" }];
      if (diff) sounds.clash();
      render();
      later(() => showLane(i + 1), 620);
      return;
    }
    ctx.clashLane = -1;
    ctx.floaters = [];
    resolveClash(s);
    busy = false;
    ctx.selected = -1;
    if (!s.winner) prepareKeeper(s);
    else if (s.winner === "you") sounds.win();
    else sounds.loss();
    render();
  };
  showLane(0);
}

function endTurn() {
  const s = ctx.state;
  if (!s || busy || s.winner) return;
  ctx.selected = -1;
  if (endPlayerTurn(s)) {
    sounds.bell();
    render();
    runKeeperThenClash();
  }
}

function onAction(action, data) {
  if (action === "mode") { sounds.bell(); startGame(data.mode); }
  else if (action === "again") startGame(ctx.state.mode, ++seed);
  else if (action === "title") { clearTimers(); busy = false; ctx.screen = "title"; ctx.help = false; render(); }
  else if (action === "restart" && ctx.state) startGame(ctx.state.mode, seed);
  else if (action === "help") { ctx.help = !ctx.help; render(); }
  else if (action === "mute") { toggleMute(); render(); }
  else if (action === "end") endTurn();
  else if (action === "card" && !busy && ctx.state?.phase === "player") {
    ctx.selected = ctx.selected === Number(data.index) ? -1 : Number(data.index);
    sounds.select();
    render();
  } else if (action === "lane") {
    const lane = Number(data.lane);
    ctx.selectedLane = lane;
    if (!tryPlay(lane)) render();
  }
}

function onKey(key) {
  if (key === "m") { toggleMute(); render(); return true; }
  if (key === "h") { ctx.help = !ctx.help; render(); return true; }
  if (ctx.screen === "title") {
    if (key === "enter" || key === " ") { startGame("duel"); return true; }
    return false;
  }
  const s = ctx.state;
  if (!s) return false;
  if (key === "r") { startGame(s.mode, seed); return true; }
  if (s.winner) {
    if (key === "enter" || key === " ") { startGame(s.mode, ++seed); return true; }
    return false;
  }
  if (busy || s.phase !== "player") return key === " ";
  if (/^[1-5]$/.test(key)) {
    const i = Number(key) - 1;
    if (i < s.you.hand.length) { ctx.selected = i; sounds.select(); render(); }
    return true;
  }
  if (key in LANE_KEYS) { ctx.selectedLane = LANE_KEYS[key]; render(); return true; }
  if (key === "arrowleft") { ctx.selectedLane = (ctx.selectedLane + 2) % 3; render(); return true; }
  if (key === "arrowright") { ctx.selectedLane = (ctx.selectedLane + 1) % 3; render(); return true; }
  if (key === "enter") { tryPlay(ctx.selectedLane); return true; }
  if (key === " ") { endTurn(); return true; }
  return false;
}

// Deterministic rich mid-round table for screenshots / playtests.
function shotTable() {
  const s = createGame({ seed, mode: "duel" });
  let uid = 500;
  const inst = (id, bonus = 0) => ({ uid: uid++, id, bonus });
  s.round = 4;
  s.you.life = 14; s.keeper.life = 16;
  s.you.shield = 3; s.keeper.shield = 2;
  s.you.energy = 5; s.you.maxEnergy = 7;
  s.keeper.energy = 2; s.keeper.maxEnergy = 7;
  s.tally = { you: 3, keeper: 2 };
  s.stats.you = { damage: 11, cards: 9, lanesWon: 4 };
  s.stats.keeper = { damage: 9, cards: 8, lanesWon: 3 };
  s.you.hand = [7, 14, 20, 28, 33].map((id) => inst(id));
  s.keeper.hand = [8, 17, 26, 35, 4].map((id) => inst(id));
  s.you.lanes = [[inst(2), inst(11)], [inst(21, 2)], [inst(30), inst(5)]];
  s.keeper.lanes = [[inst(6)], [inst(15), inst(24)], [inst(34)]];
  s.you.deck = s.you.deck.slice(0, 18);
  s.keeper.deck = s.keeper.deck.slice(0, 19);
  s.you.discard = [0, 9, 18, 27, 3, 12, 22];
  s.keeper.discard = [1, 10, 19, 29, 13, 23];
  s.keeperPlan = [
    { uid: s.keeper.hand[0].uid, id: 8, lane: 2 },
    { uid: s.keeper.hand[1].uid, id: 17, lane: 1 },
  ];
  s.intent = describeIntent(s.keeperPlan);
  s.log = [
    "Round 4 — energy 7. Read the Keeper's intent.",
    "Keeper plays Vine Bulwark → Lighthouse (7 power).",
    "You play Storm Rigging → Market (8 power).",
    "Market clash 11–8: 3 damage.",
    "You play Garden Crane → Lighthouse (5 power).",
    "Keeper's hand is open — counter the Lighthouse.",
  ];
  ctx.state = s;
  ctx.screen = "game";
  ctx.selected = 1;
  ctx.selectedLane = 2;
  return s;
}

bindInput(root, onAction, onKey);

if (shot === "table") { shotTable(); render(); }
else if (shot === "win" || shot === "loss") {
  const s = shotTable();
  ctx.selected = -1;
  s.phase = "over";
  if (shot === "win") {
    s.winner = "you"; s.keeper.life = 0; s.you.life = 9;
    s.winReason = "The Keeper's lanterns go dark. Every lane glows your color.";
  } else {
    s.winner = "keeper"; s.you.life = 0; s.keeper.life = 11;
    s.winReason = "Your harbor light fades — but the Keeper shows its hand. Run it back.";
  }
  render();
} else if (shot === "title") { ctx.screen = "title"; render(); }
else if (params.get("mode")) startGame(params.get("mode"));
else render();

// Small debug handle for playtests.
window.__lantern = { ctx, startGame, shotTable, endTurn, tryPlay };
