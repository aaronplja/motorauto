/**
 * MOTORAUTO — Campagne (#/campagne) : un globe interactif (ou une carte plate sur les appareils lents) où chaque pays est un chapitre.
 * Les épreuves d'un chapitre (quiz, batailles de cartes contre l'IA…) se jouent dans l'ordre ; chaque épreuve rapporte 1 à 3 étoiles.
 * Dessin : canvas 2D, projection orthographique faite à la main (aucune bibliothèque) ; fond de carte : js/game/world-geo.js (chargé à la demande).
 * Progression : localStorage + document Firestore campaign/{uid} (propre au pilote).
 */
(function () {
  "use strict";
  const D = window.MACampaignData;
  const RAD = Math.PI / 180, KEY = "ma.campaign.v1", MODE_KEY = "ma.campaign.mode", LV_KEY = "ma.campaign.level";
  const ST = () => window.MACampaignStory;
  let lvl = "easy";
  /** étoiles de toute la campagne : [obtenues, possibles] sur les 4 difficultés */
  const globalStars = () => [D.CHAPTERS.reduce((s, c) => s + D.LEVELS.reduce((n, L) => n + D.chapterStars(c, done, L.id), 0), 0), D.CHAPTERS.reduce((s, c) => s + c.trials.length * 3 * D.LEVELS.length, 0)];
  /** difficulté proposée à l'ouverture d'un chapitre : l'histoire en cours, sinon la première difficulté ouverte où ce pays n'est pas terminé */
  function defaultLevel(ch) {
    const cur = D.current(done); if (cur && cur.id === ch.id) return cur.lv;
    const L = D.LEVELS.find((l) => D.levelUnlocked(l.id, done) && !D.chapterDone(ch, done, l.id)); return L ? L.id : "easy";
  }
  const FLAT_LAT = [84, -58];
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  let C = null, lastDraw = 0, done = {}, sel = "fr", mode = "globe", geo = null, geoLoading = null, pins = [], col = null;
  /** vue de départ : l'Europe en grand (la plupart des épingles s'y touchent sur une carte du monde entière), ou le pays choisi s'il est ailleurs */
  const WORLD = { lon: 8, lat: 30, k: 1, fk: 1, fx: 0, fy: 13 };
  const homeView = () => { const c = D.byId(sel), eu = !c || (c.lon > -13 && c.lon < 32 && c.lat > 34); return eu ? { lon: 9, lat: 46, k: 2, fk: 4.6, fx: 6, fy: 50 } : { lon: c.lon, lat: Math.max(-60, Math.min(60, c.lat * .8)), k: 1.7, fk: 3, fx: c.lon, fy: c.lat }; };
  let view = Object.assign({}, WORLD), vel = { x: 0, y: 0 }, tween = null, raf = 0, drag = null, active = false, idleAt = 0;

  // ------------------------------------------------------------------ progression
  function loadLocal() { try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch (_) { return {}; } }
  function merge(a, b) { const o = Object.assign({}, a); Object.keys(b || {}).forEach((k) => { const v = Number(b[k]) || 0; if (v > (o[k] || 0)) o[k] = Math.min(3, v); }); return o; }
  async function loadRemote() {
    if (!C || !C.user || !C.db) return;
    try { const s = await C.db.collection("campaign").doc(C.user.uid).get(); if (s.exists && s.data().done) { done = merge(done, s.data().done); saveLocal(); } } catch (_) { /* règles non publiées ou hors ligne : la progression reste sur l'appareil */ }
  }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (_) { /* stockage refusé */ } }
  let saveTimer = 0;
  function save() {
    saveLocal(); clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { if (C && C.user && C.db) C.db.collection("campaign").doc(C.user.uid).set({ done, updatedAt: C.FieldValue.serverTimestamp() }).catch(() => {}); }, 800);
  }
  function award(trial, stars) {
    if (stars <= 0) return false;
    const was = done[trial.id] || 0;
    if (stars > was) { done[trial.id] = stars; save(); }
    return stars > was;
  }

  // ------------------------------------------------------------------ fond de carte
  function loadGeo() {
    if (geo) return Promise.resolve(geo);
    if (window.MAWorldGeo) { geo = window.MAWorldGeo; return Promise.resolve(geo); }
    if (!geoLoading) geoLoading = new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "js/game/world-geo.js"; s.onload = () => { geo = window.MAWorldGeo || []; ok(geo); }; s.onerror = () => { geoLoading = null; ko(new Error("carte")); }; document.head.appendChild(s); });
    return geoLoading;
  }
  function colors() {
    const cs = getComputedStyle(document.documentElement), g = (n, f) => (cs.getPropertyValue(n) || "").trim() || f;
    col = { sea: g("--bg-elevated", "#1b2230"), ink: g("--color-ink", "#e5e7eb"), accent: g("--accent", "#2f9e6a"), line: g("--stroke-line", "rgba(255,255,255,.15)") };
  }

  // ------------------------------------------------------------------ projection et dessin
  const cv = () => document.getElementById("cp-canvas");
  function size() { const c = cv(); if (!c) return null; const r = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2); const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return { c, w, h, dpr }; }
  /** globe : renvoie [x, y, visible] en pixels ; plat : [x, y, true] */
  function proj(lon, lat, S) {
    if (mode === "flat") { const ppd = (S.w / 360) * view.fk; return [S.w / 2 + (lon - view.fx) * ppd, S.h / 2 - (lat - view.fy) * ppd, true]; }
    const R = (Math.min(S.w, S.h) / 2) * 0.92 * view.k, l = (lon - view.lon) * RAD, p = lat * RAD, p0 = view.lat * RAD;
    const cp = Math.cos(p), x = cp * Math.sin(l), y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * cp * Math.cos(l), z = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * cp * Math.cos(l);
    if (z >= 0) return [S.w / 2 + x * R, S.h / 2 - y * R, true];
    const n = Math.hypot(x, y) || 1;   // point caché : ramené sur le bord du globe
    return [S.w / 2 + (x / n) * R, S.h / 2 - (y / n) * R, false];
  }
  function ringPath(ctx, ring, S) {
    let any = false, first = true, px = 0;
    for (let i = 0; i < ring.length; i += 2) {
      const q = proj(ring[i], ring[i + 1], S); if (q[2]) any = true;
      if (mode === "flat" && !first && Math.abs(q[0] - px) > S.w * 0.5 * view.fk) { first = true; }   // anneau qui traverse l'antiméridien
      if (first) { ctx.moveTo(q[0], q[1]); first = false; } else ctx.lineTo(q[0], q[1]);
      px = q[0];
    }
    return any;
  }
  function draw() {
    const S = size(); if (!S) return;
    if (!col) colors();
    const ctx = S.c.getContext("2d"), { w, h, dpr } = S, globe = mode === "globe", R = (Math.min(w, h) / 2) * 0.92 * view.k;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (globe) {
      const g = ctx.createRadialGradient(w / 2 - R * 0.3, h / 2 - R * 0.35, R * 0.1, w / 2, h / 2, R);
      g.addColorStop(0, "rgba(255,255,255,.10)"); g.addColorStop(1, "rgba(0,0,0,.28)");
      ctx.beginPath(); ctx.arc(w / 2, h / 2, R, 0, 7); ctx.fillStyle = col.sea; ctx.fill(); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(w / 2, h / 2, R, 0, 7); ctx.clip();
    } else { ctx.fillStyle = col.sea; ctx.fillRect(0, 0, w, h); }
    // quadrillage
    ctx.lineWidth = Math.max(1, dpr * 0.6); ctx.strokeStyle = col.ink; ctx.globalAlpha = 0.07;
    ctx.beginPath();
    for (let lo = -180; lo <= 180; lo += 30) { let f = true; for (let la = -80; la <= 84; la += 4) { const q = proj(lo, la, S); if (!q[2] && globe) { f = true; continue; } if (f) { ctx.moveTo(q[0], q[1]); f = false; } else ctx.lineTo(q[0], q[1]); } }
    for (let la = -60; la <= 80; la += 20) { let f = true; for (let lo = -180; lo <= 180; lo += 4) { const q = proj(lo, la, S); if (!q[2] && globe) { f = true; continue; } if (f) { ctx.moveTo(q[0], q[1]); f = false; } else ctx.lineTo(q[0], q[1]); } }
    ctx.stroke();
    // terres
    if (geo) {
      const by = {}; D.CHAPTERS.forEach((c) => { by[c.iso] = c; });
      for (const [iso, rings] of geo) {
        if (iso === "ATA") continue;
        const ch = by[iso], playable = ch && ch.trials.length > 0, isSel = ch && ch.id === sel;
        ctx.beginPath(); let any = false; for (const r of rings) any = ringPath(ctx, r, S) || any; if (!any) continue;
        ctx.globalAlpha = 1;
        if (ch) { ctx.fillStyle = col.accent; ctx.globalAlpha = isSel ? 0.85 : playable ? 0.55 : 0.3; }
        else { ctx.fillStyle = col.ink; ctx.globalAlpha = 0.17; }
        ctx.fill();
        ctx.globalAlpha = ch ? 0.9 : 0.3; ctx.strokeStyle = isSel ? col.accent : col.ink; ctx.lineWidth = Math.max(1, dpr * (isSel ? 1.6 : 0.6)); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (globe) ctx.restore();
    if (globe) { ctx.beginPath(); ctx.arc(w / 2, h / 2, R, 0, 7); ctx.strokeStyle = col.accent; ctx.globalAlpha = 0.5; ctx.lineWidth = dpr * 1.5; ctx.stroke(); ctx.globalAlpha = 1; }
    // épingles
    pins = [];
    D.CHAPTERS.slice().sort((a, b) => (a.id === sel) - (b.id === sel)).forEach((ch) => {   // le pays choisi se dessine en dernier : son nom passe devant les autres épingles
      const q = proj(ch.lon, ch.lat, S); if (!q[2]) return;
      const isSel = ch.id === sel, playable = ch.trials.length > 0, fin = D.chapterDone(ch, done, lvl), r = dpr * (isSel ? 9 : 6.5);
      pins.push({ id: ch.id, x: q[0] / dpr, y: q[1] / dpr, r: Math.max(16, r / dpr + 8) });
      if (isSel) { const t = (performance.now() % 1600) / 1600; ctx.beginPath(); ctx.arc(q[0], q[1], r + t * dpr * 14, 0, 7); ctx.strokeStyle = col.accent; ctx.globalAlpha = 1 - t; ctx.lineWidth = dpr * 2; ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fillStyle = fin ? "#f5c04a" : playable ? "#fff" : "rgba(255,255,255,.55)"; ctx.fill();
      ctx.lineWidth = dpr * 2.2; ctx.strokeStyle = col.accent; ctx.stroke();
      if (isSel) { ctx.font = `700 ${Math.round(dpr * 12)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.lineWidth = dpr * 4; ctx.strokeStyle = col.sea; const nm = T(ch.name), tw = ctx.measureText(nm).width / 2 + dpr * 9, hit = pins.some((p) => p.id !== ch.id && Math.abs(p.x * dpr - q[0]) < tw && p.y * dpr < q[1] - r && p.y * dpr > q[1] - r - dpr * 27), ty = hit ? q[1] + r + dpr * 16 : q[1] - r - dpr * 7;   // sous l'épingle quand une voisine est juste au-dessus
        ctx.strokeText(nm, q[0], ty); ctx.fillStyle = col.ink; ctx.fillText(nm, q[0], ty); ctx.globalAlpha = 1; }
    });
    ctx.restore();
  }

  /** carte plate : garde la zone visible à l'intérieur du planisphère */
  function clampFlat() {
    view.fk = Math.max(1, Math.min(10, view.fk));
    const hl = 180 / view.fk, ha = 71 / view.fk;
    view.fx = Math.max(-180 + hl, Math.min(180 - hl, view.fx));
    view.fy = Math.max(FLAT_LAT[1] + ha, Math.min(FLAT_LAT[0] - ha, view.fy));
  }
  /** zoom (facteur f) autour d'un point de l'écran (px CSS), pour la molette et le pincement */
  function zoomAt(f, cx, cy) {
    const c = cv(); if (!c) return;
    if (mode === "globe") { view.k = Math.max(0.8, Math.min(2.4, view.k * f)); return; }
    const w = c.clientWidth, h = c.clientHeight, ppd = (w / 360) * view.fk;
    const lon = view.fx + (cx - w / 2) / ppd, lat = view.fy - (cy - h / 2) / ppd;
    view.fk *= f; clampFlat();
    const n = (w / 360) * view.fk;
    view.fx = lon - (cx - w / 2) / n; view.fy = lat + (cy - h / 2) / n; clampFlat();
  }

  // ------------------------------------------------------------------ animation et gestes
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function frame(now) {
    raf = 0; if (!active || !cv()) return;
    let busy = false;
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.d), e = 1 - Math.pow(1 - k, 3);
      if (tween.flat) { view.fx = tween.l0 + tween.dl * e; view.fy = tween.a0 + tween.da * e; view.fk = tween.k0 + tween.dk * e; clampFlat(); }
      else { view.lon = tween.l0 + tween.dl * e; view.lat = tween.a0 + tween.da * e; view.k = tween.k0 + tween.dk * e; }
      if (k >= 1) tween = null; busy = true;
    } else if (mode === "flat") { busy = !!drag; }
    if (mode === "globe" && !tween) {
      if (!drag && (Math.abs(vel.x) > 0.01 || Math.abs(vel.y) > 0.01)) {
        view.lon -= vel.x; view.lat = Math.max(-70, Math.min(70, view.lat + vel.y)); vel.x *= 0.94; vel.y *= 0.94; busy = true;
      } else if (!drag && !reduce() && now - idleAt > 4000) { view.lon += 0.06; busy = true; }
      else busy = !!drag;
    }
    if (busy || now - lastDraw >= 66) { lastDraw = now; draw(); }   // au repos (seule l'épingle pulse) : environ 15 images par seconde
    // l'épingle choisie pulse : on garde la boucle active tant que la page est ouverte et visible
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { idleAt = performance.now(); if (!raf && active) raf = requestAnimationFrame(frame); }
  function flyTo(ch) {
    if (mode === "flat") { tween = { flat: true, t0: performance.now(), d: 700, l0: view.fx, dl: ch.lon - view.fx, a0: view.fy, da: ch.lat - view.fy, k0: view.fk, dk: Math.max(view.fk, 3) - view.fk }; kick(); return; }
    let dl = ((ch.lon - view.lon + 540) % 360) - 180;
    tween = { t0: performance.now(), d: 900, l0: view.lon, dl, a0: view.lat, da: Math.max(-60, Math.min(60, ch.lat * 0.8)) - view.lat, k0: view.k, dk: 1.7 - view.k }; kick();
  }
  function bindCanvas(c) {
    let moved = 0, last = null, pinch = 0; const ptrs = new Map();
    c.addEventListener("pointerdown", (e) => { c.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } drag = { x: e.clientX, y: e.clientY }; last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; moved = 0; vel.x = vel.y = 0; tween = null; colors(); kick(); });
    c.addEventListener("pointermove", (e) => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) {   // pincement : zoom
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), r = c.getBoundingClientRect();
        if (pinch > 0 && d > 0) zoomAt(d / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        pinch = d; moved += 20; last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; kick(); return;
      }
      if (!drag) return;
      if (mode === "flat") {   // carte plate : on fait glisser la carte
        const dx = e.clientX - last.x, dy = e.clientY - last.y; moved += Math.abs(dx) + Math.abs(dy);
        const ppd = (c.clientWidth / 360) * view.fk; view.fx -= dx / ppd; view.fy += dy / ppd; clampFlat();
        last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; kick(); return;
      }
      const dx = e.clientX - last.x, dy = e.clientY - last.y; moved += Math.abs(dx) + Math.abs(dy);
      const R = (Math.min(c.clientWidth, c.clientHeight) / 2) * 0.92 * view.k, f = 1 / (R * RAD) * 1.0;
      view.lon -= dx * f; view.lat = Math.max(-70, Math.min(70, view.lat + dy * f));
      vel.x = dx * f * 0.9; vel.y = dy * f * 0.9; last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; kick();
    });
    const up = (e) => {
      ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = 0;
      if (!drag) return; drag = null; idleAt = performance.now();
      if (moved < 6) { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const hit = pins.map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) })).filter((o) => o.d <= o.p.r).sort((a, b) => a.d - b.d)[0]; if (hit) select(hit.p.id); }
      kick();
    };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", (e) => { ptrs.delete(e.pointerId); drag = null; });
    c.addEventListener("wheel", (e) => { e.preventDefault(); const r = c.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); kick(); }, { passive: false });
    c.addEventListener("dblclick", (e) => { if (mode !== "flat") return; const r = c.getBoundingClientRect(); zoomAt(1.8, e.clientX - r.left, e.clientY - r.top); kick(); });
    c.addEventListener("keydown", (e) => { const i = D.CHAPTERS.findIndex((x) => x.id === sel), n = D.CHAPTERS.length; if (e.key === "ArrowRight" || e.key === "ArrowDown") { select(D.CHAPTERS[(i + 1) % n].id); e.preventDefault(); } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { select(D.CHAPTERS[(i - 1 + n) % n].id); e.preventDefault(); } });
  }

  // ------------------------------------------------------------------ panneau du chapitre
  const star = (on) => `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z" fill="${on ? "var(--art-hot, #f2b134)" : "none"}" stroke="${on ? "var(--art-hot, #f2b134)" : "currentColor"}" stroke-width="1.6" stroke-linejoin="round" opacity="${on ? 1 : 0.4}"/></svg>`;
  const IC = (n) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.MAEmoji ? window.MAEmoji.icon(n) : ""}</svg>`;   // dessins communs : js/emoji-icons.js
  const ICO = { vf: IC("check_c"), guess: IC("search"), pm: IC("chart"), old: IC("hourglass"), quiz: IC("question"), battle: IC("cards"), lock: IC("lock") };
  function panel() {
    const el = document.getElementById("cp-panel"); if (!el) return;
    const ch = D.byId(sel); if (!ch) { el.innerHTML = ""; return; }
    if (!D.levelUnlocked(lvl, done)) lvl = "easy";
    const e = C.esc, L = D.levelOf(lvl), trials = D.trialsOf(ch, lvl), total = trials.length * 3, got = D.chapterStars(ch, done, lvl), sty = ST() && ST().of(ch.id, lvl);
    const head = `<header class="cp-head"><span class="cp-dot" style="--c:var(--accent)"></span><div><h2>${e(T(ch.name))}</h2><small>${e(ch.era)}</small></div>${trials.length ? `<span class="cp-total" title="${T("Étoiles obtenues")}">${star(true)}<b>${got}</b> / ${total}</span>` : ""}</header>`;
    if (!trials.length) { el.innerHTML = head + `<p class="cp-blurb">${e(ch.blurb)}</p><div class="cp-soon">${ICO.lock}<div><b>${T("Chapitre bientôt disponible")}</b><small>${T("Les épreuves arrivent dans une prochaine mise à jour.")}</small></div></div>`; return; }
    const cur = D.current(done), playOk = D.canPlay(ch, done, lvl), nx = playOk ? D.nextTrial(ch, done, lvl) : -1;
    const lockedBy = cur && !(cur.id === ch.id && cur.lv === lvl) ? cur : null;
    const prevOf = (id) => { const k = D.LEVELS.findIndex((l) => l.id === id); return k > 0 ? D.LEVELS[k - 1].label : ""; };
    const lvBar = `<div class="cp-lv" role="group" aria-label="${T("Difficulté")}">${D.LEVELS.map((l) => { const open = D.levelUnlocked(l.id, done), fin = D.chapterDone(ch, done, l.id); return `<button type="button" class="cp-lvb${l.id === lvl ? " on" : ""}${open ? "" : " locked"}" data-cplv="${l.id}" aria-pressed="${l.id === lvl}" ${open ? "" : `title="${e(T("Termine tous les pays en") + " " + T(prevOf(l.id)))}"`}>${open ? "" : ICO.lock}<span>${C.esc(T(l.label))}</span>${fin ? star(true) : ""}</button>`; }).join("")}</div>
      <p class="cp-lvhint">${D.levelUnlocked(lvl, done) ? e(T(L.blurb)) : e(T("Termine tous les pays en") + " " + T(prevOf(lvl)) + " " + T("pour ouvrir cette difficulté."))}</p>`;
    const story = sty ? `<div class="cp-story"><h3>${e(sty.t)}</h3><p>${e(sty.i)}</p></div>` : `<p class="cp-blurb">${e(ch.blurb)}</p>`;
    const actAt = { 0: 0, 7: 1, 14: 2 };
    el.innerHTML = head + lvBar + story + `${lockedBy ? `<p class="cp-lockmsg">${T("Termine d'abord ton histoire en cours")} : <b>${e(T(lockedBy.name))}</b> (${C.esc(T(D.levelOf(lockedBy.lv).label))}).</p>` : ""}<ol class="cp-trials">${trials.map((t, i) => {
      const s = done[t.id] || 0, open = D.unlocked(ch, i, done, lvl) && playOk;
      const act = sty && actAt[i] !== undefined && sty.a[actAt[i]] ? `<li class="cp-act"><b>${e(T("Acte"))} ${actAt[i] + 1} · ${e(sty.a[actAt[i]][0])}</b><small>${e(sty.a[actAt[i]][1])}</small></li>` : "";
      return act + `<li><button type="button" class="cp-trial${s ? " done" : ""}${i === nx ? " next" : ""}${open ? "" : " locked"}${t.boss ? " boss" : ""}" data-trial="${e(t.id)}" ${open ? "" : "disabled"}>
        <i class="cp-ti" aria-hidden="true">${open ? ICO[t.type] : ICO.lock}</i>
        <span class="cp-tt"><b>${e(t.title)}</b><small>${e(t.sub)}</small></span>
        <span class="cp-stars" role="img" aria-label="${s} / 3">${[1, 2, 3].map((n) => star(n <= s)).join("")}</span></button></li>`;
    }).join("")}</ol>${D.chapterDone(ch, done, lvl) ? `<div class="cp-win"><b>${T("Chapitre terminé : bravo !")}</b>${sty ? `<p>${e(sty.o)}</p>` : ""}</div>` : ""}`;
    const nb = el.querySelector(".cp-trial.next"), ls = el.querySelector(".cp-trials");
    if (nb && ls && ls.scrollHeight > ls.clientHeight) ls.scrollTop = Math.max(0, nb.offsetTop - ls.offsetTop - 8);
  }
  function select(id) {
    const ch = D.byId(id); if (!ch) return;
    sel = id; lvl = defaultLevel(ch); panel(); flyTo(ch); kick();
    const t = document.getElementById("cp-panel"); if (t && window.matchMedia && matchMedia("(max-width: 800px)").matches) t.scrollIntoView({ behavior: reduce() ? "auto" : "smooth", block: "nearest" });
  }

  // ------------------------------------------------------------------ épreuves
  const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const pick = (a, n) => shuffle(a).slice(0, n);
  let starting = false;
  /** une seule épreuve à la fois (double toucher, réseau lent) */
  async function play(trial) {
    if (starting || document.querySelector(".cp-run, .tcg-overlay.bat")) return;
    starting = true; try { await playNow(trial); } finally { starting = false; }
  }
  async function playNow(trial) {
    const pc = D.byId(trial.chId); if (pc && !D.canPlay(pc, done, trial.diff)) { C.toast("Termine d'abord l'histoire en cours.", "err"); return; }
    if (trial.type === "battle") { await runBattle(trial, pc || D.byId(sel)); return; }
    await runItems(trial, () => makeItems(trial));
  }
  // ------------------------------------------------------------------ bataille de campagne (propre à la campagne : 3 manches, cartes du chapitre, IA réglée selon l'avancée)
  const BSTATS = [["power", "Puissance", "ch", 1], ["speed", "Vitesse", "km/h", 1], ["zero", "0 à 100", "s", -1]];
  const bval = (c, k) => Number(c && c.stats && c.stats[k]) || 0;
  const bwin = (a, b, k) => { const d = BSTATS.find((x) => x[0] === k)[3]; return a && b ? Math.sign((a - b) * d) : 0; };
  async function runBattle(trial, ch) {
    try { await C.catReady; } catch (_) { /* catalogue partiel */ }
    const G = window.MAGameCore, UI = window.MABattleUI, MC = window.MACards;
    if (!UI || !MC || !MC.cardHtml || !Array.isArray(C.cars)) { C.toast("La bataille n'est pas prête : réessaie dans un instant.", "err"); return; }
    const full = (c) => BSTATS.every(([k]) => bval(c, k) > 0);
    let pool = C.cars.filter((c) => c && full(c) && G && G.countryOf(c.brand) === ch.id);
    if (pool.length < 8) pool = C.cars.filter(full);
    if (pool.length < 8) { C.toast("Pas assez de voitures dans le catalogue pour cette bataille.", "err"); return; }
    const sortedBy = {}; BSTATS.forEach(([k]) => { sortedBy[k] = C.cars.map((c) => bval(c, k)).filter((v) => v > 0).sort((x, y) => x - y); });
    const pct = (c, k) => { const arr = sortedBy[k], v = bval(c, k); let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < v) lo = m + 1; else hi = m; } const p = arr.length ? lo / arr.length : 0; return BSTATS.find((x) => x[0] === k)[3] < 0 ? 1 - p : p; };
    const rating = (c) => BSTATS.reduce((t, [k]) => t + pct(c, k), 0) / BSTATS.length;
    const cfg = D.battleSetup(ch, trial), e = C.esc;
    const lvl = cfg.skill < 0.2 ? T("facile") : cfg.skill < 0.4 ? T("moyenne") : cfg.skill < 0.55 ? T("forte") : T("redoutable");
    let g = null, ov = null;
    const deal = () => {
      const sorted = pool.slice().sort((x, y) => rating(x) - rating(y)), lo = Math.floor(sorted.length * 0.2), hi = Math.ceil(sorted.length * 0.8);
      const hand = shuffle(sorted.slice(lo, hi)).slice(0, 3), ids = new Set(hand.map((c) => c.id)), rest = shuffle(pool.filter((c) => !ids.has(c.id))), foes = [];
      hand.forEach((c) => {
        const r = rating(c) + cfg.bias; let bi = -1, bd = 9;
        rest.forEach((x, i) => { const d = Math.abs(rating(x) - r); if (d < bd) { bd = d; bi = i; } });
        if (bi >= 0) foes.push(rest.splice(bi, 1)[0]);
      });
      g = { hand, foes: shuffle(foes), used: new Set(), foeUsed: new Set(), res: [], round: 0, me: 0, ai: 0, pick: -1, foePick: -1, stat: "", shown: false, msg: "", cls: "", prize: "", done: false };
    };
    const respond = (k) => {
      const mine = bval(g.hand[g.pick], k), free = g.foes.map((c, i) => i).filter((i) => !g.foeUsed.has(i));
      if (Math.random() > cfg.skill) return free[Math.floor(Math.random() * free.length)];
      const win = free.filter((i) => bwin(bval(g.foes[i], k), mine, k) > 0).sort((x, y) => bwin(bval(g.foes[x], k), bval(g.foes[y], k), k));
      return win.length ? win[0] : free.sort((x, y) => pct(g.foes[x], k) - pct(g.foes[y], k))[0];
    };
    const view = () => {
      if (!ov || !g) return;
      const total = g.hand.length, over = g.shown && g.round >= total - 1, my = g.pick >= 0 ? g.hand[g.pick] : null, foe = g.shown ? g.foes[g.foePick] : null, card = (c) => MC.cardHtml(c, { owned: true });
      const mark = { w: "l", l: "w", t: "t" }, pad = (a) => a.concat(Array(Math.max(0, total - a.length)).fill(""));
      const m = { ak: g.round + "-" + (g.shown ? 1 : 0) + "-" + (over ? 1 : 0) + "-" + g.pick, me: { name: "Toi", score: g.me, pips: pad(g.res) }, foe: { name: "Adversaire (IA)", score: g.ai, pips: pad(g.res.map((x) => mark[x])) },
        mid: T(ch.name) + " · " + T("Manche") + " " + Math.min(g.round + 1, total) + " / " + total, turn: g.shown ? "" : "me", myCard: my ? card(my) : "", foeCard: foe ? card(foe) : "", reveal: g.shown,
        note: `${T("IA")} ${lvl} · ${T("cartes du chapitre")}` };
      if (g.shown) {
        m.cmp = BSTATS.map(([k, label, unit, dir]) => { const a = bval(my, k), b = bval(foe, k), r = bwin(a, b, k); return { label, unit, my: a || "—", foe: b || "—", dir, hot: k === g.stat, win: r > 0 ? "me" : r < 0 ? "foe" : "tie" }; });
        if (!over) m.verdict = { cls: g.cls, text: g.msg };
      }
      if (over) {
        if (!g.done) {
          g.done = true; const st = D.battleStars(g.me, g.ai), fresh = award(trial, st);
          g.prize = st ? `${"★".repeat(st)}${"☆".repeat(3 - st)} · ${T(fresh ? "Épreuve validée" : "Victoire")}` : T("Pas cette fois : retente ta chance !"); panel();
        }
        m.end = { cls: g.me > g.ai ? "win" : g.me < g.ai ? "lose" : "tie", title: g.me > g.ai ? "Victoire !" : g.me < g.ai ? "Défaite" : "Match nul", sub: g.me + " – " + g.ai, prize: e(g.prize) };
        m.actions = [{ a: "close", label: T("Continuer"), primary: true }, { a: "again", label: T("Rejouer") }];
      } else if (g.shown) m.actions = [{ a: "next", label: T("Manche suivante"), primary: true }];
      else if (!my) { m.banner = { main: "C'est à toi !", sub: "Choisis la carte que tu joues" }; m.hand = g.hand.map((c, i) => ({ i, html: card(c), used: g.used.has(i), label: c.brand + " " + c.model })); }
      else { m.banner = { main: "C'est à toi !", sub: "Choisis la caractéristique" }; m.stats = BSTATS.map(([k, label, unit]) => ({ k, label, unit, val: bval(my, k) })); m.actions = [{ a: "unpick", label: T("Changer de carte") }]; }
      UI.render(ov.querySelector(".bt"), m);
    };
    const close = () => { document.removeEventListener("keydown", onKey); if (ov) ov.remove(); ov = null; document.body.classList.remove("tcg-open"); panel(); };
    const onKey = (ev) => { if (ev.key === "Escape") close(); };
    deal();
    if (g.hand.length < 3 || g.foes.length < 3) { C.toast("Pas assez de voitures dans le catalogue pour cette bataille.", "err"); return; }
    ov = document.createElement("div");
    ov.className = "tcg-overlay on bat"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", trial.title);
    ov.innerHTML = `<div class="tcg-stage"><div class="bt"></div><button type="button" class="cta-btn btn-ghost" data-act="close">${T("Quitter")}</button></div>`;
    document.body.appendChild(ov); document.body.classList.add("tcg-open"); document.addEventListener("keydown", onKey);
    ov.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]"), h = ev.target.closest("[data-h]"), st = ev.target.closest("[data-stat]");
      if (b) {
        const a = b.dataset.act;
        if (a === "close") close();
        else if (a === "again") { deal(); view(); }
        else if (a === "next") { g.round++; g.pick = -1; g.foePick = -1; g.stat = ""; g.shown = false; view(); }
        else if (a === "unpick" && !g.shown) { g.pick = -1; view(); }
      } else if (h && !g.shown && g.pick < 0 && !g.used.has(Number(h.dataset.h))) { g.pick = Number(h.dataset.h); view(); }
      else if (st && g.pick >= 0 && !g.shown) {
        const k = st.dataset.stat, s = BSTATS.find((x) => x[0] === k); g.stat = k; g.foePick = respond(k);
        const me = g.hand[g.pick], foe = g.foes[g.foePick], a = bval(me, k), bb = bval(foe, k), r = bwin(a, bb, k);
        g.shown = true; g.used.add(g.pick); g.foeUsed.add(g.foePick); g.res.push(r > 0 ? "w" : r < 0 ? "l" : "t");
        if (r > 0) { g.me++; g.cls = "win"; g.msg = `Manche gagnée ! ${s[1]} : ${a} ${s[2]} contre ${bb} ${s[2]}`; }
        else if (r < 0) { g.ai++; g.cls = "lose"; g.msg = `Manche perdue. ${s[1]} : ${a} ${s[2]} contre ${bb} ${s[2]}`; }
        else { g.cls = "tie"; g.msg = `Égalité (${s[1]})`; }
        view();
      }
    });
    view();
  }
  /** questions d'une épreuve ; renvoie null si le catalogue ne permet pas de la tirer */
  function makeItems(trial) {
    const LV = D.levelOf(trial.diff), nch = LV.choices;
    if (trial.type === "quiz") return trial.qs.map((q) => ({ q: q.q, opts: shuffle(q.a.map((t, i) => ({ t, good: i === 0 })).filter((o, i) => i === 0 || i <= nch - 1 || nch >= 4)) }));
    if (trial.type === "vf") return shuffle(trial.items).map((it) => ({ q: it.q, opts: [{ t: T("Vrai"), good: it.ok }, { t: T("Faux"), good: !it.ok }] }));
    const G = window.MAGameCore; if (!G || !Array.isArray(C.cars)) return null;
    const url = (c) => C.safeUrl ? C.safeUrl(c.image) : "";
    const pool = C.cars.filter((c) => c && c.image && url(c) && G.countryOf(c.brand) === trial.country);
    const label = (c) => (c.brand + " " + c.model).trim();
    if (trial.type === "guess") {
      const names = Array.from(new Set(pool.map(label))); if (pool.length < 8 || names.length < 8) return null;
      return pick(pool, 5).map((c) => {
        const same = names.filter((n) => n !== label(c) && n.split(" ")[0] === (c.brand || "").split(" ")[0]), others = names.filter((n) => n !== label(c) && same.indexOf(n) < 0);
        const wrong = (LV.id === "hard" || LV.id === "expert" ? pick(same, 2).concat(pick(others, 3)) : pick(others, 3)).slice(0, nch - 1);
        return { q: T("Quelle est cette voiture ?"), img: url(c), opts: shuffle([{ t: label(c), good: true }].concat(wrong.map((t) => ({ t, good: false })))) };
      });
    }
    const key = trial.type === "pm" ? (c) => Number(c.stats && c.stats.power) || 0 : (c) => G.yearOf(c) || 0;
    const ok = pool.filter((c) => key(c) > 0); if (ok.length < 10) return null;
    const better = trial.type === "pm" ? (x, y) => x > y : (x, y) => x < y;
    const near = trial.type === "pm" ? (x, y) => Math.max(x, y) / Math.min(x, y) < LV.gap : (x, y) => Math.abs(x - y) < LV.yearGap;
    const out = [], used = new Set();
    for (let tries = 0; tries < 400 && out.length < 5; tries++) {
      const [x, y] = pick(ok, 2); if (!x || !y || used.has(x.id) || used.has(y.id) || near(key(x), key(y))) continue;
      used.add(x.id); used.add(y.id);
      const w = better(key(x), key(y)) ? x : y, show = (c) => trial.type === "pm" ? key(c) + " ch" : String(key(c));
      out.push({ q: trial.type === "pm" ? T("Laquelle est la plus puissante ?") : T("Laquelle est la plus ancienne ?"), pic: true,
        opts: shuffle([x, y].map((c) => ({ t: label(c), img: url(c), good: c === w, reveal: show(c) }))) });
    }
    return out.length === 5 ? out : null;
  }
  async function runItems(trial, make) {
    if (trial.type !== "quiz" && trial.type !== "vf") { try { await C.catReady; } catch (_) { /* catalogue partiel */ } }
    const qs = make();
    if (!qs || !qs.length) { C.toast("Le catalogue n'est pas prêt : réessaie dans un instant.", "err"); return; }
    const e = C.esc;
    let items = qs, i = 0, ok = 0, locked = false, tmr = 0;
    const LV = D.levelOf(trial.diff);
    const ov = document.createElement("div");
    ov.className = "cp-run"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", trial.title);
    document.body.appendChild(ov); document.body.classList.add("tcg-open");
    const close = () => { clearTimeout(tmr); document.removeEventListener("keydown", onKey); ov.remove(); document.body.classList.remove("tcg-open"); panel(); };
    const onKey = (ev) => { if (ev.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    const view = () => {
      clearTimeout(tmr);
      if (i >= items.length) {
        const s = D.quizStars(ok, items.length, LV.pct), fresh = award(trial, s);
        ov.innerHTML = `<div class="cp-card cp-end"><h3>${s ? T("Épreuve validée !") : T("Pas tout à fait…")}</h3><div class="cp-bigstars">${[1, 2, 3].map((n) => star(n <= s)).join("")}</div>
          <p>${ok} / ${items.length} ${T("bonnes réponses")}${s ? "" : " · " + T("il en faut au moins") + " " + Math.ceil(items.length * LV.pct)}${fresh && s ? " · " + T("nouveau record") : ""}</p>
          <div class="cp-actions"><button type="button" class="cta-btn fill-btn" data-cp="close">${T("Continuer")}</button><button type="button" class="cta-btn btn-ghost" data-cp="again">${T("Rejouer")}</button></div></div>`;
        return;
      }
      const q = items[i], pic = !!q.pic;
      ov.innerHTML = `<div class="cp-card"><div class="cp-qhead"><span>${C.esc(trial.title)} · ${C.esc(T(LV.label))}</span><span>${i + 1} / ${items.length}</span></div><div class="xp-bar small"><i style="width:${Math.round((i / items.length) * 100)}%"></i></div>${LV.time ? `<div class="cp-timer" role="timer" aria-label="${LV.time} s"><i></i></div>` : ""}
        <h3 class="cp-q">${e(q.q)}</h3>${q.img ? `<img class="cp-qimg" src="${e(q.img)}" alt="" draggable="false">` : ""}
        <div class="cp-opts${pic ? " pics" : ""}">${q.opts.map((o, k) => `<button type="button" class="cp-opt${pic ? " pic" : ""}" data-k="${k}">${o.img ? `<img src="${e(o.img)}" alt="" draggable="false">` : ""}<span>${e(o.t)}</span>${o.reveal ? `<em hidden>${e(o.reveal)}</em>` : ""}</button>`).join("")}</div>
        <div class="cp-actions"><button type="button" class="cta-btn btn-ghost" data-cp="close">${T("Quitter")}</button></div></div>`;
      locked = false;
      if (LV.time) {
        const bar = ov.querySelector(".cp-timer i");
        if (bar) { bar.style.transition = "none"; bar.style.width = "100%"; requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = "width " + LV.time + "s linear"; bar.style.width = "0%"; })); }
        tmr = setTimeout(() => { if (locked || !ov.isConnected || i >= items.length) return; settle(-1); }, LV.time * 1000);
      }
    };
    /** valide la réponse k (-1 = temps écoulé) : bonne réponse en vert, puis question suivante */
    const settle = (k) => {
      if (locked || i >= items.length) return;
      locked = true; clearTimeout(tmr); const q = items[i];
      ov.querySelectorAll(".cp-opt").forEach((n, j) => { n.disabled = true; const r = n.querySelector("em"); if (r) r.hidden = false; if (q.opts[j].good) n.classList.add("good"); else if (j === k) n.classList.add("bad"); });
      if (k >= 0 && q.opts[k].good) ok++;
      setTimeout(() => { if (!ov.isConnected) return; i++; view(); }, q.pic ? 1500 : 900);
    };
    ov.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-cp],[data-k]"); if (!b) return;
      if (b.dataset.cp === "close") { close(); return; }
      if (b.dataset.cp === "again") { const n = make(); if (n) items = n; i = 0; ok = 0; view(); return; }
      settle(Number(b.dataset.k));
    });
    view();
    const f = ov.querySelector(".cp-opt"); if (f) f.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ page
  function setMode(m) {
    mode = m; tween = null; try { localStorage.setItem(MODE_KEY, m); } catch (_) { /* ignoré */ }
    const wrap = document.getElementById("cp-stage"); if (wrap) wrap.dataset.mode = m;
    const hint = document.getElementById("cp-hint"); if (hint) hint.textContent = m === "globe" ? T("Fais tourner le globe, touche une épingle pour choisir un chapitre.") : T("Pince ou molette pour zoomer, glisse pour te déplacer, touche une épingle pour choisir un chapitre.");
    document.querySelectorAll("[data-cpmode]").forEach((b) => { const on = b.dataset.cpmode === m; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    kick();
  }
  function shell() {
    const root = document.getElementById("campaign-root"); if (!root) return;
    const [got, total] = globalStars();
    const HA = window.MAEmoji && window.MAEmoji.hubArt, cur = D.current(done), pct = total ? Math.max(got ? 1 : 0, Math.round(100 * got / total)) : 0;
    const hero = `<section class="bq-w pj-hero cp-hero"><div class="bq-wt"><small>${T("Étoiles gagnées")}</small><b class="cp-global" data-no-i18n>${got}<i>/ ${total}</i></b><span class="pj-bar"><u style="width:${pct}%"></u></span><p>${cur ? `${T("Histoire en cours")} : <b>${C.esc(T(cur.name))}</b>` : T("Choisis un pays et commence ton voyage.")}</p><div class="bq-wa"><button type="button" data-cp-go>${T(got ? "Continuer" : "Commencer")}</button><a href="#/jouer/minijeux">${T("Entraînement")}</a></div></div>${HA && HA.drapeau ? HA.drapeau() : ""}</section>`;
    root.innerHTML = `<div class="bq cp">${hero}<div class="cp-layout">
      <section class="cp-stage-wrap" aria-label="${T("Carte du monde")}">
        <div class="cp-bar"><div class="fx-quick" role="group" aria-label="${T("Affichage")}"><button type="button" class="fx-chip" data-cpmode="globe" aria-pressed="false">${T("Globe")}</button><button type="button" class="fx-chip" data-cpmode="flat" aria-pressed="false">${T("Carte plate")}</button></div></div>
        <div class="cp-stage" id="cp-stage" data-mode="${mode}"><canvas id="cp-canvas" tabindex="0" role="img" aria-label="${T("Globe interactif : touche une épingle pour ouvrir un chapitre")}"></canvas><div class="cp-zoom" role="group" aria-label="${T("Zoom")}"><button type="button" data-cpz="in" aria-label="${T("Zoom avant")}">+</button><button type="button" data-cpz="out" aria-label="${T("Zoom arrière")}">&minus;</button><button type="button" data-cpz="reset" aria-label="${T("Réinitialiser le zoom")}">&#8634;</button></div><p class="cp-load" id="cp-load">${T("Chargement de la carte…")}</p></div>
        <p class="cp-hint" id="cp-hint"></p>
      </section>
      <section class="cp-side" id="cp-panel" aria-live="polite"></section></div></div>`;
    Object.assign(view, homeView()); clampFlat(); bindCanvas(cv());
    if (root.dataset.on) { /* déjà à l'écoute : la page est redessinée à chaque arrivée, un clic ne doit compter qu'une fois */ } else { root.dataset.on = "1"; root.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-cp-go]")) {   // reprend l'histoire là où elle s'est arrêtée
        const c0 = D.current(done), ch = c0 ? D.byId(c0.id) : D.byId(sel), lv = c0 ? c0.lv : defaultLevel(ch), i = D.nextTrial(ch, done, lv), tr = i >= 0 && D.trialsOf(ch, lv)[i];
        sel = ch.id; lvl = lv; panel(); flyTo(ch); if (tr) play(tr); return;
      }
      const m = ev.target.closest("[data-cpmode]"); if (m) { setMode(m.dataset.cpmode); return; }
      const z = ev.target.closest("[data-cpz]");
      if (z) { const c = cv(), w = c.clientWidth / 2, h = c.clientHeight / 2; if (z.dataset.cpz === "reset") { const far = mode === "flat" ? view.fk <= 1.05 : view.k <= 1.05; Object.assign(view, far ? homeView() : WORLD); clampFlat(); tween = null; } else zoomAt(z.dataset.cpz === "in" ? 1.5 : 1 / 1.5, w, h); kick(); return; }
      const lb = ev.target.closest("[data-cplv]");
      if (lb) { if (!D.levelUnlocked(lb.dataset.cplv, done)) { const k = D.LEVELS.findIndex((l) => l.id === lb.dataset.cplv); C.toast(T("Termine tous les pays en") + " " + T(D.LEVELS[k - 1].label) + " " + T("pour ouvrir cette difficulté."), "err"); return; } lvl = lb.dataset.cplv; try { localStorage.setItem(LV_KEY, lvl); } catch (_) { /* ignoré */ } panel(); draw(); return; }
      const t = ev.target.closest("[data-trial]"); if (!t) return;
      const ch = D.byId(sel), trial = ch && D.trialsOf(ch, lvl).find((x) => x.id === t.dataset.trial); if (trial) play(trial);
    }); }
    setMode(mode); panel();
    loadGeo().then(() => { const l = document.getElementById("cp-load"); if (l) l.remove(); kick(); }).catch(() => { const l = document.getElementById("cp-load"); if (l) l.textContent = T("Carte indisponible : les chapitres restent accessibles ci-dessous."); });
  }
  function enter() {
    active = true; done = merge(loadLocal(), done);
    let m = null; try { m = localStorage.getItem(MODE_KEY); } catch (_) { /* ignoré */ }
    const slow = (navigator.connection && navigator.connection.saveData) || (navigator.hardwareConcurrency || 4) <= 2;
    mode = m === "flat" || m === "globe" ? m : slow || reduce() ? "flat" : "globe";
    colors(); shell(); kick();
    if (mode === "globe") { const ch = D.byId(sel); if (ch) { view.lon = ch.lon - 40; view.lat = 20; view.k = 1; flyTo(ch); } }
    loadRemote().then(() => { if (active) { panel(); const g = document.querySelector(".cp-global"); if (g) { const [got, total] = globalStars(); g.innerHTML = `${got}<i>/ ${total}</i>`; const u = document.querySelector(".cp-hero .pj-bar > u"); if (u) u.style.width = Math.max(got ? 1 : 0, Math.round(100 * got / total)) + "%"; } } });
  }
  function leave() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; const r = document.getElementById("campaign-root"); if (r) r.innerHTML = ""; }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
  window.addEventListener("resize", () => { if (active) kick(); });
  window.addEventListener("ma:theme", () => { col = null; kick(); });

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("campaign", { enter, leave });
  });
})();
