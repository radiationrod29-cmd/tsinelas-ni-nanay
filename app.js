// Tsinelas ni Nanay — app controller: home (host/join), lobby, game, editor.
import { createNet, createLocalNet, friendly } from './net.js';
import { createGame, apply, tick, publicView, privateView } from './engine.js';
import { DEFAULT_SET, AVATARS, BOT_NAMES, validateSet } from './cards.js';
import { Scene, cardFace, cardCls, avatarIcon, esc, motion, wait } from './scene.js';
import { openEditor } from './editor.js';

const $ = s => document.querySelector(s);
const st = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const sst = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const OPT = { big: st('tn_big') === '1', rm: st('tn_rm') === '1', snd: st('tn_snd') !== '0', name: st('tn_name') || '', avatar: +(st('tn_avatar') || 0) };
const pick = a => a[Math.floor(Math.random() * a.length)];
let NET = null, ROOM = null;

// ---------- sound (generated, no files) ----------
let AC;
const BUZZ = { turn: [60], tsak: [90, 40, 140], nope: [40], mano: [30, 30, 30] };
export function snd(kind) {
  if (BUZZ[kind] && navigator.vibrate) { try { navigator.vibrate(BUZZ[kind]); } catch (e) {} }
  if (!OPT.snd) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime;
    const tone = (f1, f2, dur, type = 'sine', vol = .2, delay = 0) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t + delay); o.frequency.exponentialRampToValueAtTime(f2, t + delay + dur); g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(.001, t + delay + dur); o.connect(g); g.connect(AC.destination); o.start(t + delay); o.stop(t + delay + dur); };
    const noise = (dur, vol = .25, freq = 2000) => { const b = AC.createBuffer(1, AC.sampleRate * dur, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; const g = AC.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(AC.destination); s.start(); };
    ({
      toss: () => noise(.12, .35, 2500), draw: () => noise(.08, .2, 4000),
      tsak: () => { tone(180, 40, .35, 'triangle', .5); noise(.25, .6, 900); },
      mano: () => { tone(660, 660, .18, 'sine', .2); tone(990, 990, .3, 'sine', .18, .15); },
      nope: () => tone(300, 180, .18, 'square', .12), gate: () => { tone(120, 90, .25, 'sawtooth', .06); noise(.2, .12, 600); },
      turn: () => { tone(880, 880, .12, 'sine', .14); tone(1175, 1175, .16, 'sine', .12, .12); },
      win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .2, 'triangle', .15, i * .12)),
      sting: () => { tone(392, 380, .22, 'sawtooth', .09); tone(370, 360, .22, 'sawtooth', .09, .22); tone(262, 180, .6, 'sawtooth', .11, .44); },
      step: () => tone(95, 55, .07, 'triangle', .18), creak: () => tone(170, 260, .3, 'sawtooth', .04),
      whoosh: () => noise(.5, .3, 1800), heart: () => { tone(784, 784, .15, 'sine', .12); tone(1046, 1046, .25, 'sine', .1, .12); },
    }[kind] || (() => {}))();
  } catch (e) {}
}

function botAvatars(humanAvatars, n) { const used = new Set(humanAvatars), out = []; for (let i = 0; i < n; i++) { const av = AVATARS.find(a => !used.has(a.id))?.id ?? i % AVATARS.length; used.add(av); out.push(av); } return out; }
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ROOM && ROOM.room?.status !== 'lobby') keepAwake(true); });
// ---------- small UI helpers ----------
function show(id) { document.querySelectorAll('.screen').forEach(s => s.hidden = s.id !== id); document.body.classList.toggle('in-game', id === 'game'); window.scrollTo(0, 0); }
function toast(t, ms = 2200) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), ms); }
function live(t) { const p = document.createElement('p'); p.textContent = t; $('#live').appendChild(p); while ($('#live').children.length > 6) $('#live').firstChild.remove(); }
let modalOpen = null;
function modal({ title, html = '', buttons = [], cardBtns = null, cardShow = null, label }) {
  if (modalOpen) modalOpen.close(undefined);
  let resolve; const p = new Promise(r => resolve = r);
  const m = $('#modal'), box = $('#mbox'), prev = document.activeElement;
  let h = `<h2 id="mTitle">${title}</h2>${html}`;
  if (cardShow) h += `<div class="mcards">${cardShow.map((d, i) => `<div><div class="card ${cardCls(d)}" role="img" aria-label="${label ? esc(label(i)) + ': ' : ''}${esc(d.name)}">${cardFace(d)}</div>${label ? `<div class="mlbl" aria-hidden="true">${esc(label(i))}</div>` : ''}</div>`).join('')}</div>`;
  if (cardBtns) h += `<div class="mcards">${cardBtns.map((c, i) => `<button class="card ${cardCls(c.def)}" data-i="${i}" aria-label="${esc(c.def.name)}">${cardFace(c.def)}</button>`).join('')}</div>`;
  h += `<div class="mbtns">${buttons.map((b, i) => `<button class="pbtn ${b.cls || ''}" data-b="${i}">${b.label}</button>`).join('')}</div>`;
  box.innerHTML = h; m.classList.add('on');
  const handle = { close(v) { if (modalOpen !== handle) return; modalOpen = null; m.classList.remove('on'); box.innerHTML = ''; document.removeEventListener('keydown', trap); if (prev && document.contains(prev) && !prev.disabled) prev.focus(); resolve(v); } };
  modalOpen = handle;
  box.querySelectorAll('[data-b]').forEach(b => b.onclick = () => handle.close(buttons[+b.dataset.b].value));
  box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => handle.close(cardBtns[+b.dataset.i]));
  const f = () => [...box.querySelectorAll('button,input,select')];
  function trap(e) { if (e.key !== 'Tab') return; const L = f(); if (!L.length) return; const i = L.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); L[L.length - 1].focus(); } else if (!e.shiftKey && i === L.length - 1) { e.preventDefault(); L[0].focus(); } }
  document.addEventListener('keydown', trap);
  setTimeout(() => { const L = f(); (L[0] || box).focus(); }, 30);
  handle.promise = p; return handle;
}
const ask = o => modal(o).promise;

const RULES = `<p>Sa bawat turn, maglaro ng kahit ilang baraha (o wala), tapos <b>bumunot</b> ng isa para matapos ang turn.</p>
<p>May <b>tsinelas ni Nanay</b> sa pile, isa bawat manlalaro maliban sa isa. Kapag nabunot mo, lalabas si Nanay sa gate. May <b>Mano po</b> ka? Ligtas ka, at ikaw ang lihim na magbabalik ng tsinelas sa pile. Wala? <b>TSAK!</b> Out ka. Ang huling matira ang panalo, at ang unang natsinelas ang maghuhugas ng pinggan.</p>
<p><b>Pares</b>: 2 magkaparehong baraha, umagaw ng random na baraha sa napiling kalaban. <b>Tatluhan</b>: 3 magkapareho, magsabi ng baraha; ibibigay niya kung meron siya. <b>Ayoko!</b> ay puwedeng laruin kahit hindi mo turn, sa loob ng ilang segundo.</p>
<p>Bawat isa: 7 baraha + 1 Mano po. May 60 segundo bawat turn; kapag naubos, awtomatikong bubunot.</p>`;

// ---------- header toggles ----------
function applyOpts() {
  document.documentElement.classList.toggle('big', OPT.big); document.documentElement.classList.toggle('rm', OPT.rm);
  motion.reduce = OPT.rm;
  $('#bigBtn').setAttribute('aria-pressed', OPT.big); $('#rmBtn').setAttribute('aria-pressed', OPT.rm);
  $('#sndBtn').setAttribute('aria-pressed', OPT.snd); $('#sndBtn').textContent = OPT.snd ? '🔊' : '🔇';
  $('#rmBtn').setAttribute('aria-label', 'Bawas galaw (reduce motion)'); $('#sndBtn').setAttribute('aria-label', OPT.snd ? 'Sound on' : 'Sound off');
}
$('#bigBtn').onclick = () => { OPT.big = !OPT.big; sst('tn_big', OPT.big ? '1' : '0'); applyOpts(); };
$('#rmBtn').onclick = () => { OPT.rm = !OPT.rm; sst('tn_rm', OPT.rm ? '1' : '0'); applyOpts(); };
$('#sndBtn').onclick = () => { OPT.snd = !OPT.snd; sst('tn_snd', OPT.snd ? '1' : '0'); applyOpts(); };
$('#helpBtn').onclick = () => ask({ title: 'Paano maglaro', html: RULES, buttons: [{ label: 'Sige', value: 1, cls: 'sun' }] });

// ---------- HOME ----------
function renderAvatars() {
  $('#avatarPick').innerHTML = AVATARS.map(a => `<button type="button" data-a="${a.id}" aria-pressed="${a.id === OPT.avatar}" aria-label="${esc(a.label)}">${avatarIcon(a.id)}</button>`).join('');
  $('#avatarPick').querySelectorAll('button').forEach(b => b.onclick = () => { OPT.avatar = +b.dataset.a; sst('tn_avatar', OPT.avatar); renderAvatars(); $(`#avatarPick [data-a="${OPT.avatar}"]`).focus(); });
}
function myName() { const n = $('#myName').value.trim().slice(0, 20); if (n) { OPT.name = n; sst('tn_name', n); } return n; }
function needName() { if (myName()) return false; $('#homeMsg').textContent = 'Ilagay muna ang pangalan mo.'; $('#myName').focus(); return true; }
async function goHome(msg) {
  if (ROOM) { ROOM.destroy(); ROOM = null; }
  try { sessionStorage.removeItem('tn_room'); } catch (e) {}
  history.replaceState(null, '', location.pathname);
  show('home'); $('#homeMsg').textContent = msg || '';
}
$('#homeLink').onclick = e => { e.preventDefault(); if (ROOM && !confirmLeave()) return; goHome(); };
function confirmLeave() { return true; }
$('#hostForm').onsubmit = async e => {
  e.preventDefault(); if (needName()) return;
  const btn = e.submitter; btn.disabled = true; $('#homeMsg').textContent = '';
  try {
    const r = await NET.createRoom({ name: $('#roomName').value.trim(), password: $('#hostPw').value, max: +$('#maxPlayers').value, display: OPT.name, avatar: OPT.avatar });
    await enterRoom(NET, r.roomId);
  } catch (x) { $('#homeMsg').textContent = friendly(x); } finally { btn.disabled = false; }
};
$('#joinForm').onsubmit = async e => {
  e.preventDefault(); if (needName()) return;
  const code = $('#joinCode').value.trim().toUpperCase(); if (code.length < 4) { $('#homeMsg').textContent = 'Ilagay ang room code.'; return; }
  const btn = e.submitter; btn.disabled = true; $('#homeMsg').textContent = '';
  try { const id = await NET.joinRoom({ code, password: $('#joinPw').value, display: OPT.name, avatar: OPT.avatar }); await enterRoom(NET, id); }
  catch (x) { $('#homeMsg').textContent = friendly(x); } finally { btn.disabled = false; }
};
$('#practiceBtn').onclick = async () => {
  if (needName()) return;
  const n = await ask({ title: '🤖 Practice', html: '<p>Ilang bot ang kalaro mo? Walang internet na kailangan.</p>', buttons: [1, 2, 3, 4].map(k => ({ label: `${k} bot`, value: k, cls: k === 2 ? 'sun' : 'alt' })).concat([{ label: 'Huwag na', value: 0, cls: 'red' }]) });
  if (!n) return;
  const local = await createLocalNet();
  const r = await local.createRoom({ name: 'Practice', password: '', max: 5, display: OPT.name, avatar: OPT.avatar });
  await local.updateRoom(r.roomId, { settings: { bots: n, speed: 1, setId: 'default' } });
  await enterRoom(local, r.roomId, { practice: true, autostart: true });
};
$('#editorBtn').onclick = () => { history.replaceState(null, '', '#editor'); show('editor'); openEditor(NET, { modal: ask, toast }); };

// ---------- ROOM ----------
async function enterRoom(net, roomId, opts = {}) {
  if (ROOM) ROOM.destroy();
  ROOM = new Room(net, roomId, opts);
  try { sessionStorage.setItem('tn_room', JSON.stringify({ roomId, mode: net.mode, practice: !!opts.practice })); } catch (e) {}
  await ROOM.start();
}

class Room {
  constructor(net, id, opts) {
    this.net = net; this.id = id; this.opts = opts; this.me = net.me;
    this.room = null; this.players = []; this.isHost = false;
    this.pub = null; this.priv = null; this.v = 0; this.lastFx = -1; this.fxChain = Promise.resolve(); this.recvAt = 0;
    this.sel = null; this.timers = []; this.unsub = null; this.dead = false;
    this.s = null; this.lastAct = 0; this.lastPriv = {}; this.publishing = false; this.dirty = false;
    this.newIds = new Set(); this.prevIds = null; this.newAt = 0; this.lastPlayEls = [];
    this.promptKey = null; this.prompt = null; this.passKey = null; this.layoutKey = null; this.overShown = false; this.peekSeq = 0; this.stolenSeen = 0;
  }
  every(ms, fn) { const t = setInterval(() => { if (!this.dead) fn(); }, ms); this.timers.push(t); }
  destroy() { keepAwake(false); this.dead = true; this.timers.forEach(clearInterval); this.unsub && this.unsub(); if (modalOpen) modalOpen.close(undefined); }
  async start() {
    this.room = await this.net.getRoom(this.id);
    if (!this.room) return goHome('Wala na ang room, o hindi ka kasali.');
    this.isHost = this.room.host_id === this.me;
    this.unsub = this.net.subscribe(this.id, {
      room: (r, ev) => { if (ev === 'DELETE' || !r) return goHome('Isinara ng host ang room.'); this.room = { ...this.room, ...r }; this.route(); },
      players: () => this.loadPlayers(),
      state: row => this.onState(row),
      hand: data => this.onHand(data),
      action: () => this.isHost && this.processActions(),
    });
    await this.loadPlayers();
    if (this.isHost) {
      this.every(200, () => this.hostTick());
      this.every(1200, () => this.processActions());
      this.every(10000, () => { if (this.s) { this.dirty = true; } });
    } else {
      this.every(2500, () => this.poll());
      this.every(5000, async () => { const r = await this.net.getRoom(this.id).catch(() => undefined); if (r === null) goHome('Wala na ang room.'); else if (r) { const ch = r.status !== this.room.status; this.room = r; if (ch) this.route(); } });
    }
    this.every(250, () => this.tickUI());
    await this.route();
    if (this.opts.autostart && this.isHost && this.room.status === 'lobby') this.startGame();
  }
  async loadPlayers() {
    try { this.players = await this.net.listPlayers(this.id); } catch (e) { return; }
    if (!this.players.some(p => p.user_id === this.me)) return goHome('Wala ka na sa room.');
    if (this.isHost && this.s && this.s.phase === 'play') {
      this.s.players.forEach(p => { if (!p.bot && !this.players.some(x => x.user_id === p.id)) { p.bot = true; p.name = p.name + ' (bot)'; this.dirty = true; } });
    }
    if (this.room.status === 'lobby') this.renderLobby();
  }
  async route() {
    if (this.room.status === 'lobby') { this.s = null; this.pub = null; this.overShown = false; show('lobby'); this.renderLobby(); return; }
    if (this.isHost && !this.s) {
      const sec = await this.net.readSecret(this.id).catch(() => null);
      if (sec && sec.s) { this.s = sec.s; this.v = sec.v || 0; this.lastAct = sec.lastAct || 0; this.dirty = true; }
    }
    show('game'); this.ensureScene(); this.render(); keepAwake(true);
    if (!this.isHost) this.poll();
  }
  // ---------------- LOBBY ----------------
  renderLobby() {
    if (this.dead || this.room.status !== 'lobby') return;
    const r = this.room, set = r.settings || {}, bots = set.bots || 0, total = this.players.length + bots;
    $('#lobbyTitle').textContent = r.name || 'Room';
    $('#lobbyCode').textContent = r.code;
    $('#lobbyLock').textContent = r.has_password ? '🔒 may password' : '🔓 walang password';
    const link = this.net.mode === 'local' ? '' : `${location.origin}${location.pathname}?join=${r.code}`;
    $('#inviteText').textContent = this.opts.practice ? 'Practice ito: ikaw lang at ang mga bot.' :
      this.net.mode === 'local' ? 'Local test mode: magbukas ng bagong tab sa computer na ito, piliin ang Sumali, at ilagay ang code.' :
      `Ipadala ang link o code sa mga kaibigan. ${r.has_password ? 'Sabihin din sa kanila ang password (hindi kasama sa link).' : ''}`;
    $('#copyInvite').hidden = !!this.opts.practice;
    $('#copyInvite').onclick = async () => {
      const text = `Tara, laro tayo ng Tsinelas ni Nanay! 🩴\nRoom code: ${r.code}${link ? `\n${link}` : ''}`;
      if (navigator.share && link) { try { await navigator.share({ title: 'Tsinelas ni Nanay', text: `Tara, laro tayo ng Tsinelas ni Nanay! 🩴 Room code: ${r.code}`, url: link }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(text); toast('Nakopya ang invite!'); } catch (e) { await ask({ title: 'Kopyahin ito', html: `<p style="white-space:pre-wrap;user-select:all">${esc(text)}</p>`, buttons: [{ label: 'Sige', value: 1 }] }); }
    };
    $('#lobbyCount').textContent = `(${total}/${r.max_players})`;
    const rows = this.players.map(p => `<li>${avatarIcon(p.avatar)}<span><b>${esc(p.name)}</b>${p.user_id === r.host_id ? ' <span class="badge">host</span>' : ''}${p.user_id === this.me ? ' (ikaw)' : ''}</span>${this.isHost && p.user_id !== this.me ? `<button class="pbtn alt kick" data-kick="${esc(p.user_id)}" aria-label="Alisin si ${esc(p.name)}">Alisin</button>` : ''}</li>`);
    const bAv = botAvatars(this.players.map(p => p.avatar), bots);
    for (let i = 0; i < bots; i++) rows.push(`<li>${avatarIcon(bAv[i])}<span><b>${BOT_NAMES[i % BOT_NAMES.length]}</b> <span class="badge">bot</span></span></li>`);
    $('#lobbyPlayers').innerHTML = rows.join('');
    $('#lobbyPlayers').querySelectorAll('[data-kick]').forEach(b => b.onclick = () => this.net.leaveRoom(this.id, b.dataset.kick).then(() => this.loadPlayers()));
    $('#hostControls').hidden = !this.isHost; $('#waitHost').hidden = this.isHost;
    if (this.isHost) {
      $('#addBot').disabled = total >= r.max_players; $('#removeBot').disabled = bots <= 0;
      $('#addBot').onclick = () => this.setSettings({ bots: bots + 1 });
      $('#removeBot').onclick = () => this.setSettings({ bots: Math.max(0, bots - 1) });
      $('#speedPick').value = String(set.speed || 1);
      $('#speedPick').onchange = () => this.setSettings({ speed: +$('#speedPick').value });
      $('#startBtn').disabled = total < 2;
      $('#startBtn').onclick = () => this.startGame();
      this.fillSets(set.setId || 'default');
    }
    $('#leaveLobby').onclick = () => this.leave();
  }
  async fillSets(cur) {
    let sets = []; try { sets = await this.net.listSets(); } catch (e) {}
    this.sets = sets;
    const sel = $('#setPick');
    sel.innerHTML = `<option value="default">${esc(DEFAULT_SET.name)}</option>` + sets.map(s => `<option value="${esc(s.id)}">${esc(s.name)}${s.owner_id === this.me || s.owner_id === 'local-shared' ? '' : ' (shared)'}</option>`).join('');
    sel.value = sets.some(s => s.id === cur) ? cur : 'default';
    sel.onchange = () => this.setSettings({ setId: sel.value });
  }
  async setSettings(patch) { const settings = { ...(this.room.settings || {}), ...patch }; this.room.settings = settings; this.renderLobby(); try { await this.net.updateRoom(this.id, { settings }); } catch (e) { $('#lobbyMsg').textContent = friendly(e); } }
  async startGame() {
    const set0 = this.room.settings || {};
    let set = DEFAULT_SET;
    if (set0.setId && set0.setId !== 'default') { const f = (this.sets || await this.net.listSets().catch(() => [])).find(s => s.id === set0.setId); if (f) set = { name: f.name, cards: f.cards }; }
    const errs = validateSet(set); if (errs.length) { $('#lobbyMsg').textContent = 'Hindi magagamit ang card set: ' + errs[0]; return; }
    const humans = this.players.slice().sort((a, b) => a.seat - b.seat);
    const bAv = botAvatars(humans.map(h => h.avatar), set0.bots || 0);
    const bots = bAv.map((av, i) => ({ id: 'bot-' + (i + 1), name: BOT_NAMES[i % BOT_NAMES.length], avatar: av, bot: true }));
    const players = [...humans.map(h => ({ id: h.user_id, name: h.name, avatar: h.avatar })), ...bots].slice(0, 5);
    if (players.length < 2) { $('#lobbyMsg').textContent = 'Kailangan ng hindi bababa sa 2 manlalaro (puwedeng bot).'; return; }
    this.s = createGame({ players, set, speed: set0.speed || 1 });
    this.lastPriv = {}; this.overShown = false; this.lastFx = -1;
    try {
      const old = await this.net.readActions(this.id, 0); if (old.length) { this.lastAct = old[old.length - 1].id; await this.net.deleteActions(this.id, this.lastAct); }
      await this.net.clearHands(this.id);
      this.room.status = 'playing';
      this.dirty = true; await this.publish();
      await this.net.updateRoom(this.id, { status: 'playing' });
    } catch (e) { $('#lobbyMsg').textContent = friendly(e); this.s = null; return; }
    this.route();
  }
  async leave() {
    if (this.isHost && !this.opts.practice) {
      const ok = await ask({ title: 'Isara ang room?', html: '<p>Ikaw ang host. Kapag umalis ka, isasara ang room para sa lahat.</p>', buttons: [{ label: 'Isara at umalis', value: true, cls: 'red' }, { label: 'Huwag', value: false, cls: 'alt' }] });
      if (!ok) return;
      await this.net.deleteRoom(this.id).catch(() => {});
    } else if (this.opts.practice) { await this.net.deleteRoom(this.id).catch(() => {}); }
    else await this.net.leaveRoom(this.id).catch(() => {});
    goHome();
  }
  // ---------------- HOST ----------------
  hostTick() {
    if (!this.s) return;
    if (tick(this.s, Date.now())) this.dirty = true;
    if (this.dirty && !this.publishing) this.publish();
  }
  async processActions() {
    if (!this.s || this.processing) return; this.processing = true;
    try {
      const acts = await this.net.readActions(this.id, this.lastAct);
      for (const a of acts) { this.lastAct = a.id; const r = apply(this.s, a.user_id, a.payload, Date.now()); if (r.ok) this.dirty = true; }
      if (acts.length) { this.net.deleteActions(this.id, this.lastAct).catch(() => {}); if (!this.publishing) this.publish(); }
    } catch (e) {} finally { this.processing = false; }
  }
  async publish() {
    if (!this.s || this.publishing) return; this.publishing = true; this.dirty = false;
    try {
      const now = Date.now(), pub = publicView(this.s, now), v = ++this.v;
      const rows = [];
      for (const p of this.s.players) {
        if (p.bot) continue;
        const pv = privateView(this.s, p.id), js = JSON.stringify(pv);
        if (this.lastPriv[p.id] !== js) { this.lastPriv[p.id] = js; if (p.id === this.me) this.onHand(pv); else rows.push({ user_id: p.id, data: pv }); }
      }
      this.onState({ v, state: pub }, true);
      await this.net.writeState(this.id, v, pub);
      if (rows.length) await this.net.writeHands(this.id, rows);
      if (!this.secretT) this.secretT = setTimeout(() => { this.secretT = null; if (this.s) this.net.writeSecret(this.id, { s: this.s, v: this.v, lastAct: this.lastAct }).catch(() => {}); }, 1500);
      if (this.s.phase === 'over' && this.room.status !== 'over') { this.room.status = 'over'; this.net.updateRoom(this.id, { status: 'over' }).catch(() => {}); }
    } catch (e) { this.dirty = true; } finally { this.publishing = false; }
  }
  async send(a) {
    if (a.t === 'play' || a.t === 'draw') this.newIds.clear();
    if (this.isHost) { const r = apply(this.s, this.me, a, Date.now()); if (!r.ok && a.t !== 'pass') toast(r.err); this.dirty = true; this.publish(); return; }
    try { await this.net.sendAction(this.id, a); } catch (e) { toast(friendly(e)); }
  }
  // ---------------- CLIENT ----------------
  async poll() {
    try {
      const row = await this.net.readState(this.id); if (row) this.onState(row);
      const h = await this.net.readMyHand(this.id); if (h) this.onHand(h);
    } catch (e) {}
  }
  onState(row, local) {
    if (!row || !row.state) return;
    if (row.v <= this.v && !local && this.pub) return;
    if (!local) this.v = row.v;
    const first = !this.pub; this.pub = row.state; this.recvAt = performance.now();
    motion.speed = this.pub.speed || 1;
    if (this.room.status === 'lobby' && this.pub.phase) { /* stale state from previous game */ return; }
    this.ensureScene();
    const fx = this.pub.fx || [];
    if (first || this.lastFx < 0) this.lastFx = fx.length ? fx[fx.length - 1].id : 0;
    for (const e of fx) if (e.id > this.lastFx) { this.lastFx = e.id; this.fxChain = this.fxChain.then(() => this.playFx(e)).catch(() => {}); }
    this.render();
  }
  onHand(data) {
    if (!data) return; this.priv = data;
    if (data.peek && data.peek.seq > this.peekSeq) {
      const first = this.peekSeq === 0 && this.pubFirstPeekSkip; this.peekSeq = data.peek.seq;
      if (!first) this.fxChain = this.fxChain.then(() => ask({ title: '👀 Silip: top 3', html: '<p>Ito ang susunod na mabubunot, mula sa itaas. Sa iyo lang ito.</p>', cardShow: data.peek.cards.map(k => this.def(k)), label: i => i === 0 ? '1 (top)' : String(i + 1), buttons: [{ label: 'Sige', value: 1 }] }));
    }
    const ids = new Set((data.hand || []).map(c => c.id));
    if (this.prevIds) { for (const id of ids) if (!this.prevIds.has(id)) { this.newIds.add(id); this.newAt = Date.now(); } }
    this.prevIds = ids;
    this.render();
  }
  async waitPriv(pick, ms = 2500) {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      const v = pick(this.priv || {}); if (v) return v;
      if (!this.isHost) { const h = await this.net.readMyHand(this.id).catch(() => null); if (h) this.onHand(h); }
      await new Promise(r => setTimeout(r, 250));
    }
    return pick(this.priv || {});
  }
  blurb(e) {
    const T = e.target ? (e.target === this.me ? 'sa iyo' : `kay ${this.name(e.target)}`) : '';
    return ({ attack: 'Tapos ang turn nang hindi bumubunot. Ang susunod: 2 turns!', skip: 'Tinapos ang turn nang hindi bumubunot.',
      favor: `Humihingi ng isang baraha ${T}.`, shuffle: 'Hinahalo ang pile.', peek: 'Sinisilip ang top 3 ng pile.',
      pair: `Aagaw ng random na baraha ${T}.`, three: `Hinihingi ang ${e.named ? this.def(e.named).name : 'isang baraha'} ${T}.` })[e.kind] || '';
  }
  def(k) { return (this.pub?.set?.cards || DEFAULT_SET.cards).find(c => c.key === k) || { name: k, emo: '❔', effect: 'none' }; }
  name(id) { return this.pub?.players.find(p => p.id === id)?.name || '?'; }
  ensureScene() {
    if (!this.scene) { this.scene = new Scene($('#scene'), snd); $('#scene .pileBtn').onclick = () => this.canAct() && this.send({ t: 'draw' }); $('#scene .gateBtn').onclick = () => this.gateTap(); }
    if (!this.pub) return;
    const key = this.pub.order.join(',') + '|' + this.pub.players.map(p => p.avatar).join(',') + '|' + this.me;
    if (key !== this.layoutKey) { this.layoutKey = key; this.scene.layout(this.pub.order, this.pub.players, this.me); this.scene.clearTable(); }
  }
  gateTap() {
    if (!this.pub || !this.scene || this.scene.nanayBusy) return;
    const n = this.pub.deckCount, k = this.pub.tsinelasLeft;
    const msg = `May ${n} baraha pa sa pile. ${k === 1 ? 'Isa diyan, tsinelas ko!' : `${k} diyan, tsinelas ko!`}`;
    this.scene.nanaySay(msg, 2600); live(`Nanay: ${msg}`);
  }
  busyLeft() { return this.pub ? Math.max(0, this.pub.busyMs - (performance.now() - this.recvAt)) : 0; }
  canAct() { const p = this.pub; return !!p && p.phase === 'play' && p.turn === this.me && !p.pending && this.busyLeft() <= 0 && p.players.find(x => x.id === this.me)?.alive; }
  meAlive() { return !!this.pub?.players.find(x => x.id === this.me)?.alive; }
  // ---------------- FX ----------------
  async playFx(e) {
    const sc = this.scene, fast = motion.speed < 1, me = this.me, N = id => id === me ? 'Ikaw' : this.name(id);
    switch (e.t) {
      case 'toss': {
        const d = this.def(e.k), who = e.pid === me ? 'Ikaw' : this.name(e.pid), from = sc.tossFrom(e.pid);
        if (e.nope) {
          snd('nope'); sc.say(e.pid, 'AYOKO! ✋');
          await sc.spotlight([d], { from, title: `${who}: AYOKO!`, sub: e.canceling ? 'Ibinalik ang baraha! (Ayoko sa Ayoko)' : 'Kinansela ang barahang kakalaro!', tone: 'bad' });
          break;
        }
        const n = e.n || 1, label = n === 3 ? `Tatluhan: 3× ${d.name}` : n === 2 ? `Pares: 2× ${d.name}` : d.name;
        this.lastPlayEls = (await sc.spotlight(Array(n).fill(d), { from, title: `${who === 'Ikaw' ? 'Naglaro ka' : who + ' naglaro'}: ${label}`, sub: this.blurb(e) })) || [];
        break;
      }
      case 'draw': {
        if (e.bomb) { snd('nope'); await sc.spotlight([this.def(e.k)], { from: { x: 44.5, y: 71 }, title: `${e.pid === me ? 'Ikaw' : this.name(e.pid)}: nabunot ang TSINELAS!`, sub: 'Lagot… narito si Nanay!', tone: 'bad', dest: 'none' }); break; }
        if (e.pid === me) {
          const ld = await this.waitPriv(p => p.lastDraw && p.lastDraw.seq >= e.seq && p.lastDraw);
          if (ld) { const d = this.def(ld.k); snd('draw'); await sc.spotlight([d], { from: { x: 44.5, y: 71 }, title: `Nakabunot ka: ${d.name}`, sub: d.desc || '', tone: 'good', dest: 'hand' }); break; }
        }
        await sc.draw(e.pid); sc.plusOne(e.pid); break;
      }
      case 'nanay':
        sc.nanayBusy = true; sc.setSkip(true);
        if (e.pid !== me) sc.say(e.pid, pick(['Patay… 😰', 'Hala! 😨', 'Nay, sandali po!']), 1400);
        await sc.nanayEnter(fast);
        sc.nanaySay(pick(['ANAK! Halika nga rito!', 'Sino\'ng hindi naghugas ng pinggan?!', 'Ano \'yang ginagawa n\'yo?!']));
        this.pub.order.filter(id => id !== e.pid).slice(0, 1).forEach(id => sc.say(id, pick(['Lagot ka! 🤭', 'Ooooh!', 'Hala, si Nanay! 😱']), 1800));
        await wait(900); sc.nPose('point mad'); await sc.camera(.5, .5, 1, 400);
        break;
      case 'mano':
        snd('mano'); await sc.spotlight([this.def(e.k)], { from: sc.tossFrom(e.pid), title: `${e.pid === me ? 'Ikaw' : this.name(e.pid)}: Mano po!`, sub: 'Ligtas kay Nanay!', tone: 'good' });
        sc.mark(e.pid, 'bow', true); sc.nPose('rest soft'); snd('heart');
        sc.floaty('❤️', 20, 10); sc.floaty('💕', 25, 6, 250);
        sc.say(e.pid, 'Mano po, Nay 🙏', 1800); sc.big('MANO PO!');
        sc.nanaySay(pick(['Sige na nga… pero maghugas ka mamaya!', 'Ay, ang galang. Sige, ligtas ka.', 'Hmp. Sa susunod, ha!']));
        await wait(1500); sc.mark(e.pid, 'bow', false);
        sc.$('#nanaySlipper').style.opacity = 0; sc.$('#nFootSlipper').style.opacity = 1;
        break;
      case 'nanayOut': sc.nanayHush(); await sc.nanayLeave(fast); sc.setSkip(false); sc.nanayBusy = false; break;
      case 'throw': {
        await sc.camera(.5, .5, 1, 300); sc.nanaySay('Eto sa\'yo! 😤'); sc.nPose('windup mad'); snd('creak');
        await wait(600); sc.nPose('throw mad'); await sc.throwAt(e.pid);
        const hit = sc.hit(e.pid); snd('tsak'); sc.burst(hit); sc.shake(); sc.mark(e.pid, 'dazed', true); sc.dizzy(e.pid, 2200);
        sc.camera(hit.x / 100, hit.y / 100, 1.14, 110).then(() => sc.camera(.5, .5, 1, 500));
        sc.slipperLand(e.pid); sc.say(e.pid, e.pid === me ? 'ARAY! 😵' : 'ARAY KO PO! 😵', 2500);
        this.pub.order.filter(id => id !== e.pid).slice(0, 2).forEach((id, i) => setTimeout(() => sc.say(id, i ? 'Hahaha! 🤣' : 'Lagot! 😂', 1600), 300 * i));
        await wait(1000); sc.nanaySay('Hmp! 😤', 1300); sc.nPose('dust'); await wait(900);
        sc.nanayHush(); await sc.nanayLeave(fast); await wait(400);
        sc.mark(e.pid, 'dazed', false); sc.setSkip(false); sc.nanayBusy = false;
        live(`${N(e.pid)} natsinelas at out na.`);
        break;
      }
      case 'steal': {
        if (e.pid === me) {
          const g = await this.waitPriv(p => (p.stolen || []).find(x => x.id === e.id));
          if (g) { const d = this.def(g.k); await sc.spotlight([d], { from: sc.tossFrom(e.from), title: `Nakuha mo kay ${this.name(e.from)}: ${d.name}`, sub: e.via === 'favor' ? 'Ibinigay niya sa iyo.' : 'Naagaw mo!', tone: 'good', dest: 'hand' }); break; }
        } else if (e.from === me) {
          const l = await this.waitPriv(p => (p.lost || []).find(x => x.id === e.id));
          if (l) { const d = this.def(l.k); await sc.spotlight([d], { from: { x: 50, y: 110 }, title: `Napunta kay ${this.name(e.pid)}: ${d.name}`, sub: e.via === 'favor' ? 'Ibinigay mo.' : 'Naagaw sa iyo!', tone: 'bad', dest: sc.tossFrom(e.pid) }); break; }
        }
        await sc.pass(e.from, e.pid); sc.plusOne(e.pid); break;
      }
      case 'shuffle': sc.shufflePile(); sc.banner('Hinalo ang pile! 🍧'); await wait(500); break;
      case 'peek': sc.say(e.pid, 'Hmm… 👀', 1400); break;
      case 'attack': if (e.to === me) { snd('turn'); sc.banner(`IKAW: ${e.turns} TURNS!`, 'red'); } else sc.banner(`${this.name(e.to)}: ${e.turns} turns`, 'blue'); await wait(400); break;
      case 'canceled': (this.lastPlayEls || []).forEach(el => { const s = document.createElement('span'); s.className = 'stamp'; s.textContent = 'NA-CANCEL'; el.appendChild(s); }); sc.banner('Na-cancel! ✋', 'red'); sc.say(e.pid, 'Hala! 😩', 1500); await wait(400); break;
      case 'miss': sc.say(e.pid, 'Wala ako niyan! 😜', 1500); break;
      case 'over': await wait(300); this.showOver(e); break;
    }
    this.render();
  }
  async showOver(e) {
    if (this.overShown) return; this.overShown = true;
    const youWin = e.winner === this.me; if (youWin) snd('win');
    const btns = this.isHost ? [{ label: 'Laro ulit (bumalik sa lobby)', value: 'again', cls: 'sun' }, { label: 'Tingnan ang mesa', value: 'stay', cls: 'alt' }]
      : [{ label: 'Sige', value: 'stay', cls: 'sun' }, { label: 'Umalis', value: 'leave', cls: 'alt' }];
    const v = await ask({ title: youWin ? '🎉 Panalo ka!' : `🏆 Panalo si ${esc(this.name(e.winner))}!`,
      html: `<p><b>${e.first === this.me ? 'Ikaw ang unang natsinelas, kaya ikaw ang maghuhugas ng pinggan!' : `${esc(this.name(e.first))} ang unang natsinelas, kaya siya ang maghuhugas ng pinggan!`} 🍽️🧽</b></p>${this.isHost ? '' : '<p class="small">Hinihintay ang host para sa susunod na laro.</p>'}`, buttons: btns });
    if (v === 'again') this.backToLobby(); else if (v === 'leave') this.leave();
  }
  async backToLobby() { this.s = null; await this.net.clearHands(this.id).catch(() => {}); await this.net.updateRoom(this.id, { status: 'lobby' }).catch(() => {}); this.room.status = 'lobby'; this.route(); }
  // ---------------- RENDER ----------------
  tickUI() {
    if (!this.pub || this.room.status === 'lobby') return;
    const p = this.pub, pd = p.pending, el = performance.now() - this.recvAt;
    // Ayoko bar countdown
    if (pd && pd.kind === 'nope') { const left = Math.max(0, pd.msLeft - el), tot = 4500 * (p.speed || 1); $('#nopeFill').style.width = Math.min(100, left / tot * 100) + '%'; }
    // my turn timer
    const tt = $('#turnTimer');
    if (p.phase === 'play' && p.turn === this.me && !pd) { const s = Math.ceil(Math.max(0, p.turnMsLeft - el) / 1000); tt.textContent = s <= 20 ? `⏱ ${s}s` : ''; } else tt.textContent = '';
    const can = this.canAct(); if ($('#drawBtn').disabled === can) this.render();
  }
  render() {
    const p = this.pub; if (!p || !this.scene || this.room.status === 'lobby') return;
    const me = this.me, alive = this.meAlive(), can = this.canAct(), pd = p.pending;
    this.scene.render(p, me, can);
    $('#chips').innerHTML = p.order.map(id => { const x = p.players.find(q => q.id === id); const t = p.turn === id && p.phase === 'play' && x.alive;
      return `<span class="chip ${t ? 'turn' : ''} ${x.alive ? '' : 'out'}">${t ? '▶ ' : ''}${esc(id === me ? 'Ikaw' : x.name)}: ${x.alive ? x.count + ' baraha' : 'out'}${t && p.left > 1 ? ` (${p.left} turns)` : ''}</span>`; }).join('') +
      `<span class="chip">🩴 sa pile: ${p.tsinelasLeft}</span><span class="chip">🂠 ${p.deckCount}</span><button class="histbtn" id="histBtn" aria-label="Kasaysayan ng laro">📜 Kasaysayan</button>`;
    $('#histBtn').onclick = () => ask({ title: '📜 Kasaysayan ng laro', html: `<ol class="hist" reversed>${(this.pub.log || []).slice().reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ol>`, buttons: [{ label: 'Sige', value: 1, cls: 'sun' }] });
    const lg = p.log || []; $('#logVis').innerHTML = lg.slice(-2).map((l, i, a) => i === a.length - 1 ? `<b>${esc(l)}</b>` : esc(l)).join('<br>');
    if (lg.length && lg[lg.length - 1] !== this.lastLog) { this.lastLog = lg[lg.length - 1]; live(this.lastLog); }
    if (p.turn === me && this.lastTurn !== p.turn + ':' + p.left && p.phase === 'play' && alive) snd('turn');
    this.lastTurn = p.turn + ':' + p.left;
    // knowledge
    const K = this.priv?.know || [], kn = $('#know');
    if (alive && K.some(k => k !== '?')) { kn.hidden = false; kn.textContent = 'Alam mo ang top: ' + K.slice(0, 3).map((k, i) => `${i + 1}) ${k === '?' ? '❓' : this.def(k).emo + ' ' + this.def(k).name}`).join('  '); } else kn.hidden = true;
    // hand
    const order = (p.set.cards || []).map(c => c.key);
    const hand = (this.priv?.hand || []).slice().sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
    const cnt = k => hand.filter(c => c.k === k).length;
    if (this.sel && !hand.some(c => c.id === this.sel)) this.sel = null;
    const focusId = document.activeElement?.dataset?.cid;
    $('#hand').innerHTML = alive ? hand.map(c => { const d = this.def(c.k), n = cnt(c.k);
      return `<button class="card ${cardCls(d)}${n >= 2 ? ' pairable' : ''}${this.newIds.has(c.id) && Date.now() - this.newAt < 15000 ? ' isnew' : ''}" data-n="${n}" data-cid="${c.id}" aria-pressed="${this.sel === c.id}" aria-label="${esc(d.name)}${n >= 2 ? `, may ${n} ka` : ''}. ${esc(d.desc || '')}">${cardFace(d)}</button>`; }).join('') : '<p style="margin:8px">Out ka na. Nanonood ka na lang. 👀</p>';
    $('#hand').querySelectorAll('[data-cid]').forEach(b => b.onclick = () => { const id = +b.dataset.cid; this.sel = this.sel === id ? null : id; this.render(); $(`#hand [data-cid="${id}"]`)?.focus(); });
    if (focusId) $(`#hand [data-cid="${focusId}"]`)?.focus();
    $('#handCnt').textContent = hand.length;
    $('#drawBtn').disabled = !can; $('#drawBtn').onclick = () => this.canAct() && this.send({ t: 'draw' });
    // panel
    const panel = $('#panel'), sc = hand.find(c => c.id === this.sel);
    if (!sc) panel.innerHTML = `<p>${p.phase !== 'play' ? 'Tapos na ang laro.' : !alive ? 'Nanonood ka.' : p.turn === me ? (can ? 'Pumili ng baraha, o <b>bumunot</b> para tapusin ang turn.' : 'Sandali lang…') : `Hintayin si ${esc(this.name(p.turn))}…`}</p>`;
    else {
      const d = this.def(sc.k), n = cnt(sc.k), e = d.effect;
      let h = `<p><b>${esc(d.emo || '')} ${esc(d.name)}:</b> ${esc(d.desc || '')}${e === 'mano' ? ' Awtomatiko itong lalabas kapag dumating si Nanay.' : e === 'nope' ? ' Lalabas ang button kapag may naglaro.' : ''}</p>`;
      if (!['mano', 'nope', 'none', 'tsinelas'].includes(e)) h += `<button class="pbtn" data-play="1" ${can ? '' : 'disabled'}>Laruin ${esc(d.emo || '')}</button>`;
      if (n >= 2) h += `<button class="pbtn sun" data-play="2" ${can ? '' : 'disabled'}>Pares 2× (agaw)</button>`;
      if (n >= 3) h += `<button class="pbtn red" data-play="3" ${can ? '' : 'disabled'}>Tatluhan 3× (humingi)</button>`;
      if (e === 'none' && n < 2) h += `<p class="small" style="flex-basis:100%;margin:0">Kailangan mo ng isa pang ${esc(d.name)} para sa Pares.</p>`;
      panel.innerHTML = h + `<button class="pbtn alt" data-unsel>Ibaba</button>`;
      panel.querySelector('[data-unsel]').onclick = () => { this.sel = null; this.render(); };
      panel.querySelectorAll('[data-play]').forEach(b => b.onclick = () => this.playSel(sc.k, +b.dataset.play));
    }
    this.renderPrompts();
  }
  async playSel(k, n) {
    const hand = this.priv.hand.filter(c => c.k === k).slice(0, n).map(c => c.id);
    const d = this.def(k), kind = n === 3 ? 'three' : n === 2 ? 'pair' : d.effect;
    let target, named;
    if (['favor', 'pair', 'three'].includes(kind)) {
      const opps = this.pub.order.filter(id => id !== this.me && this.pub.players.find(p => p.id === id).alive);
      target = opps.length === 1 ? opps[0] : await ask({ title: kind === 'favor' ? '🤲 Kanino hihingi?' : kind === 'pair' ? 'Agawan sino?' : 'Hihingan sino?', html: '<p>Pumili ng manlalaro.</p>',
        buttons: opps.map(id => ({ label: `${esc(this.name(id))} (${this.pub.players.find(p => p.id === id).count})`, value: id })).concat([{ label: 'Huwag na', value: null, cls: 'alt' }]) });
      if (!target) return;
    }
    if (kind === 'three') {
      named = await ask({ title: `Anong baraha ang hihingin kay ${esc(this.name(target))}?`, html: '<p>Kung meron siya, ibibigay niya ang isa.</p>',
        buttons: this.pub.set.cards.filter(c => c.effect !== 'tsinelas').map(c => ({ label: `${esc(c.emo || '')} ${esc(c.name)}`, value: c.key, cls: 'alt' })).concat([{ label: 'Huwag na', value: null, cls: 'red' }]) });
      if (!named) return;
    }
    if (!this.canAct()) return toast('Hindi na puwede ngayon.');
    this.sel = null; this.send({ t: 'play', cards: hand, target, named });
  }
  renderPrompts() {
    const p = this.pub, pd = p.pending, me = this.me, alive = this.meAlive();
    const hasNope = (this.priv?.hand || []).some(c => this.def(c.k).effect === 'nope');
    const lastFxId = (p.fx || []).slice(-1)[0]?.id || 0;
    // Ayoko window
    const bar = $('#nopeBar');
    if (pd && pd.kind === 'nope' && alive && pd.last !== me && !pd.passed.includes(me)) {
      const key = `${pd.actor}|${pd.last}|${pd.canceled}|${pd.label}|${lastFxId}`;
      if (!hasNope) { bar.hidden = true; if (this.passKey !== key) { this.passKey = key; this.send({ t: 'pass' }); } }
      else if (this.passKey === key) bar.hidden = true;
      else {
        bar.hidden = false;
        $('#nopeText').innerHTML = !pd.canceled ? `${esc(pd.actor === me ? 'Ikaw' : this.name(pd.actor))} naglaro ng <b>${esc(pd.label)}</b>${pd.target === me ? ' <b>laban sa iyo</b>' : ''}. Ayoko?` : `In-Ayoko ni ${esc(this.name(pd.last))} ang ${esc(pd.label)}. Ayoko rin?`;
        $('#nopeYes').onclick = () => { this.passKey = key; bar.hidden = true; this.send({ t: 'nope' }); };
        $('#nopeNo').onclick = () => { this.passKey = key; bar.hidden = true; this.send({ t: 'pass' }); };
      }
    } else bar.hidden = true;
    // modal prompts
    let want = null;
    if (pd && pd.kind === 'favor' && pd.to === me) want = 'favor|' + pd.from;
    if (pd && pd.kind === 'mano' && pd.pid === me && this.busyLeft() <= 0) want = 'mano';
    if (pd && pd.kind === 'place' && pd.pid === me && this.busyLeft() <= 0) want = 'place';
    if (want === this.promptKey) return;
    if (this.prompt) { const pr = this.prompt; this.prompt = null; pr.close(undefined); }
    this.promptKey = want; if (!want) return;
    let h;
    if (want.startsWith('favor')) {
      h = modal({ title: `🤲 Pakisuyo ni ${esc(this.name(pd.from))}`, html: '<p>Pumili ng isang baraha na ibibigay.</p>', cardBtns: this.priv.hand.map(c => ({ ...c, def: this.def(c.k) })) });
      h.promise.then(c => { if (c) this.send({ t: 'favor_give', card: c.id }); });
    } else if (want === 'mano') {
      h = modal({ title: 'Nasa gate si Nanay! 😠', html: '<p>Nakaturo siya sa iyo, hawak ang tsinelas. Buti na lang may <b>Mano po</b> ka.</p>', buttons: [{ label: '🙏 Mano po!', value: 1, cls: 'sun' }] });
      h.promise.then(v => { if (v) this.send({ t: 'mano' }); });
    } else {
      const n = p.deckCount, opts = [{ label: 'Sa ibabaw (top)', value: 0 }];
      if (n >= 1) opts.push({ label: 'Pangalawa', value: 1 }); if (n >= 2) opts.push({ label: 'Pangatlo', value: 2 }); if (n >= 1) opts.push({ label: 'Sa ilalim', value: n });
      opts.push({ label: '🎲 Kahit saan', value: -1, cls: 'alt' });
      h = modal({ title: 'Saan mo ibabalik ang tsinelas?', html: `<p>Lihim ito sa iba. May ${n} baraha sa pile.</p>`, buttons: opts });
      h.promise.then(v => { if (v !== undefined) this.send({ t: 'place', pos: v }); });
    }
    this.prompt = h;
  }
}
$('#leaveGame').onclick = () => ROOM && ROOM.leave();
$('#hdrLeave').onclick = () => ROOM && ROOM.leave();

// ---------- boot ----------
(async function boot() {
  applyOpts(); renderAvatars(); $('#myName').value = OPT.name;
  const qs = new URLSearchParams(location.search); if (qs.get('join')) $('#joinCode').value = qs.get('join').toUpperCase().slice(0, 5);
  try { NET = await createNet(); }
  catch (e) { NET = await createLocalNet(); show('home'); $('#homeMsg').textContent = 'Hindi makakonekta sa Supabase: ' + friendly(e) + ' Local test mode muna.'; }
  $('#modeBadge').innerHTML = NET.mode === 'supabase' ? '🟢<span class="mtxt">Online</span>' : '🧪<span class="mtxt">Local test mode</span>';
  $('#modeBadge').setAttribute('title', NET.mode === 'supabase' ? 'Online' : 'Local test mode');
  if (/FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|MicroMessenger/i.test(navigator.userAgent)) {
    $('#homeMsg').textContent = 'Tip: nasa loob ka ng Messenger/Facebook browser. Para siguradong gumana, i-tap ang ⋯ at piliin ang "Open in Safari/Chrome".';
  }
  if (location.hash === '#editor') { show('editor'); openEditor(NET, { modal: ask, toast }); return; }
  let saved = null; try { saved = JSON.parse(sessionStorage.getItem('tn_room') || 'null'); } catch (e) {}
  if (saved && saved.roomId) {
    const net = saved.practice || saved.mode === 'local' ? await createLocalNet() : NET;
    if (saved.mode === net.mode) { try { await enterRoom(net, saved.roomId, { practice: saved.practice }); return; } catch (e) {} }
  }
  show('home');
  if (qs.get('join')) $('#joinPw').focus();
})();
