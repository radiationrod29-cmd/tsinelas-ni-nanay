// POV barrio scene: everyone sits on a banig; your seat is always at the front.
// Characters, Nanay and the yard are original drawings in SVG.
import { AVATARS } from './cards.js';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeImg = u => (typeof u === 'string' && (/^https:\/\//.test(u) || /^data:image\/(png|jpe?g|webp|gif);base64,/.test(u))) ? u : '';

// ---------- card faces ----------
export function cardFace(def) {
  if (!def) return '';
  const img = safeImg(def.img);
  const kind = { tsinelas: 'Lagot', mano: 'Ligtas', attack: 'Atake', skip: 'Skip', favor: 'Favor', shuffle: 'Shuffle', peek: 'Silip', nope: 'Nope', none: 'Combo' }[def.effect] || '';
  return `<span class="band" style="background:${esc(/^#[0-9a-f]{3,8}$/i.test(def.color || '') ? def.color : '#0038a8')}"></span><span class="kind">${kind}</span>` +
    (img ? `<img class="art" src="${esc(img)}" alt="">` : `<span class="emo" aria-hidden="true">${esc(def.emo || '❔')}</span>`) +
    `<span class="nm">${esc(def.name)}</span>`;
}
export const cardCls = def => ({ tsinelas: 'bomb', mano: 'save', nope: 'nope', none: 'food' }[def?.effect] || 'act');

// ---------- characters ----------
const HAIR = '#1d1a16';
function hairFront(h, sh) {
  switch (h) {
    case 'cap': return `<path d="M-13 -61 Q-12 -77 0 -77 Q12 -77 13 -61Z" fill="#ce1126" stroke="#1d1a16" stroke-width="1.5"/><path d="M-17 -61 Q0 -66 17 -61 Q0 -57 -17 -61Z" fill="#9b0d1d" stroke="#1d1a16" stroke-width="1.5"/>`;
    case 'ponytail': return `<ellipse cx="15" cy="-57" rx="5" ry="10" fill="${HAIR}"/><circle cx="12" cy="-65" r="2.6" fill="${sh}"/><path d="M-14 -58 Q-14 -74 0 -74 Q14 -74 14 -58 Q9 -67 0 -66 Q-9 -67 -14 -58Z" fill="${HAIR}"/>`;
    case 'curly': return [[-10, -66], [-5, -72], [3, -73], [10, -67], [-13, -60], [13, -60], [0, -69]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.2" fill="${HAIR}"/>`).join('');
    case 'pigtails': return `<circle cx="-16" cy="-62" r="5.5" fill="${HAIR}"/><circle cx="16" cy="-62" r="5.5" fill="${HAIR}"/><path d="M-20 -66 l4 3 l-4 3z M20 -66 l-4 3 l4 3z" fill="#ce1126"/><path d="M-13 -59 Q-13 -73 0 -73 Q13 -73 13 -59 Q8 -66 0 -65 Q-8 -66 -13 -59Z" fill="${HAIR}"/>`;
    case 'bun': return `<circle cx="0" cy="-75" r="6" fill="${HAIR}"/><path d="M-13 -58 Q-13 -73 0 -73 Q13 -73 13 -58 Q8 -66 0 -65 Q-8 -66 -13 -58Z" fill="${HAIR}"/>`;
    default: return `<path d="M-13 -60 Q-12 -74 0 -74 Q12 -74 13 -60 Q7 -66 0 -65 Q-7 -67 -13 -60Z" fill="${HAIR}"/>`;
  }
}
function hairBack(h, sh) {
  switch (h) {
    case 'cap': return `<path d="M-15 -55 Q-14 -72 0 -72 Q14 -72 15 -55Z" fill="#ce1126" stroke="#1d1a16" stroke-width="1.5"/><path d="M-6 -55 h12 v4 h-12z" fill="#fcd116"/>`;
    case 'ponytail': return `<ellipse cx="0" cy="-36" rx="5" ry="11" fill="${HAIR}"/><circle cx="0" cy="-45" r="3" fill="${sh}"/>`;
    case 'curly': return [[-11, -60], [-4, -66], [5, -66], [12, -59], [-14, -50], [14, -50], [0, -58]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${HAIR}"/>`).join('');
    case 'pigtails': return `<circle cx="-17" cy="-55" r="6" fill="${HAIR}"/><circle cx="17" cy="-55" r="6" fill="${HAIR}"/><path d="M-21 -59 l4 3 l-4 3z M21 -59 l-4 3 l4 3z" fill="#ce1126"/>`;
    case 'bun': return `<circle cx="0" cy="-68" r="7" fill="${HAIR}"/>`;
    default: return '';
  }
}
export function personSVG(avatarId, back) {
  const a = AVATARS[avatarId] || AVATARS[0];
  if (back) return `<g class="body">
    <path d="M-25 2 Q-25 -33 0 -37 Q25 -33 25 2Z" fill="${a.shirt}" stroke="#1d1a16" stroke-width="2"/>
    <path d="M-8 -36 Q0 -31 8 -36" stroke="#fff8" stroke-width="2" fill="none"/>
    <rect x="-5" y="-42" width="10" height="8" fill="${a.skin}"/>
    <g class="head"><ellipse cx="-15" cy="-50" rx="3.2" ry="5" fill="${a.skin}" stroke="#1d1a16" stroke-width="1.2"/><ellipse cx="15" cy="-50" rx="3.2" ry="5" fill="${a.skin}" stroke="#1d1a16" stroke-width="1.2"/>
    <circle cx="0" cy="-53" r="15" fill="${HAIR}"/>${hairBack(a.hair, a.shirt)}</g></g>`;
  return `<ellipse cx="0" cy="0" rx="31" ry="6" fill="rgba(0,0,0,.18)"/><g class="body">
    <path d="M-29 -3 Q-31 -17 -10 -17 L10 -17 Q31 -17 29 -3 Q0 5 -29 -3Z" fill="${a.pants}" stroke="#1d1a16" stroke-width="1.5"/>
    <ellipse cx="-25" cy="-4" rx="5" ry="3" fill="${a.skin}" stroke="#1d1a16" stroke-width="1"/><ellipse cx="25" cy="-4" rx="5" ry="3" fill="${a.skin}" stroke="#1d1a16" stroke-width="1"/>
    <path d="M-17 -14 Q-19 -41 0 -45 Q19 -41 17 -14Z" fill="${a.shirt}" stroke="#1d1a16" stroke-width="2"/>
    <path d="M-5 -44 L0 -39 L5 -44" stroke="#1d1a16" stroke-width="1.3" fill="none"/>
    <path d="M-15 -38 Q-25 -25 -8 -22" stroke="${a.skin}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M15 -38 Q25 -25 8 -22" stroke="${a.skin}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <rect x="-4" y="-49" width="8" height="6" fill="${a.skin}"/>
    <g class="head"><circle cx="0" cy="-58" r="13" fill="${a.skin}" stroke="#1d1a16" stroke-width="2"/>
    <g class="face"><circle cx="-4.5" cy="-58" r="1.7" fill="#1d1a16"/><circle cx="4.5" cy="-58" r="1.7" fill="#1d1a16"/>
    <path d="M-4 -52.5 Q0 -49.5 4 -52.5" stroke="#1d1a16" stroke-width="1.5" fill="none"/>
    <circle cx="-8.5" cy="-54" r="2.2" fill="#ff8fa3" opacity=".55"/><circle cx="8.5" cy="-54" r="2.2" fill="#ff8fa3" opacity=".55"/></g>
    <g class="xeyes" style="opacity:0"><path d="M-7 -60 l4 4 m0 -4 l-4 4 M3 -60 l4 4 m0 -4 l-4 4" stroke="#1d1a16" stroke-width="1.6"/></g>
    ${hairFront(a.hair, a.shirt)}</g></g>`;
}
export function avatarIcon(id) {
  return `<svg viewBox="-20 -82 40 46" width="56" height="56" aria-hidden="true">${personSVG(id, false).replace('<ellipse cx="0" cy="0" rx="31" ry="6" fill="rgba(0,0,0,.18)"/>', '')}</svg>`;
}

// ---------- seat layout (POV) ----------
const LAYOUT = {
  2: [{ x: 200, y: 168, s: .95 }],
  3: [{ x: 108, y: 176, s: .95 }, { x: 292, y: 176, s: .95 }],
  4: [{ x: 46, y: 264, s: 1.1 }, { x: 200, y: 166, s: .92 }, { x: 354, y: 264, s: 1.1 }],
  5: [{ x: 46, y: 264, s: 1.1 }, { x: 142, y: 166, s: .92 }, { x: 258, y: 166, s: .92 }, { x: 354, y: 264, s: 1.1 }],
};
const YOU = { x: 200, y: 352, s: 1.6, back: true };
const pct = (x, y) => ({ x: x / 4, y: y / 3.2 });

// ---------- static scene ----------
const SCENE_SVG = `
<svg viewBox="0 0 400 320" role="img" aria-labelledby="sceneTitle">
<title id="sceneTitle">Barrio na tagpo: magkakalaro na nakaupo sa banig sa sahig, may pader na plywood, sampayan at gate kung saan lumalabas si Nanay.</title>
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#78c4ef"/><stop offset="1" stop-color="#ffe6a0"/></linearGradient>
  <pattern id="ply" width="72" height="180" patternUnits="userSpaceOnUse"><rect width="72" height="180" fill="#cf9f60"/><path d="M8 0 Q14 60 6 120 T10 180 M30 0 Q24 70 34 130 T28 180 M52 0 Q58 50 50 110 T56 180" stroke="#b9874a" stroke-width="1.4" fill="none"/><rect x="70" width="2" height="180" fill="#8a5d2b"/></pattern>
  <pattern id="gi" width="9" height="40" patternUnits="userSpaceOnUse"><rect width="9" height="40" fill="#8e979f"/><rect width="3.5" height="40" fill="#c7ced4"/></pattern>
  <pattern id="flr" width="60" height="30" patternUnits="userSpaceOnUse"><rect width="60" height="30" fill="#bdb3a2"/><path d="M0 29.5H60M30 0V30" stroke="#a89d8b" stroke-width="1"/></pattern>
  <pattern id="duster" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#ff8fb8"/><circle cx="4" cy="4" r="2.2" fill="#fff3a8"/><circle cx="11" cy="10" r="1.8" fill="#fff"/></pattern>
  <pattern id="weave" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="16" height="16" fill="#e9c46a"/><rect width="8" height="8" fill="#d9a441"/><rect x="8" y="8" width="8" height="8" fill="#d9a441"/>
    <path d="M0 4H16M0 12H16" stroke="#c98b2b" stroke-width=".6"/></pattern>
</defs>
<g id="yard" transform="translate(0,-58)">
  <rect y="0" width="400" height="220" fill="url(#sky)"/>
  <g opacity=".5" stroke="#fff6c7" stroke-width="7"><path d="M60 100 L-10 40 M60 100 L60 30 M60 100 L130 40"/></g>
  <circle cx="60" cy="100" r="16" fill="#fcd116" stroke="#e0a800" stroke-width="3"/>
  <rect x="0" y="120" width="110" height="90" fill="#e8dcc0"/>
  <path d="M-4 128 L40 98 L84 128 Z" fill="#a0522d"/>
  <rect x="4" y="128" width="72" height="50" fill="#f2c66d"/>
  <rect x="16" y="140" width="16" height="16" fill="#6fb6d9" stroke="#7a4b20" stroke-width="2"/>
  <rect x="46" y="150" width="16" height="28" fill="#3b2412"/>
  <g id="houseDoor"><rect x="46" y="150" width="16" height="28" fill="#a0522d" stroke="#5b3c1a" stroke-width="1.5"/><circle cx="59" cy="165" r="1.3" fill="#fcd116"/></g>
  <path d="M92 210 Q88 140 98 96" stroke="#8b5a2b" stroke-width="5" fill="none"/>
  <g fill="#2f9e44"><path d="M98 96 Q70 86 58 104 Q78 92 98 98Z"/><path d="M98 96 Q120 80 136 92 Q116 88 98 99Z"/><path d="M98 96 Q96 70 112 62 Q102 78 99 96Z"/></g>
  <g id="nanay" style="opacity:0">
    <g id="nLegL"><rect x="50" y="186" width="6" height="19" fill="#c68b59"/><ellipse cx="52" cy="207" rx="7" ry="3" fill="#2a9d8f" stroke="#1d1a16" stroke-width=".8"/></g>
    <g id="nLegR"><rect x="63" y="186" width="6" height="19" fill="#c68b59"/><ellipse cx="67" cy="207" rx="4.5" ry="2.2" fill="#c68b59" stroke="#1d1a16" stroke-width=".6"/><ellipse id="nFootSlipper" cx="68" cy="207" rx="7" ry="3" fill="#2a9d8f" stroke="#1d1a16" stroke-width=".8" style="opacity:0"/></g>
    <g id="nUpper">
      <path d="M44 120 Q60 112 76 120 L84 192 Q60 198 36 192 Z" fill="url(#duster)" stroke="#1d1a16" stroke-width="2"/>
      <path d="M50 160 h10 v9 h-10z" fill="#ffd1e1" stroke="#1d1a16" stroke-width="1"/>
      <path d="M45 124 Q32 146 44 160" stroke="#c68b59" stroke-width="6" fill="none" stroke-linecap="round"/>
      <circle cx="60" cy="104" r="15" fill="#c68b59" stroke="#1d1a16" stroke-width="2"/>
      <path d="M45 102 Q48 84 60 86 Q74 84 75 102 Q70 92 60 93 Q50 92 45 102Z" fill="#3a2a22"/>
      <circle cx="60" cy="84" r="7" fill="#3a2a22"/>
      <rect x="64" y="86" width="9" height="5" rx="2.5" fill="#ff6fa3" stroke="#1d1a16" stroke-width="1"/><rect x="47" y="88" width="9" height="5" rx="2.5" fill="#6fc3ff" stroke="#1d1a16" stroke-width="1"/>
      <g id="nFaceAngry"><path d="M50 98.5 L57.5 102.5 M70 98.5 L62.5 102.5" stroke="#1d1a16" stroke-width="2.2" stroke-linecap="round"/><circle cx="55" cy="106" r="1.9" fill="#1d1a16"/><circle cx="65" cy="106" r="1.9" fill="#1d1a16"/><path d="M54 114.5 Q60 109.5 66 114.5" stroke="#1d1a16" stroke-width="2" fill="none"/><path d="M71 93 l3 -3 M73 95 l3 -1 M70 91 l0 -3" stroke="#ce1126" stroke-width="1.6" stroke-linecap="round"/></g>
      <g id="nFaceSoft" style="opacity:0"><path d="M52 106 Q55 102.5 58 106 M62 106 Q65 102.5 68 106" stroke="#1d1a16" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M54 110.5 Q60 116.5 66 110.5" stroke="#1d1a16" stroke-width="2" fill="#a83a3a"/><circle cx="50" cy="110" r="3" fill="#ff8fa3" opacity=".75"/><circle cx="70" cy="110" r="3" fill="#ff8fa3" opacity=".75"/></g>
      <g id="nSteam" style="opacity:0"><circle cx="44" cy="86" r="4" fill="#fff" stroke="#1d1a16" stroke-width="1"/><circle cx="39" cy="80" r="3" fill="#fff" stroke="#1d1a16" stroke-width="1"/><circle cx="77" cy="84" r="4" fill="#fff" stroke="#1d1a16" stroke-width="1"/><circle cx="82" cy="78" r="3" fill="#fff" stroke="#1d1a16" stroke-width="1"/></g>
      <g id="nanayArm"><path d="M74 124 Q84 108 86 92" stroke="#c68b59" stroke-width="6" fill="none" stroke-linecap="round"/><g id="nanaySlipper"><ellipse cx="88" cy="80" rx="6" ry="13" fill="#2a9d8f" stroke="#1d1a16" stroke-width="2" transform="rotate(18 88 80)"/><path d="M84 78 Q89 72 93 80" stroke="#fff" stroke-width="2" fill="none"/></g></g>
    </g>
  </g>
  <rect x="6" y="64" width="14" height="148" fill="#c9c1b3" stroke="#1d1a16" stroke-width="2"/><rect x="100" y="64" width="14" height="148" fill="#c9c1b3" stroke="#1d1a16" stroke-width="2"/>
  <rect x="4" y="58" width="18" height="8" fill="#a39a8b"/><rect x="98" y="58" width="18" height="8" fill="#a39a8b"/>
  <g id="gateDoor"><rect x="21" y="78" width="78" height="130" fill="rgba(61,74,87,.05)" stroke="#2f3a45" stroke-width="4"/>
    <g stroke="#2f3a45" stroke-width="2.5"><path d="M30 78V208M39 78V208M48 78V208M57 78V208M66 78V208M75 78V208M84 78V208M93 78V208M21 140H99"/></g>
    <g fill="#2f3a45"><path d="M28 78 L30 70 L32 78Z M46 78 L48 70 L50 78Z M64 78 L66 70 L68 78Z M82 78 L84 70 L86 78Z"/></g><circle cx="92" cy="146" r="3" fill="#e0a800"/></g>
  <rect x="114" y="30" width="286" height="180" fill="url(#ply)"/>
  <polygon points="104,0 400,0 400,62 104,74" fill="url(#gi)" stroke="#5f666c" stroke-width="2"/>
  <path d="M114 86 Q256 104 400 84" stroke="#444" stroke-width="1.5" fill="none"/>
  <g stroke="#1d1a16" stroke-width="1.5">
    <path d="M168 92 L160 98 L164 104 L168 102 L168 122 L186 122 L186 102 L190 104 L194 98 L186 92 Q177 98 168 92Z" fill="#fcd116"/>
    <path d="M214 96 L236 96 L236 106 L230 118 L225 108 L220 118 L214 106Z" fill="#0038a8"/>
    <rect x="252" y="95" width="18" height="30" fill="#fff"/>
    <path d="M318 92 L312 97 L315 102 L318 101 L318 116 L332 116 L332 101 L335 102 L338 97 L332 92 Q325 97 318 92Z" fill="#e76f51"/>
    <rect x="128" y="132" width="34" height="44" fill="#ce1126"/><rect x="300" y="128" width="46" height="36" fill="#fffdf2"/><rect x="300" y="128" width="46" height="9" fill="#0038a8"/>
    <rect x="356" y="140" width="30" height="38" fill="#2a9d8f"/><circle cx="371" cy="154" r="7" fill="#fcd116" stroke-width="1"/>
  </g>
</g>
<rect y="150" width="400" height="170" fill="url(#flr)"/><rect y="148" width="400" height="4" fill="#8f8574"/>
<!-- banig -->
<polygon points="114,174 286,174 330,294 70,294" fill="url(#weave)" stroke="#9c6b1e" stroke-width="3"/>
<polygon points="124,180 276,180 316,288 84,288" fill="none" stroke="#c0392b" stroke-width="3"/>
<polygon points="132,186 268,186 304,282 96,282" fill="none" stroke="#2a9d8f" stroke-width="2"/>
<g stroke="#c98b2b" stroke-width="2" stroke-linecap="round"><path d="M70 294 l-4 6 M90 294 l-2 6 M110 294 l-1 6 M310 294 l2 6 M330 294 l4 6"/></g>
<!-- floor props -->
<g stroke="#1d1a16" stroke-width="1.5"><ellipse cx="20" cy="304" rx="7" ry="14" fill="#3a86ff" transform="rotate(-24 20 304)"/><ellipse cx="38" cy="310" rx="7" ry="14" fill="#ff6fa3" transform="rotate(14 38 310)"/>
<path d="M370 250 L376 250 L376 255 Q381 260 381 268 L381 286 Q373 290 365 286 L365 268 Q365 260 370 255Z" fill="#ff7f27" opacity=".92"/><rect x="369" y="246" width="8" height="5" fill="#ce1126"/></g>
<g id="seats"></g>
</svg>`;

// ---------- motion helpers ----------
export const motion = { reduce: false, speed: 1, skipping: false };
const RM = () => motion.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
const pend = new Set();
export const wait = ms => new Promise(r => { if (motion.skipping) return r(); const o = { r }; o.t = setTimeout(() => { pend.delete(o); r(); }, RM() ? Math.min(ms, 250) : ms * motion.speed); pend.add(o); });
async function anim(el, frames, o = {}) {
  const last = frames[frames.length - 1];
  const commit = () => { for (const k in last) if (k !== 'offset' && k !== 'easing') el.style[k] = last[k]; };
  if (RM() || motion.skipping || !el.animate) { commit(); return; }
  const a = el.animate(frames, { ...o, duration: (o.duration || 300) * motion.speed, fill: 'forwards' });
  try { await a.finished; } catch (e) {}
  commit(); try { a.cancel(); } catch (e) {}
}

// ---------- Scene class ----------
export class Scene {
  constructor(root, sound) {
    this.root = root; this.snd = sound || (() => {});
    root.innerHTML = `<div class="cam">${SCENE_SVG}<div class="ov">
      <div class="turnFlag" aria-hidden="true"></div>
      <button class="gateBtn" aria-label="Gate ni Nanay: ilang baraha pa sa pile?"></button>
      <div class="fans" aria-hidden="true"></div>
      <button class="pileBtn" aria-label="Draw pile"><span class="stack back"></span><span class="cnt">0</span></button>
      <div class="bub nanayBub" aria-hidden="true"></div><div class="bubs" aria-hidden="true"></div>
      <div class="flyer" aria-hidden="true">🩴</div><div class="big" aria-hidden="true"></div>
    </div></div><button class="skipBtn pbtn alt" hidden>⏭ Laktawan</button>`;
    this.cam = root.querySelector('.cam'); this.ov = root.querySelector('.ov');
    this.svg = root.querySelector('svg'); this.seatsG = root.querySelector('#seats');
    this.camT = 'translate(0%,0%) scale(1)'; this.tossed = []; this.props = []; this.slots = {}; this.def = {};
    this.queue = Promise.resolve(); this.nanayBusy = false;
    root.querySelector('.skipBtn').onclick = () => this.skip();
  }
  $(s) { return this.root.querySelector(s); }
  // ---- seating from my POV ----
  layout(order, players, myId, defs) {
    this.def = defs || this.def;
    const n = order.length, mi = Math.max(0, order.indexOf(myId));
    const rel = order.map((_, k) => order[(mi + k) % n]);
    const L = LAYOUT[n] || LAYOUT[2];
    this.slots = {};
    rel.forEach((pid, k) => { this.slots[pid] = k === 0 ? { ...YOU, me: true } : L[k - 1]; });
    const P = id => players.find(p => p.id === id);
    const items = rel.map(pid => ({ pid, sl: this.slots[pid], p: P(pid) })).sort((a, b) => a.sl.y - b.sl.y);
    this.seatsG.innerHTML = items.map(({ pid, sl, p }) => `<g class="seat" data-pid="${esc(pid)}" transform="translate(${sl.x},${sl.y}) scale(${sl.s})">${personSVG(p?.avatar ?? 0, !!sl.back)}</g>`).join('');
    this.myId = myId;
  }
  seatEl(pid) { return this.seatsG.querySelector(`.seat[data-pid="${CSS.escape(pid)}"] .body`); }
  hit(pid) { const s = this.slots[pid]; if (!s) return pct(200, 200); return pct(s.x, s.y - (s.back ? 52 : 58) * s.s); }
  tossFrom(pid) { const s = this.slots[pid]; if (!s) return pct(200, 330); return s.back ? pct(200, 330) : pct(s.x, s.y - 26 * s.s); }
  // ---- per-render overlay (fans, tags, flag, pile) ----
  render(st, myId, canDraw) {
    const ov = this.ov;
    this.$('.pileBtn .cnt').textContent = st.deckCount;
    const pb = this.$('.pileBtn'); pb.disabled = !canDraw; pb.classList.toggle('go', canDraw);
    pb.setAttribute('aria-label', `Draw pile, ${st.deckCount} baraha.${canDraw ? ' Tap para bumunot.' : ''}`);
    const fans = this.$('.fans'); fans.innerHTML = '';
    st.order.forEach(pid => {
      const sl = this.slots[pid], p = st.players.find(x => x.id === pid); if (!sl || !p) return;
      const g = this.seatsG.querySelector(`.seat[data-pid="${CSS.escape(pid)}"]`); if (g) g.classList.toggle('outp', !p.alive);
      const isTurn = st.turn === pid && st.phase === 'play';
      if (sl.me) return;
      const n = p.alive ? Math.min(p.count, 8) : 0, c = pct(sl.x, sl.y - 24 * sl.s), t = pct(sl.x, sl.y + 2);
      const d = document.createElement('div'); d.className = 'fan'; d.style.left = c.x + '%'; d.style.top = c.y + '%';
      d.innerHTML = Array.from({ length: n }, (_, k) => `<div class="mini back" style="transform:rotate(${(k - (n - 1) / 2) * 9}deg)"></div>`).join('');
      fans.appendChild(d);
      const tg = document.createElement('div'); tg.className = 'tag' + (!p.alive ? ' out' : isTurn ? ' turn' : '');
      tg.style.left = t.x + '%'; tg.style.top = t.y + '%';
      tg.textContent = p.alive ? `${p.name} ×${p.count}` : `${p.name} · OUT`;
      fans.appendChild(tg);
    });
    const tf = this.$('.turnFlag'), cur = st.players.find(p => p.id === st.turn);
    tf.textContent = st.phase !== 'play' ? 'Tapos ang laro' : st.turn === myId ? `Turn mo${st.left > 1 ? ` (${st.left} turns)` : ''}` : `Turn ni ${cur?.name || '?'}${st.left > 1 ? ` (${st.left})` : ''}`;
    tf.classList.toggle('you', st.turn === myId);
  }
  // ---- bubbles ----
  say(pid, text, ms = 1800) {
    if (!this.slots[pid]) return;
    const sl = this.slots[pid], key = 'b-' + pid; let el = this.ov.querySelector(`.bub[data-k="${CSS.escape(key)}"]`);
    if (!el) { el = document.createElement('div'); el.className = 'bub'; el.dataset.k = key; this.$('.bubs').appendChild(el); }
    const a = sl.back ? pct(sl.x - 60, 250) : pct(sl.x, sl.y - 76 * sl.s);
    el.style.left = a.x + '%'; el.style.top = a.y + '%';
    el.style.setProperty('--ax', sl.x < 110 ? '-12%' : sl.x > 290 ? '-88%' : '-50%');
    el.textContent = text; el.classList.add('on'); clearTimeout(el._t); if (ms) el._t = setTimeout(() => el.classList.remove('on'), ms * motion.speed);
  }
  nanaySay(text, ms = 0, shout = false) { const b = this.$('.nanayBub'); b.textContent = text; b.classList.toggle('shout', shout); b.classList.add('on'); clearTimeout(b._t); if (ms) b._t = setTimeout(() => b.classList.remove('on'), ms); }
  nanayHush() { this.$('.nanayBub').classList.remove('on', 'shout'); }
  hideBubs() { this.ov.querySelectorAll('.bub').forEach(b => b.classList.remove('on')); }
  big(text) { const b = this.$('.big'); b.textContent = text; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
  shake() { if (RM()) return; this.root.classList.remove('shake'); void this.root.offsetWidth; this.root.classList.add('shake'); }
  camera(fx, fy, s, ms = 500) {
    if (RM() || s === 1) { fx = .5; fy = .5; }
    const min = (1 - s) * 100, cl = v => Math.min(0, Math.max(min, v));
    const to = `translate(${cl((.5 - fx * s) * 100)}%,${cl((.5 - fy * s) * 100)}%) scale(${s})`;
    if (RM()) { this.camT = 'translate(0%,0%) scale(1)'; this.cam.style.transform = this.camT; return Promise.resolve(); }
    const from = this.camT; this.camT = to;
    return anim(this.cam, [{ transform: from }, { transform: to }], { duration: ms, easing: 'cubic-bezier(.3,.8,.3,1)' });
  }
  skip() {
    motion.skipping = true; pend.forEach(o => { clearTimeout(o.t); o.r(); }); pend.clear();
    this.root.getAnimations({ subtree: true }).forEach(a => { try { if (a.effect && a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) {} });
  }
  setSkip(on) { this.$('.skipBtn').hidden = !on; if (!on) motion.skipping = false; }
  // ---- cards in flight ----
  async toss(pid, def, n = 1) {
    for (let i = 0; i < n; i++) {
      this.snd('toss');
      const el = document.createElement('div'); el.className = 'card tcard ' + cardCls(def); el.innerHTML = cardFace(def);
      const tx = 54 + Math.random() * 12, ty = 64 + Math.random() * 10, rot = Math.random() * 60 - 30, f = this.tossFrom(pid);
      el.style.left = tx + '%'; el.style.top = ty + '%'; el.style.transform = `translate(-50%,-50%) rotate(${rot}deg)`;
      this.ov.insertBefore(el, this.$('.nanayBub')); this.tossed.push(el); if (this.tossed.length > 10) this.tossed.shift().remove();
      const me = this.slots[pid]?.me;
      await anim(el, [
        { left: f.x + '%', top: f.y + '%', transform: `translate(-50%,-50%) rotate(${me ? -200 : 180}deg) scale(${me ? 1.3 : .6})` },
        { left: tx + '%', top: ty + '%', transform: `translate(-50%,-50%) rotate(${rot}deg) scale(1)` }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
    }
  }
  async draw(pid) {
    this.snd('draw'); if (RM()) return wait(120);
    const el = document.createElement('div'); el.className = 'tcard back'; this.ov.appendChild(el);
    const to = this.tossFrom(pid), me = this.slots[pid]?.me;
    await anim(el, [{ left: '44.5%', top: '71%', transform: 'translate(-50%,-50%) rotate(0)' },
      { left: to.x + '%', top: (me ? 112 : to.y) + '%', transform: `translate(-50%,-50%) rotate(${me ? -20 : 20}deg) scale(${me ? 1.3 : .5})` }], { duration: 420, easing: 'ease-in' });
    el.remove();
  }
  async pass(from, to) {
    if (RM()) return;
    const el = document.createElement('div'); el.className = 'tcard back'; this.ov.appendChild(el);
    const a = this.tossFrom(from), b = this.tossFrom(to);
    await anim(el, [{ left: a.x + '%', top: a.y + '%', transform: 'translate(-50%,-50%) scale(.6)' }, { left: b.x + '%', top: b.y + '%', transform: 'translate(-50%,-50%) rotate(360deg) scale(.6)' }], { duration: 500 });
    el.remove();
  }
  shufflePile() { if (!RM()) this.$('.pileBtn').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-14deg)' }, { transform: 'rotate(14deg)' }, { transform: 'rotate(0)' }], { duration: 450 }); this.snd('draw'); }
  clearTable() { this.tossed.splice(0).forEach(e => e.remove()); this.props.splice(0).forEach(e => e.remove()); this.nanayReset(); this.gate(false); this.hideBubs(); this.nanayHush(); this.camera(.5, .5, 1, 1); this.seatsG.querySelectorAll('.body').forEach(b => b.classList.remove('bow', 'dazed')); }
  // ---- Nanay ----
  gate(open) { this.$('#gateDoor').classList.toggle('open', open); if (open) this.snd('gate'); }
  nPose(cls) { const n = this.$('#nanay'); n.classList.remove('walk', 'angry', 'point', 'windup', 'throw', 'rest', 'dust', 'mad', 'soft'); cls.split(' ').filter(Boolean).forEach(c => n.classList.add(c)); }
  nanayReset() { const n = this.$('#nanay'); this.nPose(''); n.getAnimations().forEach(a => a.cancel()); n.style.opacity = 0; n.style.transform = tfm(T_GATE); this.$('#nanaySlipper').style.opacity = 1; this.$('#nFootSlipper').style.opacity = 0; this.$('#houseDoor').classList.remove('open'); }
  async nanayEnter(fast) {
    const n = this.$('#nanay');
    if (fast || RM()) { this.gate(true); this.snd('sting'); this.nPose('angry mad'); await anim(n, [{ opacity: 0, transform: 'translate(0px,30px) scale(1,1)' }, { opacity: 1, transform: tfm(T_GATE) }], { duration: 320 }); return; }
    this.snd('sting'); this.$('#houseDoor').classList.add('open'); this.nanaySay('ANAK!!!', 0, true);
    this.camera(.16, .3, 1.35, 650); await wait(800); this.nanayHush();
    n.style.transform = tfm(T_DOOR); n.style.opacity = 1; this.nPose('walk angry');
    const steps = setInterval(() => this.snd('step'), 170 * motion.speed); const g = setTimeout(() => this.gate(true), 780 * motion.speed);
    try { await anim(n, walkFrames(T_DOOR, T_GATE), { duration: 1150, easing: 'ease-in' }); } finally { clearInterval(steps); }
    clearTimeout(g); this.gate(true); this.$('#houseDoor').classList.remove('open'); this.nPose('angry mad');
  }
  async nanayLeave(fast) {
    const n = this.$('#nanay'); this.nPose('walk');
    if (fast || RM()) { await anim(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 }); this.gate(false); this.nanayReset(); return; }
    this.$('#houseDoor').classList.add('open');
    const steps = setInterval(() => this.snd('step'), 190 * motion.speed); const g = setTimeout(() => this.gate(false), 650 * motion.speed);
    try { await anim(n, walkFrames(T_GATE, T_DOOR, true), { duration: 1050, easing: 'ease-out' }); } finally { clearInterval(steps); }
    await anim(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 180 }); clearTimeout(g); this.gate(false); this.nanayReset();
  }
  async throwAt(pid) {
    const to = this.hit(pid), from = { x: 22, y: 7 }, D = 650;
    this.$('#nanaySlipper').style.opacity = 0;
    const frames = [{ left: from.x + '%', top: from.y + '%', transform: 'translate(-50%,-50%) rotate(0deg) scale(.6)' },
      { left: (from.x + to.x) / 2 + '%', top: '1%', transform: 'translate(-50%,-50%) rotate(540deg) scale(1.1)', offset: .45 },
      { left: to.x + '%', top: to.y + '%', transform: 'translate(-50%,-50%) rotate(1080deg) scale(1.35)' }];
    if (!RM() && !motion.skipping) for (let k = 1; k <= 4; k++) {
      const tr = document.createElement('div'); tr.className = 'trail'; tr.textContent = '🩴'; tr.style.opacity = 0; this.ov.appendChild(tr);
      tr.animate(frames.map(f => ({ ...f, opacity: .55 - k * .11 })), { duration: D * motion.speed, delay: k * 38 * motion.speed, easing: 'ease-in' }).finished.then(() => tr.remove(), () => tr.remove());
    }
    this.snd('whoosh'); const f = this.$('.flyer'); f.style.opacity = 1;
    await anim(f, frames, { duration: D, easing: 'ease-in' }); f.style.opacity = 0;
  }
  burst(p, text = 'TSAK!') {
    const b = document.createElement('div'); b.className = 'burst'; b.style.left = p.x + '%'; b.style.top = p.y + '%';
    b.innerHTML = `<svg viewBox="-50 -50 100 100"><polygon points="${starPts(14, 48, 27)}" fill="#fcd116" stroke="#1d1a16" stroke-width="3"/><polygon points="${starPts(14, 31, 18)}" fill="#ce1126"/><text y="7" text-anchor="middle" font-size="19" font-weight="800" fill="#fff" stroke="#1d1a16" stroke-width="1.2" paint-order="stroke" font-family="'Baloo 2',sans-serif">${esc(text)}</text></svg>`;
    this.ov.appendChild(b);
    if (RM()) { b.style.transform = 'translate(-50%,-50%)'; setTimeout(() => b.remove(), 1000); return; }
    anim(b, [{ transform: 'translate(-50%,-50%) scale(0) rotate(-25deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.2) rotate(5deg)', opacity: 1, offset: .22 }, { transform: 'translate(-50%,-50%) scale(1) rotate(0deg)', opacity: 1, offset: .7 }, { transform: 'translate(-50%,-50%) scale(1.06)', opacity: 0 }], { duration: 1150 }).then(() => b.remove());
  }
  dizzy(pid, ms = 2000) {
    const p = this.hit(pid), d = document.createElement('div'); d.className = 'dizzy'; d.style.left = p.x + '%'; d.style.top = (p.y - 7) + '%';
    d.innerHTML = '<div class="orb"><span style="left:-4%;top:40%">⭐</span><span style="right:-4%;top:40%">⭐</span><span style="left:42%;top:-8%">✨</span><span style="left:42%;bottom:-8%">⭐</span></div>';
    this.ov.appendChild(d); setTimeout(() => d.remove(), RM() ? 900 : ms * motion.speed);
  }
  async slipperLand(pid) {
    const p = this.hit(pid), end = { x: Math.min(95, p.x + 7), y: Math.min(95, p.y + 14) };
    const s = document.createElement('div'); s.className = 'prop'; s.textContent = '🩴'; this.ov.insertBefore(s, this.$('.nanayBub')); this.props.push(s);
    await anim(s, [{ left: p.x + '%', top: p.y + '%', transform: 'translate(-50%,-50%) rotate(0deg)' }, { left: (p.x + end.x) / 2 + '%', top: (p.y - 9) + '%', transform: 'translate(-50%,-50%) rotate(200deg)', offset: .4 }, { left: end.x + '%', top: end.y + '%', transform: 'translate(-50%,-50%) rotate(380deg)' }], { duration: 560, easing: 'ease-out' });
  }
  floaty(e, x, y, delay = 0) {
    setTimeout(() => {
      const h = document.createElement('div'); h.className = 'floaty'; h.textContent = e; h.style.left = x + '%'; h.style.top = y + '%'; this.ov.appendChild(h);
      if (RM()) { setTimeout(() => h.remove(), 900); return; }
      anim(h, [{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-150%) scale(1.15)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-330%) scale(1)', opacity: 0 }], { duration: 1300 }).then(() => h.remove());
    }, delay * motion.speed);
  }
  // Big centre card: who played what (or what you drew / got). cards = array of card defs.
  async spotlight(cards, { from, title = '', sub = '', tone = '', dest = 'table', stamp = '' } = {}) {
    const el = document.createElement('div'); el.className = 'spot ' + tone;
    const n = cards.length;
    el.innerHTML = `<div class="spot-cards">${cards.map((d, i) => `<div class="card spotcard ${cardCls(d)}" style="--r:${(i - (n - 1) / 2) * 10}deg;--x:${(i - (n - 1) / 2) * 30}%">${cardFace(d)}</div>`).join('')}${stamp ? `<span class="stamp">${esc(stamp)}</span>` : ''}</div>` +
      (title || sub ? `<div class="spot-cap">${title ? `<b>${esc(title)}</b>` : ''}${sub ? `<span>${esc(sub)}</span>` : ''}</div>` : '');
    this.ov.appendChild(el);
    const f = from || { x: 50, y: 110 };
    await anim(el, [{ left: f.x + '%', top: f.y + '%', transform: 'translate(-50%,-50%) scale(.25)', opacity: 0 },
      { left: '50%', top: '44%', transform: 'translate(-50%,-50%) scale(1.08)', opacity: 1, offset: .75 },
      { left: '50%', top: '44%', transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    await wait(1150);
    if (dest === 'table') {
      const tx = 54 + Math.random() * 12, ty = 64 + Math.random() * 10;
      await anim(el, [{ left: '50%', top: '44%', transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { left: tx + '%', top: ty + '%', transform: 'translate(-50%,-50%) scale(.45)', opacity: .2 }], { duration: 320, easing: 'ease-in' });
      el.remove();
      const placed = cards.map(d => this.placeOnTable(d, tx, ty));
      this.snd('toss');
      return placed;
    } else if (dest === 'hand') {
      await anim(el, [{ left: '50%', top: '44%', transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { left: '50%', top: '118%', transform: 'translate(-50%,-50%) scale(.6)', opacity: .3 }], { duration: 360, easing: 'ease-in' });
      el.remove();
    } else if (dest && dest.x != null) {
      await anim(el, [{ left: '50%', top: '44%', transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { left: dest.x + '%', top: dest.y + '%', transform: 'translate(-50%,-50%) scale(.3)', opacity: .2 }], { duration: 380, easing: 'ease-in' });
      el.remove();
    } else { await anim(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 220 }); el.remove(); }
  }
  placeOnTable(def, tx, ty) {
    const el = document.createElement('div'); el.className = 'card tcard ' + cardCls(def); el.innerHTML = cardFace(def);
    const x = tx + (Math.random() * 4 - 2), y = ty + (Math.random() * 4 - 2), rot = Math.random() * 60 - 30;
    el.style.left = x + '%'; el.style.top = y + '%'; el.style.transform = `translate(-50%,-50%) rotate(${rot}deg)`;
    this.ov.insertBefore(el, this.$('.nanayBub')); this.tossed.push(el); if (this.tossed.length > 10) this.tossed.shift().remove();
    return el;
  }
  stampLast(text) {
    const el = this.tossed[this.tossed.length - 1]; if (!el) return;
    el.querySelector('.stamp')?.remove();
    const s = document.createElement('span'); s.className = 'stamp'; s.textContent = text; el.appendChild(s);
  }
  banner(text, tone = '') {
    const b = document.createElement('div'); b.className = 'banner ' + tone; b.textContent = text; this.ov.appendChild(b);
    if (RM()) { setTimeout(() => b.remove(), 1600); return; }
    anim(b, [{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.08)', opacity: 1, offset: .15 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .85 }, { transform: 'translate(-50%,-50%) scale(.95)', opacity: 0 }], { duration: 1700 }).then(() => b.remove());
  }
  plusOne(pid, text = '+1') {
    const p = this.tossFrom(pid), d = document.createElement('div'); d.className = 'plus'; d.textContent = text;
    d.style.left = p.x + '%'; d.style.top = p.y + '%'; this.ov.appendChild(d);
    if (RM()) { setTimeout(() => d.remove(), 900); return; }
    anim(d, [{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: 'translate(-50%,-220%)', opacity: 0 }], { duration: 1100 }).then(() => d.remove());
  }
  mark(pid, cls, on) { const b = this.seatEl(pid); if (b) b.classList.toggle(cls, on); }
}
const T_DOOR = [-6, -29, .28], T_GATE = [0, 0, 1];
const tfm = (p, flip) => `translate(${p[0]}px,${p[1]}px) scale(${flip ? -p[2] : p[2]},${p[2]})`;
function walkFrames(a, b, flip) { const f = [], N = 10; for (let k = 0; k <= N; k++) { const t = k / N, s = a[2] + (b[2] - a[2]) * t; f.push({ transform: tfm([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - (k % 2 ? 3 * s : 0), s], flip) }); } return f; }
function starPts(n, R, r) { const p = []; for (let k = 0; k < n * 2; k++) { const a = Math.PI * k / n - Math.PI / 2, rr = k % 2 ? r : R; p.push((Math.cos(a) * rr).toFixed(1) + ',' + (Math.sin(a) * rr).toFixed(1)); } return p.join(' '); }
