// Rendering: title screen, duel table, overlays. Input uses data-action hooks.
import { CARDS, SUITS } from "./cards.js";
import { LANES, MODES, cardOf, instPower, laneLeader, lanePower } from "./state.js";

export function suitIcon(suit, size = 22) {
  const paths = {
    ember: '<path d="M12 3 L22 20 L2 20 Z" fill="currentColor"/>',
    tide: '<path d="M2 9 Q7 3 12 9 T22 9 M2 16 Q7 10 12 16 T22 16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    gale: '<path d="M12 12 m0 -2 a2 2 0 1 1 -2 2 a4 4 0 1 0 4 -4 a7 7 0 1 1 -7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    bloom: '<path d="M20 4 C10 4 4 10 4 20 C14 20 20 14 20 4 Z M4 20 C8 14 13 9 19 5" fill="currentColor" fill-opacity=".55" stroke="currentColor" stroke-width="2"/>',
  };
  return `<svg class="suit-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${paths[suit]}</svg>`;
}

function orbs(energy, max) {
  let out = "";
  for (let i = 0; i < max; i++) out += `<span class="orb${i < energy ? " on" : ""}"></span>`;
  return `<span class="orbs" title="Energy ${energy}/${max}">${out}</span>`;
}

export function handCardHTML(inst, { index = -1, selected = false, affordable = true, mini = false } = {}) {
  const c = cardOf(inst);
  const suit = SUITS[c.suit];
  return `<button type="button" class="card suit-${c.suit}${mini ? " mini" : ""}${selected ? " selected" : ""}${affordable ? "" : " dim"}"
    ${index >= 0 ? `data-action="card" data-index="${index}"` : "disabled"}
    style="--suit:${suit.color}" aria-label="${c.name}, cost ${c.cost}, power ${instPower(inst)}, ${c.text}">
    <span class="cost">${c.cost}</span>
    <span class="card-suit">${suitIcon(c.suit, mini ? 18 : 26)}<small>${suit.name}</small></span>
    <span class="card-name">${c.name}</span>
    <span class="card-power">${instPower(inst)}<small>PWR</small></span>
    <span class="card-text">${c.text}</span>
    ${index >= 0 && !mini ? `<span class="key-hint">${index + 1}</span>` : ""}
  </button>`;
}

function laneCardHTML(inst) {
  const c = cardOf(inst);
  const suit = SUITS[c.suit];
  return `<div class="lane-card suit-${c.suit}" style="--suit:${suit.color}" title="${c.name} — ${c.text}">
    <span class="lane-card-power">${instPower(inst)}</span>
    <span class="lane-card-icon">${suitIcon(c.suit, 17)}</span>
    <span class="lane-card-name">${c.name}</span>
    <span class="lane-card-text">${c.text}</span>
  </div>`;
}

function duelistPanel(s, side, label) {
  const p = s[side];
  const pct = Math.max(0, Math.round((p.life / p.maxLife) * 100));
  return `<div class="duelist ${side}">
    <div class="duelist-name">${side === "keeper" ? "🗝" : "🏮"} ${label}</div>
    <div class="life"><b>${p.life}</b><small>/${p.maxLife} life</small>${p.shield ? `<span class="shield">🛡 ${p.shield}</span>` : ""}</div>
    <div class="life-bar"><i style="width:${pct}%"></i></div>
    <div class="duelist-meta">${orbs(p.energy, p.maxEnergy)} <b>${p.energy}</b> energy</div>
    <div class="duelist-meta">Deck ${p.deck.length} · Discard ${p.discard.length}</div>
    <div class="duelist-meta tally">🏮 Lanterns <b>${s.tally[side]}</b></div>
  </div>`;
}

function laneHTML(s, lane, ctx) {
  const leader = laneLeader(s, lane);
  const a = lanePower(s, "you", lane);
  const b = lanePower(s, "keeper", lane);
  const clash = ctx.clashLane === lane ? " clashing" : "";
  const targeted = ctx.selected >= 0 && s.phase === "player" ? " targetable" : "";
  const picked = ctx.selectedLane === lane ? " picked" : "";
  return `<section class="lane${clash}${targeted}${picked}" data-action="lane" data-lane="${lane}" aria-label="${LANES[lane].name} lane">
    <header><span>${LANES[lane].icon} ${LANES[lane].name}</span>
      <span class="lane-key">${"QWE"[lane]}</span></header>
    <div class="lane-score">
      <span class="score keeper${leader === "keeper" ? " leading" : ""}">${b}</span>
      <span class="vs">${leader === "keeper" ? "◀ Keeper" : leader === "you" ? "You ▶" : "tied"}</span>
      <span class="score you${leader === "you" ? " leading" : ""}">${a}</span>
    </div>
    <div class="lane-row keeper-row">${s.keeper.lanes[lane].map(laneCardHTML).join("") || '<span class="empty">—</span>'}</div>
    <div class="lane-divider"><i></i><span>clash</span><i></i></div>
    <div class="lane-row you-row">${s.you.lanes[lane].map(laneCardHTML).join("") || '<span class="empty">play here</span>'}</div>
  </section>`;
}

function overlayHTML(ctx) {
  const s = ctx.state;
  if (ctx.help) {
    return `<div class="overlay"><div class="panel help-panel">
      <h2>How to play</h2>
      <p>Win lanes to deal the power difference as damage. Shields absorb first.
      Cards retire after each clash. Energy rises every round; you draw back to 5.</p>
      <p>The Keeper's hand is <b>face-up</b> and its <b>intent</b> is announced —
      counter the named lane and suit. Combo cards gain power beside a same-suit ally.</p>
      <p class="controls">Mouse: click card → click lane · Keys: 1–5 select, Q/W/E lane,
      Enter play, Space end turn, H help, R restart, M mute</p>
      <button class="big-btn" data-action="help">Back to the harbor</button></div></div>`;
  }
  if (s && s.winner) {
    const won = s.winner === "you";
    const draw = s.winner === "draw";
    return `<div class="overlay ${won ? "win" : "loss"}">
      ${won ? '<div class="confetti" aria-hidden="true">' + "<i></i>".repeat(36) + "</div>" : ""}
      <div class="panel end-panel">
        <div class="end-lanterns">${won ? "🏮🏮🏮" : draw ? "🏮🌫🏮" : "🌑🏮🌑"}</div>
        <h2>${won ? "Harbor Lit — You Win!" : draw ? "Shared Light — Draw" : "Lights Out — Keeper Wins"}</h2>
        <p>${s.winReason}</p>
        <div class="end-stats">
          <span><b>${s.round}</b><small>rounds</small></span>
          <span><b>${s.stats.you.damage}</b><small>damage dealt</small></span>
          <span><b>${s.stats.you.lanesWon}</b><small>lanes won</small></span>
          <span><b>${s.stats.you.cards}</b><small>cards played</small></span>
          <span><b>${s.you.life}–${s.keeper.life}</b><small>final life</small></span>
        </div>
        <button class="big-btn" data-action="again">Play again</button>
        <button class="ghost-btn" data-action="title">Title screen</button>
      </div></div>`;
  }
  return "";
}

export function renderTitle(root, ctx) {
  root.innerHTML = `<div class="title-screen">
    <div class="title-lanterns" aria-hidden="true">${"<i></i>".repeat(14)}</div>
    <p class="kicker">OPEN-HAND CARD DUEL · NIGHT HARBOR</p>
    <h1>Lantern<br>Harbor</h1>
    <p class="tagline">The Keeper shows its hand and declares its intent.<br>Counter every lane. Light every lantern.</p>
    <div class="stat-chips">
      <span><b>36</b> unique cards</span><span><b>3</b> lanes</span>
      <span><b>4</b> suits</span><span><b>8</b> effect kinds</span><span><b>8</b> rounds</span>
    </div>
    <div class="suit-legend">${Object.entries(SUITS).map(([id, suit]) =>
      `<span style="--suit:${suit.color}">${suitIcon(id, 24)} ${suit.name}</span>`).join("")}</div>
    <div class="mode-row">
      <button class="big-btn mode" data-action="mode" data-mode="duel">🏮 Duel vs Keeper<small>20 life · 8 rounds</small></button>
      <button class="big-btn mode alt" data-action="mode" data-mode="quick">⚡ Quick Duel<small>12 life · 5 rounds</small></button>
    </div>
    <div class="howto">
      <h3>How to play</h3>
      <p>Play cards to the Pier, Market, and Lighthouse. Higher lane power deals the
      difference as damage. Energy grows each round. Effects: draw, energy, heal,
      damage, shield, boost, weaken, suit combo — all real.</p>
      <p class="controls">Click card → click lane · 1–5 select · Q/W/E lane · Enter play ·
      Space end turn · H help · R restart · M mute ${ctx.muted ? "(muted)" : ""}</p>
    </div>
  </div>${overlayHTML({ ...ctx, state: null })}`;
}

export function renderGame(root, ctx) {
  const s = ctx.state;
  const phaseText = s.winner ? "Duel over"
    : s.phase === "player" ? "Your move — counter the intent"
    : s.phase === "ai" ? "Keeper is playing…"
    : "Clash!";
  root.innerHTML = `<div class="game">
    <header class="topbar">
      <div class="logo">🏮 Lantern Harbor</div>
      <div class="round-badge">Round <b>${s.round}</b>/${s.maxRounds} · ${MODES[s.mode].name}</div>
      <div class="phase">${phaseText}</div>
      <nav>
        <button data-action="help" title="Help (H)">? Help</button>
        <button data-action="mute" title="Mute (M)">${ctx.muted ? "🔇 Muted" : "🔊 Sound"}</button>
        <button data-action="restart" title="Restart (R)">↻ Restart</button>
      </nav>
    </header>
    <div class="intent" role="status">👁 <b>${s.intent || "Keeper is thinking…"}</b>
      <span>— its hand below is face-up. Counter it.</span></div>
    <div class="table">
      <div class="board">
        <div class="keeper-row-wrap">
          ${duelistPanel(s, "keeper", "The Keeper")}
          <div class="keeper-hand"><div class="hand-label">KEEPER HAND · OPEN</div>
            <div class="mini-hand">${s.keeper.hand.map((inst) =>
              handCardHTML(inst, { mini: true, affordable: CARDS[inst.id].cost <= s.keeper.energy })).join("")}</div>
          </div>
        </div>
        <div class="lanes">${[0, 1, 2].map((lane) => laneHTML(s, lane, ctx)).join("")}</div>
        <div class="you-row-wrap">
          ${duelistPanel(s, "you", "You")}
          <div class="your-hand"><div class="hand-label">YOUR HAND · click a card, then a lane</div>
            <div class="hand">${s.you.hand.map((inst, i) => handCardHTML(inst, {
              index: i, selected: ctx.selected === i,
              affordable: CARDS[inst.id].cost <= s.you.energy && s.phase === "player",
            })).join("")}</div>
          </div>
          <button class="end-btn" data-action="end" ${s.phase === "player" && !s.winner ? "" : "disabled"}>
            Ring the Bell<small>End turn · Space</small></button>
        </div>
      </div>
      <aside class="log-panel"><h3>Harbor log</h3>
        <ul>${s.log.slice(-9).map((line) => `<li>${line}</li>`).join("")}</ul>
        <div class="log-foot">Pier · Market · Lighthouse<br>Higher power deals the difference.</div>
      </aside>
    </div>
    <div class="floaters">${(ctx.floaters || []).map((f) =>
      `<span class="floater ${f.cls || ""}" style="left:${f.x}px;top:${f.y}px">${f.text}</span>`).join("")}</div>
  </div>${overlayHTML(ctx)}`;
}
