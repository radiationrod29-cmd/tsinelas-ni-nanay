// Developer card editor: restyle cards, change text and counts, pick an existing effect, save card sets.
import { DEFAULT_SET, EFFECTS, validateSet, cloneSet } from './cards.js';
import { cardFace, cardCls, esc } from './scene.js';

const $ = s => document.querySelector(s);
let NET, UI, sets = [], cur = null, dirty = false;

export async function openEditor(net, ui) {
  NET = net; UI = ui; $('#edMsg').textContent = '';
  await loadSets(cur?.id);
  $('#edSetPick').onchange = async () => { if (dirty && !(await confirmDiscard())) { $('#edSetPick').value = cur.id; return; } select($('#edSetPick').value); };
  $('#edNew').onclick = async () => { if (dirty && !(await confirmDiscard())) return; newFrom(cur || DEFAULT_SET); };
  $('#edExport').onclick = exportSet;
  $('#edImportBtn').onclick = () => $('#edImport').click();
  $('#edImport').onchange = importSet;
}
async function loadSets(keepId) {
  try { sets = await NET.listSets(); } catch (e) { sets = []; $('#edMsg').textContent = 'Hindi ma-load ang mga set: ' + (e.message || e); }
  const all = [{ ...cloneSet(DEFAULT_SET) }, ...sets];
  $('#edSetPick').innerHTML = all.map(s => `<option value="${esc(s.id)}">${esc(s.name)}${s.builtin ? ' · hindi mababago' : s.owner_id && s.owner_id !== NET.me && s.owner_id !== 'local-shared' ? ' (shared)' : ''}</option>`).join('');
  select(all.some(s => s.id === keepId) ? keepId : (sets[0]?.id || 'default'));
}
function select(id) {
  const s = id === 'default' ? DEFAULT_SET : sets.find(x => x.id === id);
  cur = cloneSet(s); cur.id = s.id || 'default'; dirty = false;
  $('#edSetPick').value = cur.id; render();
}
function newFrom(src) {
  cur = cloneSet(src); cur.id = 'new'; cur.isNew = true; cur.builtin = false; cur.is_public = false; cur.owner_id = NET.me;
  cur.name = (src.name || 'Set') + ' (kopya)'; dirty = true;
  const opt = document.createElement('option'); opt.value = 'new'; opt.textContent = cur.name + ' (hindi pa naka-save)';
  $('#edSetPick').querySelector('option[value="new"]')?.remove(); $('#edSetPick').appendChild(opt); $('#edSetPick').value = 'new';
  render(); $('#edName')?.focus();
}
const canEdit = () => cur && !cur.builtin && (cur.isNew || !cur.owner_id || cur.owner_id === NET.me || cur.owner_id === 'local-shared');
async function confirmDiscard() { return await UI.modal({ title: 'May hindi pa naka-save', html: '<p>Itapon ang mga pagbabago?</p>', buttons: [{ label: 'Itapon', value: true, cls: 'red' }, { label: 'Bumalik', value: false, cls: 'alt' }] }); }

function render() {
  const ed = canEdit(), body = $('#edBody');
  const errs = validateSet(cur), pool = cur.cards.filter(c => !EFFECTS[c.effect]?.fixed).reduce((a, c) => a + (+c.count || 0), 0);
  let h = `<div class="ed-head"><label class="fld">Pangalan ng set <input id="edName" maxlength="60" value="${esc(cur.name)}" ${ed ? '' : 'disabled'}></label>
    <label class="fld inline"><input type="checkbox" id="edPublic" ${cur.is_public ? 'checked' : ''} ${ed ? '' : 'disabled'}> Puwedeng gamitin ng ibang host</label></div>`;
  if (!ed) h += `<p class="small">${cur.builtin ? 'Ito ang orihinal na set. Pindutin ang <b>＋ Bagong set (kopya)</b> para gumawa ng sariling bersyon.' : 'Set ito ng ibang tao. Kopyahin para ma-edit.'}</p>`;
  h += `<p class="ed-sum">Baraha sa pile (bukod sa Tsinelas at Mano po): ${pool}. Awtomatiko: Tsinelas = manlalaro − 1; Mano po = 1 bawat isa + ekstra.</p>`;
  h += errs.length ? `<div class="ed-errs">${errs.map(e => '⚠️ ' + esc(e)).join('<br>')}</div>` : `<div class="ed-ok">✅ Puwedeng laruin ang set na ito.</div>`;
  h += cur.cards.map((c, i) => row(c, i, ed)).join('');
  if (ed) h += `<div class="row-btns"><button class="pbtn alt" id="edAdd">＋ Magdagdag ng baraha</button></div>
    <div class="row-btns"><button class="pbtn sun" id="edSave" ${errs.length ? 'disabled' : ''}>💾 I-save ang set</button>${!cur.isNew ? '<button class="pbtn red" id="edDel">🗑 Burahin ang set</button>' : ''}</div>`;
  body.innerHTML = h;
  if (!ed) return;
  $('#edName').oninput = e => { cur.name = e.target.value; dirty = true; };
  $('#edPublic').onchange = e => { cur.is_public = e.target.checked; dirty = true; };
  body.querySelectorAll('[data-f]').forEach(inp => {
    const i = +inp.dataset.i, f = inp.dataset.f;
    inp.addEventListener(inp.tagName === 'SELECT' || inp.type === 'color' ? 'change' : 'input', () => {
      const c = cur.cards[i]; c[f] = f === 'count' ? Math.max(0, Math.min(12, parseInt(inp.value || '0', 10))) : inp.value; dirty = true;
      body.querySelector(`[data-prev="${i}"]`).className = 'card ' + cardCls(c);
      body.querySelector(`[data-prev="${i}"]`).innerHTML = cardFace(c);
      if (f === 'effect' || f === 'count') softRefresh();
    });
  });
  body.querySelectorAll('[data-img]').forEach(inp => inp.onchange = async () => {
    const i = +inp.dataset.img, file = inp.files[0]; if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) { $('#edMsg').textContent = 'PNG, JPG, WEBP o GIF lang.'; return; }
    if (file.size > 1024 * 1024) { $('#edMsg').textContent = 'Hanggang 1 MB lang ang larawan.'; return; }
    $('#edMsg').textContent = 'Ina-upload…';
    try { cur.cards[i].img = await NET.uploadArt(file); dirty = true; $('#edMsg').textContent = ''; render(); } catch (e) { $('#edMsg').textContent = 'Hindi na-upload: ' + (e.message || e); }
  });
  body.querySelectorAll('[data-noimg]').forEach(b => b.onclick = () => { delete cur.cards[+b.dataset.noimg].img; dirty = true; render(); });
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { cur.cards.splice(+b.dataset.del, 1); dirty = true; render(); });
  $('#edAdd').onclick = () => { let n = 1; while (cur.cards.some(c => c.key === 'card' + n)) n++; cur.cards.push({ key: 'card' + n, effect: 'none', name: 'Bagong baraha', emo: '⭐', color: '#e67e22', count: 4, desc: 'Pang-Pares o Tatluhan.' }); dirty = true; render(); document.querySelectorAll('.ed-row')[cur.cards.length - 1]?.querySelector('input')?.focus(); };
  $('#edSave').onclick = save;
  $('#edDel') && ($('#edDel').onclick = del);
}
function softRefresh() {
  const errs = validateSet(cur), pool = cur.cards.filter(c => !EFFECTS[c.effect]?.fixed).reduce((a, c) => a + (+c.count || 0), 0);
  $('#edBody .ed-sum').textContent = `Baraha sa pile (bukod sa Tsinelas at Mano po): ${pool}. Awtomatiko: Tsinelas = manlalaro − 1; Mano po = 1 bawat isa + ekstra.`;
  const box = $('#edBody .ed-errs, #edBody .ed-ok');
  box.className = errs.length ? 'ed-errs' : 'ed-ok'; box.innerHTML = errs.length ? errs.map(e => '⚠️ ' + esc(e)).join('<br>') : '✅ Puwedeng laruin ang set na ito.';
  $('#edSave') && ($('#edSave').disabled = !!errs.length);
}
function row(c, i, ed) {
  const fixed = EFFECTS[c.effect]?.fixed, dis = ed ? '' : 'disabled', id = `ed${i}`;
  const effOpts = Object.entries(EFFECTS).filter(([k, v]) => fixed ? k === c.effect : !v.fixed).map(([k, v]) => `<option value="${k}" ${k === c.effect ? 'selected' : ''}>${esc(v.label)}</option>`).join('');
  return `<div class="ed-row"><div><div class="card ${cardCls(c)}" data-prev="${i}" role="img" aria-label="Preview: ${esc(c.name)}">${cardFace(c)}</div></div>
  <div class="ed-fields">
    <label class="fld">Pangalan <input data-i="${i}" data-f="name" maxlength="24" value="${esc(c.name)}" ${dis}></label>
    <label class="fld">Emoji <input data-i="${i}" data-f="emo" maxlength="4" value="${esc(c.emo || '')}" ${dis}></label>
    <label class="fld">Kulay <input type="color" data-i="${i}" data-f="color" value="${/^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : '#0038a8'}" ${dis}></label>
    <label class="fld">Epekto <select data-i="${i}" data-f="effect" ${dis || (fixed ? 'disabled' : '')}>${effOpts}</select></label>
    ${fixed ? `<p class="small">Bilang: awtomatiko</p>` : `<label class="fld">Ilan sa deck <input type="number" min="0" max="12" data-i="${i}" data-f="count" value="${+c.count || 0}" ${dis}></label>`}
    <label class="fld wide">Paliwanag sa baraha <textarea data-i="${i}" data-f="desc" maxlength="160" ${dis}>${esc(c.desc || '')}</textarea></label>
    <p class="small wide">${esc(EFFECTS[c.effect]?.help || '')}</p>
    ${ed ? `<div class="row-btns wide"><label class="pbtn alt" style="display:inline-flex;align-items:center">🖼 Larawan<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-img="${i}" class="sr"></label>
      ${c.img ? `<button class="pbtn alt" data-noimg="${i}">Alisin ang larawan</button>` : ''}
      ${fixed ? '' : `<button class="pbtn red" data-del="${i}" aria-label="Burahin ang ${esc(c.name)}">Burahin</button>`}</div>` : ''}
  </div></div>`;
}
async function save() {
  const errs = validateSet(cur); if (errs.length) return;
  $('#edMsg').textContent = 'Sine-save…';
  try { const row = await NET.saveSet(cur); dirty = false; UI.toast('Na-save ang card set!'); $('#edMsg').textContent = ''; await loadSets(row.id); }
  catch (e) { $('#edMsg').textContent = 'Hindi na-save: ' + (e.message || e); }
}
async function del() {
  const ok = await UI.modal({ title: 'Burahin ang set?', html: `<p>Mabubura ang "${esc(cur.name)}". Hindi na ito maibabalik.</p>`, buttons: [{ label: 'Burahin', value: true, cls: 'red' }, { label: 'Huwag', value: false, cls: 'alt' }] });
  if (!ok) return;
  try { await NET.deleteSet(cur.id); UI.toast('Nabura.'); await loadSets(); } catch (e) { $('#edMsg').textContent = 'Hindi nabura: ' + (e.message || e); }
}
function exportSet() {
  const data = JSON.stringify({ name: cur.name, cards: cur.cards }, null, 2);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = (cur.name || 'card-set').replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.json'; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
async function importSet(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!d || !Array.isArray(d.cards)) throw new Error('walang "cards"');
    const clean = { name: String(d.name || 'Imported').slice(0, 60), cards: d.cards.slice(0, 40).map(c => ({ key: String(c.key || '').slice(0, 24), effect: String(c.effect || 'none'), name: String(c.name || '').slice(0, 24), emo: String(c.emo || '').slice(0, 4), color: String(c.color || ''), count: +c.count || 0, desc: String(c.desc || '').slice(0, 160), ...(typeof c.img === 'string' && /^https:\/\//.test(c.img) ? { img: c.img } : {}) })) };
    newFrom(clean); cur.name = clean.name; render();
    UI.toast('Na-import. I-check at i-save.');
  } catch (x) { $('#edMsg').textContent = 'Hindi ma-import: ' + (x.message || x); }
}
