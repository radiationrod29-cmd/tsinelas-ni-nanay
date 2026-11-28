// Network layer: one interface, two backends.
//  - SupabaseNet: real online play (rooms, passwords, private hands enforced by the database).
//  - LocalNet: test mode with no server; each browser tab on the same computer is a player.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const supabaseConfigured = () =>
  /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/.test(SUPABASE_URL) && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.startsWith('YOUR-');

const ERR = {
  ROOM_NOT_FOUND: 'Walang ganyang room code.',
  WRONG_PASSWORD: 'Mali ang password.',
  GAME_STARTED: 'Nagsimula na ang laro sa room na ito.',
  ROOM_FULL: 'Puno na ang room.',
  NOT_SIGNED_IN: 'Hindi naka-sign in. I-refresh ang page.',
};
export function friendly(e) {
  const m = String(e?.message || e || '');
  for (const k in ERR) if (m.includes(k)) return ERR[k];
  if (/anonymous/i.test(m) && /disabled/i.test(m)) return 'Naka-off ang anonymous sign-ins sa Supabase (Authentication → Providers).';
  if (/permission denied for function/i.test(m)) return 'Hindi ma-verify ang login sa browser na ito. I-refresh ang page. Kung nasa Messenger/Facebook/Instagram ka, buksan ang link sa Safari o Chrome.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Hindi maabot ang server. Tingnan ang internet o ang Supabase URL.';
  return m || 'May mali.';
}

export async function createLocalNet() { const n = new LocalNet(); await n.init(); return n; }
export async function createNet() {
  if (supabaseConfigured()) { const n = new SupabaseNet(); await n.init(); return n; }
  const n = new LocalNet(); await n.init(); return n;
}

// =====================================================================
class SupabaseNet {
  constructor() { this.mode = 'supabase'; }
  async init() {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    // Storage that never throws: some in-app browsers block or wipe localStorage.
    const mem = new Map();
    const storage = {
      getItem: k => { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch (e) {} return mem.has(k) ? mem.get(k) : null; },
      setItem: (k, v) => { mem.set(k, v); try { localStorage.setItem(k, v); } catch (e) {} },
      removeItem: k => { mem.delete(k); try { localStorage.removeItem(k); } catch (e) {} },
    };
    this.sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storage, storageKey: 'tn-auth' } });
    const session = await this.ensureAuth();
    this.me = session.user.id;
    return this.me;
  }
  // Make sure requests carry a signed-in (anonymous) session, signing in again if it was lost.
  async ensureAuth() {
    let { data: { session } } = await this.sb.auth.getSession();
    if (session && session.expires_at && session.expires_at * 1000 < Date.now() + 30000) {
      const r = await this.sb.auth.refreshSession(); session = r.data?.session || null;
    }
    if (!session) {
      const { data, error } = await this.sb.auth.signInAnonymously();
      if (error) throw error;
      session = data.session;
      if (!session) throw new Error('NOT_SIGNED_IN');
    }
    if (this.me && session.user.id !== this.me) this.me = session.user.id;
    return session;
  }
  async q(p) { const { data, error } = await p; if (error) throw error; return data; }
  async createRoom({ name, password, max, display, avatar }) {
    await this.ensureAuth();
    const d = await this.q(this.sb.rpc('create_room', { p_name: name, p_password: password || '', p_max: max, p_display: display, p_avatar: avatar }));
    const row = Array.isArray(d) ? d[0] : d;
    return { roomId: row.room_id, code: row.room_code };
  }
  async joinRoom({ code, password, display, avatar }) {
    await this.ensureAuth();
    return await this.q(this.sb.rpc('join_room', { p_code: code, p_password: password || '', p_display: display, p_avatar: avatar }));
  }
  async getRoom(id) { return await this.q(this.sb.from('rooms').select('*').eq('id', id).maybeSingle()); }
  async updateRoom(id, patch) { await this.q(this.sb.from('rooms').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)); }
  async deleteRoom(id) { await this.q(this.sb.from('rooms').delete().eq('id', id)); }
  async listPlayers(id) { return await this.q(this.sb.from('room_players').select('user_id,name,avatar,seat').eq('room_id', id).order('seat')); }
  async leaveRoom(id, uid = this.me) { await this.q(this.sb.from('room_players').delete().eq('room_id', id).eq('user_id', uid)); }
  async writeState(id, v, state) { await this.q(this.sb.from('game_state').upsert({ room_id: id, v, state, updated_at: new Date().toISOString() })); }
  async readState(id) { return await this.q(this.sb.from('game_state').select('v,state').eq('room_id', id).maybeSingle()); }
  async writeHands(id, rows) { if (rows.length) await this.q(this.sb.from('private_hands').upsert(rows.map(r => ({ room_id: id, user_id: r.user_id, data: r.data, updated_at: new Date().toISOString() })))); }
  async readMyHand(id) { const r = await this.q(this.sb.from('private_hands').select('data').eq('room_id', id).eq('user_id', this.me).maybeSingle()); return r?.data || null; }
  async clearHands(id) { await this.q(this.sb.from('private_hands').delete().eq('room_id', id)); }
  async writeSecret(id, data) { await this.q(this.sb.from('host_secrets').upsert({ room_id: id, data, updated_at: new Date().toISOString() })); }
  async readSecret(id) { const r = await this.q(this.sb.from('host_secrets').select('data').eq('room_id', id).maybeSingle()); return r?.data || null; }
  async sendAction(id, payload) { await this.q(this.sb.from('actions').insert({ room_id: id, payload })); }
  async readActions(id, after = 0) { return await this.q(this.sb.from('actions').select('id,user_id,payload').eq('room_id', id).gt('id', after).order('id').limit(100)); }
  async deleteActions(id, upto) { await this.q(this.sb.from('actions').delete().eq('room_id', id).lte('id', upto)); }
  subscribe(id, h) {
    const f = `room_id=eq.${id}`;
    const ch = this.sb.channel('room-' + id + '-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${id}` }, p => h.room?.(p.new, p.eventType))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter: f }, () => h.players?.())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_state', filter: f }, p => p.new && h.state?.(p.new))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'private_hands', filter: f }, p => p.new && p.new.user_id === this.me && h.hand?.(p.new.data))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'actions', filter: f }, () => h.action?.())
      .subscribe();
    return () => { try { this.sb.removeChannel(ch); } catch (e) {} };
  }
  // ---- card sets ----
  async listSets() { return await this.q(this.sb.from('card_sets').select('*').order('updated_at', { ascending: false })); }
  async saveSet(set) {
    const row = { name: set.name, cards: set.cards, is_public: !!set.is_public, updated_at: new Date().toISOString() };
    if (set.id && set.id !== 'default' && !set.isNew) return (await this.q(this.sb.from('card_sets').update(row).eq('id', set.id).select().single()));
    return await this.q(this.sb.from('card_sets').insert(row).select().single());
  }
  async deleteSet(id) { await this.q(this.sb.from('card_sets').delete().eq('id', id)); }
  async uploadArt(file) {
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-40);
    const path = `${this.me}/${Date.now()}-${safe}`;
    await this.q(this.sb.storage.from('card-art').upload(path, file, { upsert: false, contentType: file.type }));
    return this.sb.storage.from('card-art').getPublicUrl(path).data.publicUrl;
  }
}

// =====================================================================
// LocalNet: same calls, stored in localStorage, change events over BroadcastChannel.
// Each TAB gets its own player id (sessionStorage), so open 2–5 tabs to test.
class LocalNet {
  constructor() { this.mode = 'local'; this.key = 'tnlocal:db'; this.subs = new Set(); }
  async init() {
    let me = null; try { me = sessionStorage.getItem('tnlocal:me'); } catch (e) {}
    if (!me) { me = 'local-' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('tnlocal:me', me); } catch (e) {} }
    this.me = me;
    try { this.bc = new BroadcastChannel('tnlocal'); this.bc.onmessage = e => this.fire(e.data); } catch (e) {}
    window.addEventListener('storage', e => { if (e.key === this.key + ':ping' && e.newValue) { try { this.fire(JSON.parse(e.newValue)); } catch (x) {} } });
    return me;
  }
  db() { try { return JSON.parse(localStorage.getItem(this.key)) || this.blank(); } catch (e) { return this.blank(); } }
  blank() { return { rooms: {}, secrets: {}, players: [], state: {}, hands: [], hostsec: {}, actions: [], sets: [], seq: 0 }; }
  save(d, ev) {
    localStorage.setItem(this.key, JSON.stringify(d));
    if (ev) { this.fire(ev); try { this.bc?.postMessage(ev); } catch (e) {} try { localStorage.setItem(this.key + ':ping', JSON.stringify({ ...ev, n: Math.random() })); } catch (e) {} }
  }
  fire(ev) { this.subs.forEach(s => s(ev)); }
  isMember(d, id) { return d.players.some(p => p.room_id === id && p.user_id === this.me); }
  isHost(d, id) { return d.rooms[id]?.host_id === this.me; }
  async createRoom({ name, password, max, display, avatar }) {
    const d = this.db(); const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let code; do { code = Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (Object.values(d.rooms).some(r => r.code === code));
    const id = 'room-' + Math.random().toString(36).slice(2, 10);
    d.rooms[id] = { id, code, name: name || 'Tsinelas ni Nanay', host_id: this.me, max_players: Math.max(2, Math.min(5, max || 5)), status: 'lobby', settings: {}, has_password: !!password };
    d.secrets[id] = password || null;
    d.players.push({ room_id: id, user_id: this.me, name: display || 'Host', avatar: avatar || 0, seat: 0 });
    this.save(d, { t: 'players', id });
    return { roomId: id, code };
  }
  async joinRoom({ code, password, display, avatar }) {
    const d = this.db(); const r = Object.values(d.rooms).find(x => x.code === String(code).trim().toUpperCase());
    if (!r) throw new Error('ROOM_NOT_FOUND');
    if (d.secrets[r.id] && d.secrets[r.id] !== (password || '')) throw new Error('WRONG_PASSWORD');
    const mine = d.players.find(p => p.room_id === r.id && p.user_id === this.me);
    if (mine) { mine.name = display || mine.name; mine.avatar = avatar ?? mine.avatar; this.save(d, { t: 'players', id: r.id }); return r.id; }
    if (r.status !== 'lobby') throw new Error('GAME_STARTED');
    const inRoom = d.players.filter(p => p.room_id === r.id);
    if (inRoom.length + (r.settings.bots || 0) >= r.max_players) throw new Error('ROOM_FULL');
    let seat = 0; while (inRoom.some(p => p.seat === seat)) seat++;
    d.players.push({ room_id: r.id, user_id: this.me, name: display || 'Player', avatar: avatar || 0, seat });
    this.save(d, { t: 'players', id: r.id });
    return r.id;
  }
  async getRoom(id) { const d = this.db(); return (this.isMember(d, id) || this.isHost(d, id)) ? d.rooms[id] || null : null; }
  async updateRoom(id, patch) { const d = this.db(); if (!this.isHost(d, id)) throw new Error('host only'); Object.assign(d.rooms[id], patch); this.save(d, { t: 'room', id }); }
  async deleteRoom(id) { const d = this.db(); if (!this.isHost(d, id)) return; delete d.rooms[id]; d.players = d.players.filter(p => p.room_id !== id); this.save(d, { t: 'room', id, deleted: true }); }
  async listPlayers(id) { const d = this.db(); return d.players.filter(p => p.room_id === id).sort((a, b) => a.seat - b.seat).map(({ room_id, ...p }) => p); }
  async leaveRoom(id, uid = this.me) { const d = this.db(); if (uid !== this.me && !this.isHost(d, id)) return; d.players = d.players.filter(p => !(p.room_id === id && p.user_id === uid)); this.save(d, { t: 'players', id }); }
  async writeState(id, v, state) { const d = this.db(); if (!this.isHost(d, id)) throw new Error('host only'); d.state[id] = { v, state }; this.save(d, { t: 'state', id }); }
  async readState(id) { const d = this.db(); return this.isMember(d, id) ? d.state[id] || null : null; }
  async writeHands(id, rows) { const d = this.db(); if (!this.isHost(d, id)) throw new Error('host only'); rows.forEach(r => { d.hands = d.hands.filter(h => !(h.room_id === id && h.user_id === r.user_id)); d.hands.push({ room_id: id, user_id: r.user_id, data: r.data }); }); this.save(d, { t: 'hand', id }); }
  async readMyHand(id) { const d = this.db(); return d.hands.find(h => h.room_id === id && h.user_id === this.me)?.data || null; }
  async clearHands(id) { const d = this.db(); d.hands = d.hands.filter(h => h.room_id !== id); this.save(d); }
  async writeSecret(id, data) { const d = this.db(); d.hostsec[id] = data; this.save(d); }
  async readSecret(id) { const d = this.db(); return this.isHost(d, id) ? d.hostsec[id] || null : null; }
  async sendAction(id, payload) { const d = this.db(); if (!this.isMember(d, id)) throw new Error('not in room'); d.actions.push({ id: ++d.seq, room_id: id, user_id: this.me, payload }); this.save(d, { t: 'action', id }); }
  async readActions(id, after = 0) { const d = this.db(); return this.isHost(d, id) ? d.actions.filter(a => a.room_id === id && a.id > after).map(({ room_id, ...a }) => a) : []; }
  async deleteActions(id, upto) { const d = this.db(); d.actions = d.actions.filter(a => !(a.room_id === id && a.id <= upto)); this.save(d); }
  subscribe(id, h) {
    const fn = async ev => {
      if (ev.id !== id) return;
      if (ev.t === 'room') h.room?.(ev.deleted ? null : (await this.getRoom(id)), ev.deleted ? 'DELETE' : 'UPDATE');
      if (ev.t === 'players') h.players?.();
      if (ev.t === 'state') { const s = await this.readState(id); s && h.state?.(s); }
      if (ev.t === 'hand') { const m = await this.readMyHand(id); m && h.hand?.(m); }
      if (ev.t === 'action') h.action?.();
    };
    this.subs.add(fn); return () => this.subs.delete(fn);
  }
  async listSets() { return this.db().sets.filter(s => s.owner_id === this.me || s.is_public || s.owner_id === 'local-shared'); }
  async saveSet(set) {
    const d = this.db(); let row = d.sets.find(s => s.id === set.id && !set.isNew);
    if (!row) { row = { id: 'set-' + Math.random().toString(36).slice(2, 10), owner_id: 'local-shared' }; d.sets.push(row); }
    Object.assign(row, { name: set.name, cards: set.cards, is_public: !!set.is_public, updated_at: new Date().toISOString() });
    this.save(d); return row;
  }
  async deleteSet(id) { const d = this.db(); d.sets = d.sets.filter(s => s.id !== id); this.save(d); }
  async uploadArt(file) {
    if (file.size > 300 * 1024) throw new Error('Sa Local test mode, hanggang 300 KB lang ang larawan.');
    return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  }
}
