// Card sets. A set is { id, name, cards:[{key,effect,name,emo,img,desc,count,color}] }.
// Effects the engine understands. The editor lets you restyle cards and pick one of these.
export const EFFECTS = {
  tsinelas: { label: 'Tsinelas (bomb)', fixed: true, help: 'Out ka kapag nabunot mo ito at wala kang pang-ligtas. Bilang: awtomatiko (manlalaro − 1).' },
  mano:     { label: 'Mano po (ligtas)', fixed: true, help: 'Ililigtas ka sa tsinelas. Bilang: awtomatiko (1 bawat isa + ekstra).' },
  attack:   { label: 'Atake', help: 'Tapos ang turn nang hindi bumubunot. Ang susunod: 2 turns (o natitira + 2 kung inatake ka).' },
  skip:     { label: 'Skip', help: 'Tapusin ang isang turn nang hindi bumubunot.' },
  favor:    { label: 'Favor', help: 'Pumili ng manlalaro; siya ang pipili ng ibibigay sa iyo.' },
  shuffle:  { label: 'Shuffle', help: 'Haluin ang draw pile.' },
  peek:     { label: 'Silip (top 3)', help: 'Lihim na tingnan ang top 3 ng pile.' },
  nope:     { label: 'Nope', help: 'I-cancel ang barahang kakalaro. Puwedeng i-nope ang nope.' },
  none:     { label: 'Walang epekto (pang-combo)', help: 'Gamitin lang sa Pares (2) o Tatluhan (3).' },
};

export const DEFAULT_SET = {
  id: 'default',
  name: 'Tsinelas ni Nanay (orihinal)',
  builtin: true,
  cards: [
    { key: 'tsinelas', effect: 'tsinelas', name: 'Tsinelas ni Nanay', emo: '🩴', color: '#ce1126', desc: 'Kapag nabunot mo ito, tatamaan ka ni Nanay at out ka na, maliban kung may Mano po ka.' },
    { key: 'mano', effect: 'mano', name: 'Mano po', emo: '🙏', color: '#e0a800', desc: 'Ililigtas ka kay Nanay. Ikaw ang lihim na magbabalik ng tsinelas sa pile.' },
    { key: 'utos', effect: 'attack', name: 'Utos ni Nanay', emo: '📢', color: '#0038a8', count: 4, desc: 'Tapos ang turn mo nang hindi bumubunot. Ang susunod, 2 turns.' },
    { key: 'takas', effect: 'skip', name: 'Takas', emo: '🏃', color: '#0038a8', count: 4, desc: 'Tapusin ang isang turn nang hindi bumubunot.' },
    { key: 'pakisuyo', effect: 'favor', name: 'Pakisuyo', emo: '🤲', color: '#0038a8', count: 4, desc: 'Pumili ng manlalaro. Siya ang pipili ng ibibigay sa iyo.' },
    { key: 'halo', effect: 'shuffle', name: 'Halo-halo', emo: '🍧', color: '#0038a8', count: 4, desc: 'Haluin ang draw pile.' },
    { key: 'tsismis', effect: 'peek', name: 'Tsismis', emo: '👀', color: '#0038a8', count: 5, desc: 'Lihim na silipin ang top 3 ng pile.' },
    { key: 'ayoko', effect: 'nope', name: 'Ayoko!', emo: '✋', color: '#7b2cbf', count: 5, desc: 'I-cancel ang barahang kakalaro lang, kahit hindi mo turn.' },
    { key: 'pandesal', effect: 'none', name: 'Pandesal', emo: '🥖', color: '#e67e22', count: 4, desc: 'Pang-Pares o Tatluhan.' },
    { key: 'adobo', effect: 'none', name: 'Adobo', emo: '🍲', color: '#e67e22', count: 4, desc: 'Pang-Pares o Tatluhan.' },
    { key: 'lechon', effect: 'none', name: 'Lechon', emo: '🐷', color: '#e67e22', count: 4, desc: 'Pang-Pares o Tatluhan.' },
    { key: 'balut', effect: 'none', name: 'Balut', emo: '🥚', color: '#e67e22', count: 4, desc: 'Pang-Pares o Tatluhan.' },
    { key: 'kakanin', effect: 'none', name: 'Kakanin', emo: '🍡', color: '#e67e22', count: 4, desc: 'Pang-Pares o Tatluhan.' },
  ],
};

export function cloneSet(set) { return JSON.parse(JSON.stringify(set)); }

// Check a set is playable; returns a list of problems (empty = ok).
export function validateSet(set) {
  const errs = [];
  if (!set || !Array.isArray(set.cards)) return ['Walang baraha.'];
  const keys = new Set();
  for (const c of set.cards) {
    if (!c.key || !/^[a-z0-9_-]{1,24}$/.test(c.key)) errs.push(`Maling key: "${c.key}"`);
    if (keys.has(c.key)) errs.push(`Dobleng key: ${c.key}`);
    keys.add(c.key);
    if (!EFFECTS[c.effect]) errs.push(`${c.name || c.key}: hindi kilalang epekto`);
    if (!c.name || !String(c.name).trim()) errs.push(`${c.key}: walang pangalan`);
    if (!EFFECTS[c.effect]?.fixed) {
      const n = Number(c.count);
      if (!Number.isInteger(n) || n < 0 || n > 12) errs.push(`${c.name}: bilang dapat 0–12`);
    }
  }
  if (set.cards.filter(c => c.effect === 'tsinelas').length !== 1) errs.push('Kailangan ng eksaktong 1 Tsinelas na baraha.');
  if (set.cards.filter(c => c.effect === 'mano').length !== 1) errs.push('Kailangan ng eksaktong 1 Mano po na baraha.');
  const pool = set.cards.filter(c => !EFFECTS[c.effect]?.fixed).reduce((a, c) => a + (Number(c.count) || 0), 0);
  if (pool < 36) errs.push(`Kulang ang baraha: ${pool}. Kailangan ng hindi bababa sa 36 (para sa 5 manlalaro × 7).`);
  if (pool > 90) errs.push(`Sobra ang baraha: ${pool} (max 90).`);
  return errs;
}

export const AVATARS = [
  { id: 0, label: 'Kuya cap',   hair: 'cap',      shirt: '#f39c12', skin: '#b9784a', pants: '#3d405b' },
  { id: 1, label: 'Ate ponytail', hair: 'ponytail', shirt: '#e63946', skin: '#e0ac69', pants: '#264653' },
  { id: 2, label: 'Tito kulot', hair: 'curly',    shirt: '#2a9d8f', skin: '#8d5a3b', pants: '#6c584c' },
  { id: 3, label: 'Bunso pigtails', hair: 'pigtails', shirt: '#fcd116', skin: '#c68b59', pants: '#3a86ff' },
  { id: 4, label: 'Pinsan maikli', hair: 'short',   shirt: '#3a86ff', skin: '#c68b59', pants: '#333333' },
  { id: 5, label: 'Lola-in-training bun', hair: 'bun', shirt: '#9b5de5', skin: '#b9784a', pants: '#5a3e2b' },
];
export const BOT_NAMES = ['Kuya Bot', 'Ate Bot', 'Tito Bot', 'Bunso Bot', 'Pinsan Bot'];
