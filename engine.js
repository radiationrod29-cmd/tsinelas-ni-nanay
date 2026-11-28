// Tsinelas ni Nanay — game engine. Runs only on the host's device (host-authoritative).
// Pure data in, pure data out: the host saves the full state, publishes publicView() to everyone
// and privateView() to each human player.
import { EFFECTS } from './cards.js';

export const TIMING = { nope: 4000, favor: 20000, mano: 8000, place: 15000, turn: 60000, bot: 1000 };
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- setup ----------
export function createGame({ players, set, speed = 1, now = Date.now() }) {
  const n = players.length;
  if (n < 2 || n > 5) throw new Error('2–5 players');
  let uid = 0; const card = k => ({ id: ++uid, k });
  const def = {}; set.cards.forEach(c => def[c.key] = c);
  const bombKey = set.cards.find(c => c.effect === 'tsinelas').key;
  const manoKey = set.cards.find(c => c.effect === 'mano').key;
  const pool = [];
  set.cards.filter(c => !EFFECTS[c.effect].fixed).forEach(c => { for (let i = 0; i < (+c.count || 0); i++) pool.push(card(c.key)); });
  shuffle(pool);
  const hands = {}, know = {};
  players.forEach(p => { hands[p.id] = pool.splice(0, 7); hands[p.id].push(card(manoKey)); know[p.id] = []; });
  const extraMano = n <= 3 ? 2 : Math.max(0, 6 - n);
  for (let i = 0; i < extraMano; i++) pool.push(card(manoKey));
  for (let i = 0; i < n - 1; i++) pool.push(card(bombKey));
  shuffle(pool);
  const s = {
    phase: 'play', set, def, bombKey, manoKey, speed, uid,
    players: players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar ?? 0, bot: !!p.bot, alive: true })),
    order: players.map(p => p.id),
    hands, know, deck: pool, discard: [],
    turn: players[0].id, left: 1, attacked: false,
    pending: null, busyUntil: now, botAt: now + 1500, botPlays: 0, turnStart: now,
    log: [], fx: [], fxSeq: 0, out: [], winner: null, peeks: {}, seq: 0, lastDraw: {},
  };
  log(s, `Bagong laro: ${n} manlalaro, ${n - 1} tsinelas sa pile.`);
  log(s, `${s.players[0].name} ang mauuna.`);
  return s;
}

// ---------- helpers ----------
const P = (s, id) => s.players.find(p => p.id === id);
const eff = (s, k) => s.def[k]?.effect;
const nm = (s, id) => P(s, id)?.name || '?';
const alive = s => s.order.filter(id => P(s, id).alive);
function nextAlive(s, id) { const L = s.order; let k = L.indexOf(id); for (let i = 0; i < L.length; i++) { k = (k + 1) % L.length; if (P(s, L[k]).alive) return L[k]; } return id; }
const has = (s, id, pred) => s.hands[id].some(pred);
const cntK = (s, id, k) => s.hands[id].filter(c => c.k === k).length;
const hasEff = (s, id, e) => has(s, id, c => eff(s, c.k) === e);
function takeEff(s, id, e) { const h = s.hands[id], i = h.findIndex(c => eff(s, c.k) === e); return i < 0 ? null : h.splice(i, 1)[0]; }
function log(s, text) { s.log.push(text); if (s.log.length > 40) s.log.shift(); }
function fx(s, ev) { s.fx.push({ id: ++s.fxSeq, ...ev }); if (s.fx.length > 40) s.fx.shift(); }
function busy(s, now, ms) { s.busyUntil = Math.max(s.busyUntil, now + ms * s.speed); }
const tsinelasLeft = s => s.deck.filter(c => c.k === s.bombKey).length;
const cardName = (s, k) => s.def[k]?.name || k;

function passTurn(s, to, turns, attacked, now) {
  s.turn = to; s.left = turns; s.attacked = attacked; s.botPlays = 0;
  s.botAt = Math.max(now, s.busyUntil) + TIMING.bot * s.speed; s.turnStart = Math.max(now, s.busyUntil);
  log(s, turns > 1 ? `Turn ni ${nm(s, to)}: ${turns} turns.` : `Turn ni ${nm(s, to)}.`);
}
function endTurn(s, id, now) { s.left--; if (s.left <= 0) passTurn(s, nextAlive(s, id), 1, false, now); }

// ---------- actions ----------
// a = {t:'play', cards:[ids], target, named} | {t:'draw'} | {t:'nope'} | {t:'pass'} | {t:'favor_give', card} | {t:'mano'} | {t:'place', pos}
export function apply(s, pid, a, now = Date.now()) {
  if (s.phase !== 'play') return err('Tapos na ang laro.');
  const me = P(s, pid);
  if (!me || !me.alive) return err('Hindi ka kasali o out ka na.');
  const pd = s.pending;
  switch (a && a.t) {
    case 'play': {
      if (s.turn !== pid) return err('Hindi mo turn.');
      if (pd) return err('Hintayin muna.');
      if (now < s.busyUntil) return err('Sandali lang.');
      const ids = Array.isArray(a.cards) ? a.cards : [];
      if (ids.length < 1 || ids.length > 3 || new Set(ids).size !== ids.length) return err('Maling baraha.');
      const cards = ids.map(id => s.hands[pid].find(c => c.id === id));
      if (cards.some(c => !c)) return err('Wala sa kamay mo ang baraha.');
      const k = cards[0].k;
      if (cards.some(c => c.k !== k)) return err('Dapat magkapareho.');
      const kind = ids.length === 3 ? 'three' : ids.length === 2 ? 'pair' : eff(s, k);
      if (ids.length === 1 && ['none', 'mano', 'nope', 'tsinelas'].includes(kind)) return err('Hindi puwedeng laruin ito mag-isa.');
      let target = null, named = null;
      if (['favor', 'pair', 'three'].includes(kind)) {
        target = a.target;
        if (target === pid || !P(s, target) || !P(s, target).alive) return err('Pumili ng kalaban.');
      }
      if (kind === 'three') { named = a.named; if (!s.def[named]) return err('Pumili ng baraha.'); }
      cards.forEach(c => { s.hands[pid].splice(s.hands[pid].indexOf(c), 1); s.discard.push(c); });
      const label = kind === 'pair' ? `Pares (2× ${cardName(s, k)})` : kind === 'three' ? `Tatluhan (3× ${cardName(s, k)})` : cardName(s, k);
      fx(s, { t: 'toss', pid, k, n: ids.length, kind, target, named });
      busy(s, now, 1300);
      log(s, `${nm(s, pid)}: ${label}${target ? ` → ${nm(s, target)}` : ''}${named ? ` (hinihingi: ${cardName(s, named)})` : ''}.`);
      if (me.bot) s.botPlays++;
      s.turnStart = now;
      openNope(s, { actor: pid, play: { kind, k, label, target, named } }, now);
      return ok();
    }
    case 'nope': {
      if (!pd || pd.kind !== 'nope') return err('Wala nang i-cancel.');
      if (pid === pd.last) return err('Hindi mo puwedeng i-Ayoko ang sarili mo.');
      const c = takeEff(s, pid, 'nope'); if (!c) return err('Wala kang Ayoko.');
      s.discard.push(c);
      pd.canceled = !pd.canceled; pd.last = pid; pd.passed = []; pd.botDone = [];
      pd.until = now + TIMING.nope * s.speed; pd.botAt = now + 900 * s.speed;
      fx(s, { t: 'toss', pid, k: c.k, n: 1, nope: true, canceling: pd.canceled });
      busy(s, now, 1000);
      log(s, `${nm(s, pid)}: ${cardName(s, c.k)}!`);
      if (!nopeEligible(s).length) resolveNope(s, now);
      return ok();
    }
    case 'pass': {
      if (!pd || pd.kind !== 'nope') return ok();
      if (!pd.passed.includes(pid)) pd.passed.push(pid);
      if (nopeEligible(s).every(id => pd.passed.includes(id))) resolveNope(s, now);
      return ok();
    }
    case 'draw': {
      if (s.turn !== pid) return err('Hindi mo turn.');
      if (pd) return err('Hintayin muna.');
      if (now < s.busyUntil) return err('Sandali lang.');
      doDraw(s, pid, now); return ok();
    }
    case 'favor_give': {
      if (!pd || pd.kind !== 'favor' || pd.to !== pid) return err('Walang hinihingi sa iyo.');
      const c = s.hands[pid].find(x => x.id === a.card); if (!c) return err('Wala sa kamay mo.');
      give(s, pid, pd.from, c, now); return ok();
    }
    case 'mano': {
      if (!pd || pd.kind !== 'mano' || pd.pid !== pid) return err('Hindi pa.');
      if (now < s.busyUntil) return err('Sandali lang.');
      useMano(s, pid, now); return ok();
    }
    case 'place': {
      if (!pd || pd.kind !== 'place' || pd.pid !== pid) return err('Hindi pa.');
      place(s, pid, Number.isInteger(a.pos) ? a.pos : -1, now); return ok();
    }
  }
  return err('Hindi kilalang galaw.');
}
const ok = () => ({ ok: true });
const err = e => ({ ok: false, err: e });

// ---------- Ayoko window ----------
function nopeEligible(s) { const pd = s.pending; return alive(s).filter(id => id !== pd.last && hasEff(s, id, 'nope')); }
function openNope(s, base, now) {
  s.pending = { kind: 'nope', ...base, canceled: false, last: base.actor, passed: [], botDone: [],
    until: now + (TIMING.nope + 500) * s.speed, botAt: now + 1100 * s.speed };
  if (!nopeEligible(s).length) resolveNope(s, now);
}
function resolveNope(s, now) {
  const pd = s.pending; s.pending = null;
  if (pd.canceled) { log(s, `Na-cancel ang ${pd.play.label}!`); fx(s, { t: 'canceled', pid: pd.actor }); return; }
  effect(s, pd.actor, pd.play, now);
}

// ---------- effects ----------
function effect(s, id, play, now) {
  const { kind, target, named } = play;
  if (kind === 'attack') {
    const turns = (s.attacked ? s.left : 0) + 2;
    passTurn(s, nextAlive(s, id), turns, true, now); fx(s, { t: 'attack', pid: id, to: s.turn, turns }); return;
  }
  if (kind === 'skip') { endTurn(s, id, now); return; }
  if (kind === 'shuffle') { shuffle(s.deck); Object.keys(s.know).forEach(k => s.know[k] = []); fx(s, { t: 'shuffle' }); log(s, 'Hinalo ang pile.'); return; }
  if (kind === 'peek') {
    const top = s.deck.slice(-3).reverse().map(c => c.k);
    s.know[id] = top.slice(); s.peeks[id] = { seq: ++s.seq, cards: top };
    fx(s, { t: 'peek', pid: id }); return;
  }
  if (!target || !P(s, target).alive) return;
  const th = s.hands[target];
  if (kind === 'favor') {
    if (!th.length) { log(s, `Walang maibigay si ${nm(s, target)}.`); return; }
    if (P(s, target).bot) { give(s, target, id, botWorst(s, target), now); return; }
    s.pending = { kind: 'favor', from: id, to: target, until: now + TIMING.favor * s.speed };
    return;
  }
  if (kind === 'pair') {
    if (!th.length) { log(s, `Walang maagaw kay ${nm(s, target)}.`); return; }
    const c = th.splice(rnd(th.length), 1)[0]; s.hands[id].push(c);
    log(s, `${nm(s, id)} umagaw ng baraha kay ${nm(s, target)}.`);
    fx(s, { t: 'steal', pid: id, from: target, privK: c.k, via: 'pair' }); return;
  }
  if (kind === 'three') {
    const i = th.findIndex(c => c.k === named);
    if (i < 0) { log(s, `Walang ${cardName(s, named)} si ${nm(s, target)}.`); fx(s, { t: 'miss', pid: target }); return; }
    const c = th.splice(i, 1)[0]; s.hands[id].push(c);
    log(s, `Ibinigay ni ${nm(s, target)} ang ${cardName(s, named)} kay ${nm(s, id)}!`);
    fx(s, { t: 'steal', pid: id, from: target, privK: c.k, via: 'three', shownK: c.k }); return;
  }
}
function give(s, from, to, c, now) {
  s.hands[from].splice(s.hands[from].indexOf(c), 1); s.hands[to].push(c);
  if (s.pending && s.pending.kind === 'favor') s.pending = null;
  log(s, `${nm(s, from)} nagbigay ng baraha kay ${nm(s, to)}.`);
  fx(s, { t: 'steal', pid: to, from, privK: c.k, via: 'favor' });
}

// ---------- drawing & Nanay ----------
function doDraw(s, id, now) {
  const c = s.deck.pop();
  Object.keys(s.know).forEach(k => s.know[k].shift());
  const seq = ++s.seq; s.lastDraw = s.lastDraw || {}; s.lastDraw[id] = { seq, k: c.k, id: c.id };
  if (c.k !== s.bombKey) {
    s.hands[id].push(c); fx(s, { t: 'draw', pid: id, seq });
    log(s, `${nm(s, id)} bumunot.`); busy(s, now, P(s, id).bot ? 700 : 1300); endTurn(s, id, now); return;
  }
  fx(s, { t: 'draw', pid: id, bomb: true, seq, k: c.k });
  fx(s, { t: 'nanay', pid: id });
  log(s, `${nm(s, id)} nabunot ang ${cardName(s, c.k)}!`);
  busy(s, now, 3300);
  if (hasEff(s, id, 'mano')) {
    s.pending = { kind: 'mano', pid: id, card: c, until: s.busyUntil + (P(s, id).bot ? 400 : TIMING.mano * s.speed) };
    return;
  }
  // no Mano po: TSAK!
  fx(s, { t: 'throw', pid: id });
  s.discard.push(c);
  const p = P(s, id); p.alive = false; s.discard.push(...s.hands[id]); s.hands[id] = []; s.know[id] = []; s.out.push(id);
  log(s, `TSAK! Out na si ${nm(s, id)}.`);
  busy(s, now, 4200);
  const left = alive(s);
  if (left.length === 1) {
    s.phase = 'over'; s.winner = left[0]; s.pending = null;
    log(s, `Panalo si ${nm(s, left[0])}! ${nm(s, s.out[0])} ang maghuhugas ng pinggan.`);
    fx(s, { t: 'over', winner: left[0], first: s.out[0] });
    return;
  }
  passTurn(s, nextAlive(s, id), 1, false, now);
}
function useMano(s, id, now) {
  const pd = s.pending; const m = takeEff(s, id, 'mano'); s.discard.push(m);
  fx(s, { t: 'mano', pid: id, k: m.k });
  log(s, `${nm(s, id)}: Mano po! Ligtas.`);
  busy(s, now, 2600);
  s.pending = { kind: 'place', pid: id, card: pd.card, until: s.busyUntil + (P(s, id).bot ? 300 : TIMING.place * s.speed) };
}
function place(s, id, pos, now) {
  const pd = s.pending, n = s.deck.length;
  const random = pos < 0 || pos > n; if (random) pos = rnd(n + 1);
  s.deck.splice(n - pos, 0, pd.card);
  s.order.forEach(pid => {
    let K = s.know[pid].slice();
    if (pid === id && !random) { while (K.length < pos) K.push('?'); K.splice(pos, 0, s.bombKey); while (K.length && K[K.length - 1] === '?') K.pop(); }
    else K = K.slice(0, Math.min(pos, K.length));
    s.know[pid] = K;
  });
  s.pending = null;
  log(s, `${nm(s, id)} ibinalik ang tsinelas sa pile.`);
  fx(s, { t: 'nanayOut', pid: id });
  busy(s, now, 1600);
  endTurn(s, id, now);
}

// ---------- timers & bots (call often on the host) ----------
export function tick(s, now = Date.now()) {
  if (s.phase !== 'play') return false;
  const before = s.fxSeq + ':' + s.turn + ':' + JSON.stringify(s.pending && { k: s.pending.kind, l: s.pending.last, p: s.pending.passed?.length });
  const pd = s.pending;
  if (now >= s.busyUntil) {
    if (pd && now >= pd.until) {
      if (pd.kind === 'nope') resolveNope(s, now);
      else if (pd.kind === 'favor') give(s, pd.to, pd.from, pick(s.hands[pd.to]), now);
      else if (pd.kind === 'mano') useMano(s, pd.pid, now);
      else if (pd.kind === 'place') place(s, pd.pid, P(s, pd.pid).bot ? botPlacePos(s, pd.pid) : -1, now);
    } else if (pd && pd.kind === 'nope' && now >= pd.botAt) {
      for (const id of nopeEligible(s)) {
        if (!P(s, id).bot || pd.botDone.includes(id) || pd.passed.includes(id)) continue;
        pd.botDone.push(id);
        if (botWantsNope(s, id, pd)) { apply(s, id, { t: 'nope' }, now); break; }
        apply(s, id, { t: 'pass' }, now);
        if (s.pending !== pd) break;
      }
    } else if (!pd) {
      const cur = P(s, s.turn);
      if (cur.bot && now >= s.botAt) {
        const act = botChoose(s, s.turn);
        if (act) apply(s, s.turn, { t: 'play', ...act }, now); else apply(s, s.turn, { t: 'draw' }, now);
        s.botAt = Math.max(now, s.busyUntil) + TIMING.bot * s.speed;
      } else if (!cur.bot && now - s.turnStart > TIMING.turn) {
        log(s, `Naubos ang oras ni ${cur.name}: awtomatikong bumunot.`);
        apply(s, s.turn, { t: 'draw' }, now);
      }
    }
  }
  const after = s.fxSeq + ':' + s.turn + ':' + JSON.stringify(s.pending && { k: s.pending.kind, l: s.pending.last, p: s.pending.passed?.length });
  return before !== after;
}

// ---------- bot brain ----------
function botWorst(s, id) {
  const val = { mano: 100, nope: 60, attack: 55, skip: 50, peek: 35, shuffle: 30, favor: 25, none: 10 };
  const v = c => (val[eff(s, c.k)] ?? 10) + (cntK(s, id, c.k) >= 2 ? 6 : 0);
  return s.hands[id].slice().sort((a, b) => v(a) - v(b))[0];
}
function botWantsNope(s, id, pd) {
  if (pd.canceled) return id === pd.actor ? Math.random() < .55 : Math.random() < .03;
  const affected = pd.play.target ?? (pd.play.kind === 'attack' ? nextAlive(s, pd.actor) : null);
  if (id === affected) return Math.random() < ({ attack: .7, favor: .5, pair: .6, three: .85 }[pd.play.kind] || .1);
  return Math.random() < .04;
}
function botPlacePos(s, id) { const n = s.deck.length; return s.left > 1 ? n : (Math.random() < .7 ? 0 : Math.min(1, n)); }
function botChoose(s, id) {
  if (s.botPlays >= 3) return null;
  const h = s.hands[id], byEff = e => h.filter(c => eff(s, c.k) === e);
  const top = s.know[id][0], n = s.deck.length;
  const others = alive(s).filter(o => o !== id && s.hands[o].length);
  const richest = () => others.slice().sort((a, b) => s.hands[b].length - s.hands[a].length + (Math.random() - .5))[0];
  const groups = {}; h.forEach(c => (groups[c.k] = groups[c.k] || []).push(c));
  const combo = size => { const g = Object.values(groups).find(g => g.length >= size && eff(s, g[0].k) === 'none'); return g ? g.slice(0, size).map(c => c.id) : null; };
  const steal = () => {
    if (!others.length) return null;
    const t3 = combo(3); if (t3 && Math.random() < .6) return { cards: t3, target: richest(), named: s.manoKey };
    const t2 = combo(2); if (t2) return { cards: t2, target: richest() };
    return null;
  };
  const one = e => { const c = byEff(e)[0]; return c ? { cards: [c.id] } : null; };
  if (top === s.bombKey) {
    for (const e of ['attack', 'skip', 'shuffle']) { const a = one(e); if (a) return a; }
    if (byEff('mano').length) return null;
    if (byEff('favor').length && others.length) return { cards: [byEff('favor')[0].id], target: richest() };
    return steal();
  }
  if (top && top !== '?') return Math.random() < .5 ? steal() : null;
  if (s.left > 1 && byEff('attack').length && Math.random() < .6) return one('attack');
  if (byEff('peek').length && !s.know[id].length && (n <= 18 || Math.random() < .3)) return one('peek');
  if (Math.random() < .45) { const st = steal(); if (st) return st; }
  if (byEff('favor').length && others.length && Math.random() < .3) return { cards: [byEff('favor')[0].id], target: richest() };
  if (!byEff('mano').length && tsinelasLeft(s) / Math.max(1, n) > .14) { const a = one('skip') || one('attack'); if (a) return a; }
  return null;
}

// ---------- views ----------
export function publicView(s, now = Date.now()) {
  const pd = s.pending;
  return {
    phase: s.phase, speed: s.speed, sentAt: now,
    set: { name: s.set.name, cards: s.set.cards },
    players: s.players.map(p => ({ ...p, count: s.hands[p.id].length })),
    order: s.order, turn: s.turn, left: s.left, attacked: s.attacked,
    deckCount: s.deck.length, tsinelasLeft: tsinelasLeft(s),
    discardTop: s.discard.slice(-6).map(c => c.k),
    pending: pd ? {
      kind: pd.kind, actor: pd.actor, last: pd.last, canceled: pd.canceled, label: pd.play?.label, playKind: pd.play?.kind,
      target: pd.play?.target, from: pd.from, to: pd.to, pid: pd.pid, msLeft: Math.max(0, pd.until - now), passed: pd.passed || [],
    } : null,
    busyMs: Math.max(0, s.busyUntil - now), turnMsLeft: Math.max(0, TIMING.turn - (now - s.turnStart)),
    log: s.log.slice(-30), fx: s.fx.map(({ privK, ...e }) => e), winner: s.winner, out: s.out,
  };
}
export function privateView(s, pid) {
  const got = s.fx.filter(e => e.t === 'steal' && e.privK && e.pid === pid).map(e => ({ id: e.id, k: e.privK }));
  const lost = s.fx.filter(e => e.t === 'steal' && e.privK && e.from === pid).map(e => ({ id: e.id, k: e.privK }));
  return { hand: s.hands[pid] || [], know: s.know[pid] || [], peek: s.peeks[pid] || null, stolen: got, lost, lastDraw: (s.lastDraw || {})[pid] || null };
}
export const _internals = { nextAlive, alive, botChoose };
