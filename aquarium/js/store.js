/* store.js — many ecosystems, saved in this browser at once and in the viewer's private cloud folder when the page has one */
'use strict';
(function (A) {
  const ok = f => { try { return f(); } catch (e) { return null; } };
  const req = r => new Promise((y, n) => { r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
  A.metaOf = e => ({ id: e.id, name: e.name, env: e.env, w: e.w, tank: e.tank, time: e.time, pop: e.animals.length, kinds: new Set(e.animals.map(a => a.s)).size, created: e.created, updated: e.updated });
  A.Store = class {
    constructor() { this.idb = null; this.mem = { eco: {}, shot: {} }; this.metas = new Map(); this.cloud = 'wait'; this.busy = {}; this.next = {}; this.onChange = () => {}; this.onNewer = () => {}; }
    async open() {
      try { const r = indexedDB.open('aquarium-lab', 1); r.onupgradeneeded = () => { r.result.createObjectStore('eco', { keyPath: 'id' }); r.result.createObjectStore('shot', { keyPath: 'k' }); }; this.idb = await Promise.race([req(r), new Promise((_, n) => setTimeout(n, 2500))]); } catch (e) { this.idb = null; }
      for (const r of await this._all('eco')) this.metas.set(r.id, r.meta);
      if (!this.idb) ok(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('aqua:')) { const r = JSON.parse(localStorage.getItem(k)); this.mem.eco[r.id] = r; this.metas.set(r.id, r.meta); } } });
      this.local = this.idb ? 'idb' : ok(() => { localStorage.setItem('aqua-t', '1'); localStorage.removeItem('aqua-t'); return 'ls'; }) || 'mem'; return this;
    }
    async _all(s) { if (!this.idb) return Object.values(this.mem[s]); try { return await req(this.idb.transaction(s).objectStore(s).getAll()); } catch (e) { return []; } }
    async _get(s, k) { if (!this.idb) return this.mem[s][k]; try { return await req(this.idb.transaction(s).objectStore(s).get(k)); } catch (e) { return null; } }
    async _put(s, v) { if (!this.idb) { this.mem[s][v.id || v.k] = v; if (s === 'eco') ok(() => localStorage.setItem('aqua:' + v.id, JSON.stringify(v))); return; } try { await req(this.idb.transaction(s, 'readwrite').objectStore(s).put(v)); } catch (e) { this.mem[s][v.id || v.k] = v; } }
    async _del(s, k) { delete this.mem[s][k]; if (!this.idb) { ok(() => localStorage.removeItem('aqua:' + k)); return; } try { await req(this.idb.transaction(s, 'readwrite').objectStore(s).delete(k)); } catch (e) { /* nothing stored */ } }

    list() { return [...this.metas.values()].filter(m => !m.deleted).sort((a, b) => b.updated - a.updated); }
    async get(id) { const r = await this._get('eco', id); return r && r.json ? JSON.parse(r.json) : null; }
    async thumb(id) { const r = await this._get('eco', id); return r && r.thumb; }
    async put(eco, thumb, cloudNow) {
      const old = await this._get('eco', eco.id), meta = A.metaOf(eco), rec = { id: eco.id, meta, json: JSON.stringify(eco), thumb: thumb || (old && old.thumb) || null }; await this._put('eco', rec); this.metas.set(eco.id, meta); this.onChange(); this._cloudPut(eco.id, meta, rec.json, cloudNow); return meta;
    }
    async rename(id, name) { const e = await this.get(id); if (!e) return; e.name = name; e.updated = Date.now(); await this.put(e, null, true); }
    async remove(id) { const m = Object.assign({}, this.metas.get(id), { id, deleted: true, updated: Date.now() }); this.metas.set(id, m); await this._put('eco', { id, meta: m, json: '' }); for (const s of await this.shots(id)) this._del('shot', s.k); this.onChange(); this._cloudPut(id, m, '', true); }

    /* growth album, kept in this browser only */
    async shots(id) { return (await this._all('shot')).filter(s => s.id === id).sort((a, b) => a.t - b.t); }
    async addShot(id, t, img) { const L = await this.shots(id); if (L.length > 47) await this._del('shot', L[1 + (Math.random() * (L.length - 2) | 0)].k); await this._put('shot', { k: id + '|' + t.toFixed(2), id, t, img }); }
    async copyShots(a, b) { for (const s of await this.shots(a)) await this._put('shot', { k: b + '|' + s.t.toFixed(2), id: b, t: s.t, img: s.img }); }

    /* cloud: one private document per ecosystem under data/users/<id> */
    async connect() {
      try {
        if (!window.claude || !window.claude.use) { this.cloud = 'none'; this.onChange(); return; }
        const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); const uid = db && user && await user.id(); if (!uid) { this.cloud = 'none'; this.onChange(); return; }
        this.col = db.collection('data/users/' + uid); const t = setTimeout(() => { if (this.cloud === 'wait') { this.cloud = 'slow'; this.onChange(); } }, 10000);
        this.col.onSnapshot(s => { if (s.metadata && s.metadata.fromCache) return; clearTimeout(t); this._merge(s.docs.map(d => Object.assign({ id: d.id }, d.data()))); }, () => { clearTimeout(t); this.cloud = 'none'; this.onChange(); });
      } catch (e) { this.cloud = 'none'; this.onChange(); }
    }
    async _merge(docs) {
      const first = this.cloud !== 'ok'; this.cloud = 'ok'; const seen = new Set();
      for (const d of docs) { seen.add(d.id); const l = this.metas.get(d.id), up = +d.updated || 0; if (l && l.updated >= up) { if (first && l.updated > up) { const r = await this._get('eco', d.id); if (r) this._cloudPut(d.id, r.meta, r.json, true); } continue; }
        const meta = { id: d.id, name: String(d.name || ''), env: d.env, w: d.w, tank: d.tank, time: +d.time || 0, pop: +d.pop || 0, kinds: +d.kinds || 0, created: +d.created || up, updated: up }; if (d.deleted) meta.deleted = true; if (!d.deleted && !(A.ENV[d.env] && typeof d.json === 'string' && d.json)) continue; const old = await this._get('eco', d.id); this.metas.set(d.id, meta); await this._put('eco', { id: d.id, meta, json: d.json || '', thumb: old && old.thumb }); this.onNewer(d.id, meta); }
      if (first) for (const [id, m] of this.metas) if (!seen.has(id) && !m.deleted) { const r = await this._get('eco', id); if (r) this._cloudPut(id, r.meta, r.json, true); } this.onChange();
    }
    _cloudPut(id, meta, json, now) { if (this.cloud !== 'ok') return; const last = (this.sent = this.sent || {})[id] || 0; this.next[id] = { meta, json }; if (this.busy[id]) return; const wait = now ? 0 : Math.max(0, 40000 - (Date.now() - last)); this.busy[id] = 1; setTimeout(async () => { const n = this.next[id]; delete this.next[id]; this.sent[id] = Date.now(); try { const m = n.meta; let j = n.json; if (j.length > 200000) j = this._slim(j); await this.col.doc(id).set({ name: m.name || '', env: m.env || '', w: m.w || '', tank: m.tank || '', time: m.time || 0, pop: m.pop || 0, kinds: m.kinds || 0, created: m.created || 0, updated: m.updated, deleted: !!m.deleted, json: j }); this.saved = Date.now(); this.err = 0; } catch (e) { this.err = 1; } this.busy[id] = 0; this.onChange(); if (this.next[id]) this._cloudPut(id, this.next[id].meta, this.next[id].json); }, wait); }
    _slim(j) { const e = JSON.parse(j); e.log = e.log.slice(-60); e.flora.forEach(f => { for (const k of ['x', 'y', 'z', 's', 'r']) f[k] = +f[k].toFixed(2); if (f.n) f.n = f.n.map(v => +v.toFixed(2)); }); let s = JSON.stringify(e); while (new Blob([s]).size > 235000 && e.flora.length > 200) { e.flora.splice(0, 60); s = JSON.stringify(e); } return s; }
  };
  A.validEco = e => { if (!e || typeof e !== 'object' || !A.ENV[e.env] || !Array.isArray(e.animals) || !Array.isArray(e.props) || !Array.isArray(e.flora) || !e.water || !e.set || !e.hist || !(e.time >= 0)) return false; e.animals = e.animals.filter(a => A.SP[a.s]); e.props = e.props.filter(p => A.PROPS[p.type]); e.flora = e.flora.filter(f => A.FLORA[f.t]); e.eggs = (e.eggs || []).filter(a => A.SP[a.s]); e.corpses = (e.corpses || []).filter(a => A.SP[a.s]); e.ward = (Array.isArray(e.ward) ? e.ward : []).filter(w => w && w.r && A.SP[w.r.s] && w.d >= 0); e.log = e.log || []; e.name = String(e.name || A.ENV[e.env].n).slice(0, 40); return true; };

  /* ───────── sound: a filter hum, bubbles and the odd crack, all synthesised ───────── */
  A.Sound = class {
    on() { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; if (!this.c) { const c = this.c = new C(), b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { v = v * .985 + (Math.random() * 2 - 1) * .015; d[i] = v * 6; } this.n = b; this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(c.destination); const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240; const g = c.createGain(); g.gain.value = .5; s.connect(f).connect(g).connect(this.g); s.start(); } this.c.resume(); this.g.gain.setTargetAtTime(.55, this.c.currentTime, .4); this.live = true; this._loop(); return true; }
    off() { this.live = false; if (this.c) this.g.gain.setTargetAtTime(0, this.c.currentTime, .15); }
    _loop() { clearTimeout(this.t); if (!this.live) return; if (!document.hidden) this.blub(300 + Math.random() * 700, .05 + Math.random() * .06); this.t = setTimeout(() => this._loop(), 90 + Math.random() * 520); }
    blub(f, v) { const c = this.c, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + .09); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + .11); o.connect(g).connect(this.g); o.start(t); o.stop(t + .13); }
    noise(f, q, v, d, type = 'bandpass') { const c = this.c, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.n; s.playbackRate.value = 3; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(fl).connect(g).connect(this.g); s.start(t, Math.random() * 2); s.stop(t + d + .02); }
    play(k) { if (!this.live) return; if (k === 'punch') { this.noise(1900, .8, 5, .07); this.noise(140, 1, 6, .16); } else if (k === 'snap') this.noise(3200, .7, 5, .05); else if (k === 'zap') { for (let i = 0; i < 5; i++) setTimeout(() => this.live && this.noise(2400 + i * 300, 3, 3, .05), i * 45); } else if (k === 'glass') { [2100, 3300, 4700, 6100].forEach((f, i) => setTimeout(() => this.live && this.blub(f, .22), i * 28)); this.noise(4200, .6, 5, .3); } else if (k === 'gulp') { this.blub(150, .4); } else if (k === 'tap') { this.noise(900, 3, 6, .06); this.blub(420, .3); } else if (k === 'nip') { this.noise(1500, 2.2, 1.7, .05); this.noise(320, 1.2, 2.2, .07); } else if (k === 'sip') { this.blub(520 + Math.random() * 500, .16); this.noise(2600, .9, 1.1, .05); } else if (k === 'drop') { this.noise(500, .8, 4, .25); this.blub(220, .4); } }
  };
})(window.AQ);
