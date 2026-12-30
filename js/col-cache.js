/**
 * MOTORAUTO — mémoire des listes lues dans la base : chaque document lu est facturé, donc on ne relit que ce qui a changé.
 *   MA.cols.list(nom, { field, limit, ttl })  → [{ id, data() }]
 *       field : date écrite à chaque création ou modification ; seuls les documents plus récents que la dernière lecture sont demandés
 *       ttl   : sans « field », la liste gardée sert pendant ce temps (ms)
 *     La liste entière est relue toutes les 12 h (suppressions faites par d'autres).
 *   MA.cols.drop(nom, id)   le document vient d'être supprimé ici        MA.cols.expire(nom)   relire la prochaine fois
 *   MA.cols.catalogue(ids)  fiches du catalogue : le document config/catalogLog (écrit par la fonction followCatalog) dit lesquelles relire
 * Gardé dans IndexedDB. Sans IndexedDB (navigation privée ancienne…), on lit la base comme avant.
 */
(function () {
  "use strict";
  const FULL = 12 * 3600000, CAT_FULL = 7 * 86400000, CALM = 45000, mem = new Map(), busy = new Map();
  const base = () => window.MAFB.db, TS = () => window.firebase && window.firebase.firestore && window.firebase.firestore.Timestamp;

  // ---- IndexedDB : une seule boîte, clé → valeur
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open("ma-listes", 1); r.onupgradeneeded = () => r.result.createObjectStore("l"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error("bloqué")); }));
  const run = (mode, f) => open().then((d) => new Promise((ok, no) => { const t = d.transaction("l", mode), q = f(t.objectStore("l")); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }));
  const soon = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
  const read = async (k) => { if (mem.has(k)) return mem.get(k); try { const v = await soon(run("readonly", (s) => s.get(k)), 1500); if (v) mem.set(k, v); return v || null; } catch (_) { return null; } };
  const keep = (k, v) => { mem.set(k, v); run("readwrite", (s) => s.put(v, k)).catch(() => {}); };

  // ---- dates : gardées en millisecondes, rendues comme des dates Firestore
  const pack = (v) => { if (v && typeof v.toMillis === "function") return { $t: v.toMillis() }; if (Array.isArray(v)) return v.map(pack); if (v && typeof v === "object" && !(v instanceof Date)) { const o = {}; Object.keys(v).forEach((k) => { o[k] = pack(v[k]); }); return o; } return v === undefined ? null : v; };
  const date = (ms) => (TS() ? TS().fromMillis(ms) : { toMillis: () => ms, toDate: () => new Date(ms), seconds: Math.floor(ms / 1000) });
  const back = (v) => { if (Array.isArray(v)) return v.map(back); if (v && typeof v === "object") { if (typeof v.$t === "number") return date(v.$t); const o = {}; Object.keys(v).forEach((k) => { o[k] = back(v[k]); }); return o; } return v; };
  const out = (rows) => Object.keys(rows).map((id) => { let d = null; return { id, exists: true, data: () => d || (d = back(rows[id])) }; });
  const fill = (snap, rows, field, max) => { snap.forEach((d) => { const x = pack(d.data()); rows[d.id] = x; const t = field && x[field] && x[field].$t; if (t > max) max = t; }); return max; };

  function list(name, o) {
    o = o || {}; if (busy.has(name)) return busy.get(name);
    const job = (async () => {
      const col = base().collection(name), now = Date.now(), c = await read(name), full = async () => { const rows = {}, max = fill(await col.limit(o.limit || 5000).get(), rows, o.field, 0); keep(name, { full: now, at: now, max, rows }); return out(rows); };
      if (!c || !c.rows || c.old || now - c.full > (o.field ? FULL : o.ttl || 600000)) return full();
      if (!o.field || now - c.at < CALM) return out(c.rows);
      if (!c.max || !TS()) return full();
      let s; try { s = await col.where(o.field, ">", TS().fromMillis(c.max)).limit(o.limit || 5000).get(); } catch (_) { return full(); }
      c.max = fill(s, c.rows, o.field, c.max); c.at = now; keep(name, c); return out(c.rows);
    })().finally(() => busy.delete(name));
    busy.set(name, job); return job;
  }
  const drop = async (name, id) => { const c = await read(name); if (c && c.rows && c.rows[id]) { delete c.rows[id]; keep(name, c); } };
  const expire = async (name) => { const c = await read(name); if (c) { c.old = true; keep(name, c); } };

  // ---- catalogue : une lecture au lieu de toutes les fiches
  async function some(ids, rows) {
    const col = base().collection("motorauto_catalog");
    for (let i = 0; i < ids.length; i += 20) (await Promise.all(ids.slice(i, i + 20).map((id) => col.doc(id).get()))).forEach((d) => { if (d.exists) rows[d.id] = pack(d.data()); else delete rows[d.id]; });
  }
  async function catalogue(ids) {
    const K = "motorauto_catalog", col = base().collection(K), now = Date.now(); let c = await read(K);
    if (ids && c && c.rows) { await some(ids, c.rows); keep(K, c); return out(c.rows); }
    let log = null; try { const s = await base().collection("config").doc("catalogLog").get(); log = s.exists ? s.data() : null; } catch (_) { /* pas encore publié */ }
    const ch = (log && log.ch) || {}, whole = async () => { const rows = {}; fill(await col.get(), rows); if (log) keep(K, { full: now, since: log.since || 0, ch, rows }); return out(rows); };
    if (ids || !log || !c || !c.rows || c.since !== (log.since || 0) || now - c.full > CAT_FULL) return whole();
    const late = Object.keys(ch).filter((id) => ch[id] !== c.ch[id]); if (late.length > 400) return whole();
    if (late.length) { await some(late, c.rows); c.ch = ch; keep(K, c); }
    return out(c.rows);
  }
  window.MA.cols = { list, drop, expire, catalogue };
})();
