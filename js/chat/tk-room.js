/**
 * MOTORAUTO — chat, conversation affichée : fil des messages, défilement, actions, recherche, messages épinglés.
 * Le fil est un conteneur « column-reverse » : son origine est le BAS. Une photo qui se charge, le clavier qui s'ouvre ou des messages plus
 * anciens ajoutés en haut ne font donc jamais sauter l'écran. Chaque conversation garde son propre fil : y revenir est instantané.
 */
(function () {
  "use strict";
  const K = window.MATalkKit, MA = window.MA, esc = MA.esc, T = K.T, KEEP = 6;
  const R = K.view = { room: null, el: null, open, close, mount, draw, jump };
  const panes = new Map();   // clé → { el, inner, blocks, room }
  let stage = null, head = null, top = null, jumpBtn = null, below = 0, clubStop = null, club = null, find = null;
  const q = (s) => R.el.querySelector(s), touch = () => matchMedia("(pointer: coarse)").matches, calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.anim === "reduced";
  const pane = () => (R.room ? panes.get(R.room.key) : null), away = (p) => -p.el.scrollTop > 90;   // origine en bas : scrollTop vaut 0 en bas, négatif au-dessus

  function mount(el) {
    R.el = el;
    el.innerHTML = `<header class="tk-head"><button type="button" class="tk-round tk-back" data-tk="back" aria-label="${T("Retour")}">${K.ic.back}</button><button type="button" class="tk-who" data-tk="who"><span class="tk-pic"></span><span class="tk-rt"><b data-no-i18n></b><small></small></span></button><button type="button" class="tk-round" data-tk="bg" aria-label="${T("Personnaliser la conversation")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.400 0 2-.9 2-1.900 0-1.500-1-1.700-1-2.900 0-1 .8-1.700 1.900-1.700H17a3.500 3.500 0 0 0 3.500-3.500c0-3.900-3.800-7-8.500-7z"/><circle cx="7.800" cy="11.500" r=".9" fill="currentColor"/><circle cx="11" cy="7.800" r=".9" fill="currentColor"/><circle cx="15.500" cy="8.800" r=".9" fill="currentColor"/></svg></button><button type="button" class="tk-round" data-tk="find" aria-label="${T("Rechercher dans la conversation")}">${K.ic.search}</button></header>
      <div class="tk-top"></div><div class="tk-stage"><button type="button" class="tk-jump" data-tk="down" aria-label="${T("Aller au dernier message")}" hidden>${K.ic.down}<span></span></button></div><footer class="tk-foot"></footer>`;
    { const bars = [q(".tk-head"), q(".tk-top")], fit = () => { const h = bars.reduce((a, b) => a + b.offsetHeight, 0); if (h) el.style.setProperty("--tkh", h + "px"); }; if (window.ResizeObserver) { const o = new ResizeObserver(fit); bars.forEach((b) => o.observe(b)); } fit(); }   // les messages passent sous la barre
    stage = q(".tk-stage"); head = q(".tk-head"); top = q(".tk-top"); jumpBtn = q(".tk-jump"); K.write.mount(q(".tk-foot"));
    K.when("room", (r) => draw(r)); K.when("seen", (r) => draw(r)); K.when("people", () => { header(); draw(R.room); }); K.when("lists", header);
    K.when("progress", (u) => { const e = el.querySelector(`[data-up="${u.id}"] .tk-prog`); if (e) e.style.setProperty("--p", Math.round(u.p * 100)); });
    document.addEventListener("ma:blocks", () => { panes.forEach((p) => { p.blocks.clear(); p.inner.textContent = ""; }); if (R.room) draw(R.room); });
    gestures(stage);
  }
  // ------------------------------------------------------------------ ouvrir / quitter
  function open(c) {
    const r = K.room(c); if (R.room === r) { header(); return r; } leave();
    r.since = MA.unread.has(r.key) ? MA.unread.lastRead(r.key) : 0; r.unreadAt = 0; R.room = r; below = 0; jumpBtn.hidden = true;
    let p = panes.get(r.key);
    if (!p) {
      const el = document.createElement("div"); el.className = "tk-pane"; el.setAttribute("role", "log"); el.setAttribute("aria-live", "polite"); el.setAttribute("aria-label", T("Messages")); el.tabIndex = 0;
      const inner = document.createElement("div"); inner.className = "tk-in"; el.appendChild(inner); p = { el, inner, blocks: new Map(), room: r }; panes.set(r.key, p); stage.prepend(el);
      let sr = 0; el.addEventListener("scroll", () => { if (sr) return; sr = requestAnimationFrame(() => { sr = 0; scrolled(p); }); }, { passive: true });
      if (panes.size > KEEP) { const old = Array.from(panes.keys()).find((k) => k !== r.key); const o = panes.get(old); o.el.remove(); panes.delete(old); }
    } else { panes.delete(r.key); panes.set(r.key, p); }
    panes.forEach((x) => { x.el.hidden = x !== p; }); p.el.classList.add("in"); setTimeout(() => p.el.classList.remove("in"), 420);
    header(); draw(r); p.el.scrollTop = 0; r.start(); r.markSeen(); K.write.load(r); pins();
    return r;
  }
  function leave() { const r = R.room; if (!r) return; K.write.save(r); r.rest(); R.room = null; if (clubStop) clubStop(); clubStop = null; club = null; endFind(); top.textContent = ""; K.menu.close(); K.stopVoice(); }
  function close() { leave(); }

  // ------------------------------------------------------------------ en-tête
  function header() {
    const r = R.room; if (!r) return; if (K.bg) K.bg.paint(R.el, r.key); const c = r.c, dm = c.type === "private", who = q(".tk-who"), pic = who.querySelector(".tk-pic"), small = who.querySelector("small"), name = K.name(c);
    const h = dm ? `<img class="tk-av" src="${esc(K.avatar(c.id))}" alt="" data-fallback="avatar" data-uid="${esc(c.id)}">` : K.art[c.type]; if (pic.__h !== h) { pic.__h = h; pic.innerHTML = h; } pic.classList.toggle("art", !dm);
    who.querySelector("b").textContent = name; who.disabled = !(dm || c.type === "club"); who.setAttribute("aria-label", dm ? name + " : " + T("voir le profil") : name);
    const k = c.type === "club" ? K.club(c.id) : null, sub = dm ? T("Message privé") : c.type === "global" ? T("Tous les pilotes") : c.type === "club" ? T("Réservé au club") + (k && k.viceName ? " · " + k.viceName : "") : T("Canal thématique");
    if (small.dataset.k !== r.key) { small.dataset.k = r.key; small.textContent = sub; small.classList.remove("on"); }
    if (dm && window.MAPresence) window.MAPresence.get(c.id).then((p) => { if (p && R.room === r) { small.textContent = T(p.text); small.classList.toggle("on", !!p.online); } });
    K.write.hint(name, dm);
  }

  // ------------------------------------------------------------------ fil
  function rows(r) {
    const out = [], group = r.c.type !== "private", peer = group ? "" : K.name(r.c), l = r.list().filter((m) => !K.blocked(m.uid)); let day = "", bar = !r.since;
    const near = (a, b) => a && b && a.uid === b.uid && Math.abs(K.at(a) - K.at(b)) < 300000 && new Date(K.at(a)).toDateString() === new Date(K.at(b)).toDateString();
    if (r.more) out.push(["older", `<div class="tk-older"><span class="ma-load" aria-hidden="true"></span></div>`]);
    l.forEach((m, i) => {
      const t = K.at(m), d = new Date(t).toDateString(); if (d !== day) { day = d; out.push(["d" + d, `<div class="tk-day"><span>${esc(K.day(t))}</span></div>`]); }
      let cut = false; if (!bar && t > r.since && m.uid !== K.me()) { bar = true; cut = true; out.push(["new", `<div class="tk-new"><span>${T("Nouveaux messages")}</span></div>`]); }
      out.push([m.id, K.msgHtml(m, { first: cut || !near(l[i - 1], m), last: !near(m, l[i + 1]), peer }, group)]);
    });
    r.uploads.forEach((u) => out.push([u.id, K.upHtml(u)]));
    const s = l.length ? receipt(r, l[l.length - 1]) : ""; if (s) out.push(["seen", `<div class="tk-seen" role="status">${s}</div>`]);
    if (r.typers.size) out.push(["typing", K.typeHtml(Array.from(r.typers.values()).map((x) => x.name), group)]);
    return out;
  }
  function receipt(r, last) {
    if (last.wait || r.uploads.length) return ""; const at = K.at(last);
    if (r.c.type === "private") return last.uid !== K.me() ? "" : r.seenAt >= at - 1500 ? T("Vu") + " · " + esc(K.time(r.seenAt)) : T("Envoyé");
    const w = Array.from(r.group.entries()).filter(([u, v]) => u !== K.me() && u !== last.uid && v.at >= at - 1500).sort((a, b) => b[1].at - a[1].at).map(([, v]) => v.name);
    return w.length ? T("Vu par") + ` <span data-no-i18n>${w.slice(0, 3).map(esc).join(", ")}</span>` + (w.length > 3 ? " +" + (w.length - 3) : "") : "";
  }
  let dr = 0; const dirty = new Set();
  /** un seul dessin par image, quel que soit le nombre d'événements reçus */
  function draw(r) { if (!r || !panes.has(r.key)) return; dirty.add(r); if (r === R.room && !panes.get(r.key).inner.childElementCount) { flush(); return; } if (!dr) dr = requestAnimationFrame(flush); }
  function flush() { cancelAnimationFrame(dr); dr = 0; const l = Array.from(dirty); dirty.clear(); l.forEach(paint); }
  function paint(r) {
    const p = panes.get(r.key); if (!p) return; const cur = R.room === r;
    if (r.err && !r.msgs.size) { p.blocks.clear(); p.inner.innerHTML = `<div class="tk-void"><b>${T("Impossible de charger cette conversation.")}</b><p>${T(r.err)}</p><button type="button" class="cta-btn btn-ghost" data-tk="retry">${T("Réessayer")}</button></div>`; return; }
    if (!r.msgs.size && !r.uploads.length) { p.blocks.clear(); p.inner.innerHTML = r.ready ? `<div class="tk-void">${K.art[r.c.type] || K.art.global}<b>${T("Aucun message pour l'instant")}</b><p>${T(r.c.type === "private" ? "Lance la discussion avec un premier message." : "Sois le premier à écrire dans ce canal.")}</p></div>` : K.skeleton(); if (cur) K.write.lock(!!r.err); return; }
    if (!p.blocks.size) p.inner.textContent = "";
    const up = cur && away(p), first = !p.painted, list = rows(r), next = new Map(); let mark = null, y = 0;
    if (up) { const b = p.el.getBoundingClientRect().top; for (const e of p.inner.children) if (e.dataset.id && e.getBoundingClientRect().bottom > b) { mark = e.dataset.id; y = e.getBoundingClientRect().top; break; } }
    const lastId = list.length ? [...list].reverse().find((x) => r.msgs.has(x[0])) : null, fresh = !!lastId && !first && !p.blocks.has(lastId[0]);
    let ref = p.inner.firstElementChild;
    for (const [k, html] of list) {
      const o = p.blocks.get(k); let el = o && o.el;
      if (!o || o.html !== html) {
        const t = document.createElement("template"); t.innerHTML = html.trim(); const n = t.content.firstElementChild;
        if (el) { reuse(el, n); if (el === ref) ref = n; el.replaceWith(n); } else if (!first && k === (lastId && lastId[0]) && !calm()) n.classList.add("pop");
        el = n;
      }
      if (el === ref) ref = ref.nextElementSibling; else p.inner.insertBefore(el, ref); next.set(k, { el, html });
    }
    p.blocks.forEach((o, k) => { if (!next.has(k)) o.el.remove(); }); p.blocks = next; p.painted = true;
    if (window.MACosm) window.MACosm.decorate(p.inner);
    if (up && mark) { const e = p.blocks.get(mark); if (e) { const d = e.el.getBoundingClientRect().top - y; if (Math.abs(d) > 1) p.el.scrollTop += d; } }
    if (cur && !up && p.el.scrollTop && !first) p.el.scrollTop = 0;   // on lisait le bas : on y reste collé
    if (!cur) return; const m = lastId && r.msgs.get(lastId[0]);
    if (fresh && m) { if (m.uid === K.me()) toEnd(); else if (up) { below++; jumpState(); } }
    if (first && r.since) { const n = p.blocks.get("new"); if (n) { const d = n.el.getBoundingClientRect().top - p.el.getBoundingClientRect().top - head.offsetHeight - top.offsetHeight - 40; if (d < 0) p.el.scrollTop += d; } }
    if (!document.hidden) { MA.unread.setActive(r.key); if (m && m.uid !== K.me()) r.markSeen(); }
    K.write.lock(false);
  }
  /** la photo ou le vocal déjà chargé change de bloc sans être rechargé */
  function reuse(a, b) { a.querySelectorAll("img, .tk-voice").forEach((x) => { const s = x.matches("img") ? Array.from(b.querySelectorAll("img")).find((y) => y.getAttribute("src") === x.getAttribute("src") && y.className.split(" ")[0] === x.className.split(" ")[0]) : b.querySelector(".tk-voice"); if (s && (x.matches(".tk-voice") ? x.dataset.src === s.dataset.src : true)) s.replaceWith(x); }); }
  function scrolled(p) {
    if (!R.room || p.room !== R.room) return; const el = p.el; if (!away(p)) below = 0; jumpState();
    if (R.room.more && !R.room.busy && el.scrollHeight - el.clientHeight + el.scrollTop < 700) R.room.older();
  }
  function jumpState() { const p = pane(); jumpBtn.hidden = !p || !away(p); jumpBtn.querySelector("span").textContent = below ? String(below) : ""; }
  function toEnd(smooth) { const p = pane(); if (p) p.el.scrollTo({ top: 0, behavior: smooth && !calm() ? "smooth" : "auto" }); below = 0; }
  R.toEnd = toEnd;
  async function jump(id) {
    const r = R.room, p = pane(); if (!r || !p) return false;
    for (let i = 0; i < 8 && !r.msgs.has(id) && r.more; i++) await r.older();
    flush(); const o = p.blocks.get(id); if (!o || R.room !== r) { MA.toast(T("Ce message n'est plus disponible."), "err"); return false; }
    o.el.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); o.el.classList.remove("flash"); void o.el.offsetWidth; o.el.classList.add("flash"); setTimeout(() => o.el.classList.remove("flash"), 1800); return true;
  }

  // ------------------------------------------------------------------ recherche dans la conversation
  function endFind() { if (find) find.remove(); find = null; }
  R.find = () => {
    if (find) { endFind(); return; } const r = R.room; let deep = null, t = 0;
    find = document.createElement("div"); find.className = "tk-findbar"; find.innerHTML = `<label class="tk-search">${K.ic.search}<input type="search" autocomplete="off" placeholder="${T("Rechercher dans cette conversation…")}" aria-label="${T("Rechercher dans cette conversation")}"></label><div class="tk-hits" hidden></div>`;
    top.prepend(find); const i = find.querySelector("input"), out = find.querySelector(".tk-hits"), nz = (s) => K.C.normalize(String(s || ""));
    const run = () => {
      const n = nz(i.value.trim()); out.hidden = n.length < 2; if (n.length < 2) return; const src = deep || r.list(), hits = src.filter((m) => m.text && nz(m.text).includes(n)).sort((a, b) => K.at(b) - K.at(a)).slice(0, 40);
      out.innerHTML = (hits.map((m) => `<button type="button" data-tk="hit" data-id="${esc(m.id)}"><small data-no-i18n>${esc(m.pilot || "Pilote")} · ${esc(K.short(K.at(m)))}</small><span data-no-i18n>${esc(String(m.text).slice(0, 140))}</span></button>`).join("") || `<p>${T("Aucun résultat.")}</p>`) + (deep || !r.more ? "" : `<button type="button" class="deep" data-tk="deep">${T("Chercher plus loin dans l'historique")}</button>`);
    };
    i.addEventListener("input", () => { clearTimeout(t); t = setTimeout(run, 160); });
    find.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-tk]"); if (!b) return; if (b.dataset.tk === "hit") { const id = b.dataset.id; endFind(); jump(id); }
      else { b.disabled = true; b.textContent = T("Chargement…"); try { const s = await K.col(r.c).orderBy("timestamp", "desc").limit(600).get(); deep = s.docs.map((d) => Object.assign({}, d.data(), { id: d.id })); } catch (_) { deep = null; MA.toast(T("Impossible de charger l'historique."), "err"); } run(); }
    });
    i.focus();
  };

  // ------------------------------------------------------------------ messages épinglés (clubs)
  function pins() {
    const c = R.room.c; if (c.type !== "club") return;
    clubStop = K.C.db.collection("clubs").doc(c.id).onSnapshot((d) => {
      club = d.exists ? d.data() : null; const l = ((club && club.pins) || []).slice(0, 3); let b = top.querySelector(".tk-pins"); if (!l.length) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement("div"); b.className = "tk-pins"; top.appendChild(b); }
      b.innerHTML = l.map((p) => `<div><button type="button" data-tk="goto" data-id="${esc(p.id)}">${K.ic.pin}<span data-no-i18n><b>${esc(p.name || "Pilote")}</b> ${esc(p.text || "")}</span></button>${K.staff(c) ? `<button type="button" class="x" data-tk="unpin" data-id="${esc(p.id)}" aria-label="${T("Désépingler")}">${K.ic.close}</button>` : ""}</div>`).join("");
    }, () => {});
  }
  R.pin = (id, on) => {
    const c = R.room.c, cur = (club && club.pins) || [], m = R.room.msgs.get(id), l = on ? (cur.some((p) => p.id === id) || !m ? cur : [{ id, text: String(K.snippet(m)).slice(0, 140), name: String(m.pilot || "Pilote").slice(0, 40) }].concat(cur)) : cur.filter((p) => p.id !== id);
    K.C.db.collection("clubs").doc(c.id).update({ pins: l.slice(0, 3) }).catch(() => MA.toast(T("Impossible d'épingler"), "err"));
  };

  // ------------------------------------------------------------------ gestes : appui long = actions, glisser vers la droite = répondre, deux touches = ❤️
  function gestures(el) {
    let x0 = 0, y0 = 0, msg = null, hold = 0, mode = "", tapAt = 0, tapId = "", dx = 0;
    const end = () => { clearTimeout(hold); if (msg && mode === "swipe") { const b = msg, go = dx > 62; b.classList.remove("swipe"); b.style.removeProperty("--dx"); b.classList.remove("go"); if (go) K.write.reply(b.dataset.id); } msg = null; mode = ""; dx = 0; };
    el.addEventListener("touchstart", (e) => {
      end(); if (e.touches.length !== 1) return; const m = e.target.closest(".tk-m[data-id]"); if (!m) return; const t = e.touches[0]; msg = m; x0 = t.clientX; y0 = t.clientY; const id = m.dataset.id, tg = e.target;
      if (tg.closest("a, .tk-rx, .tk-acts")) return; hold = setTimeout(() => { if (!msg || mode) return; mode = "held"; K.menu.open(id, msg); }, 420);
    }, { passive: true });
    el.addEventListener("touchmove", (e) => {
      if (!msg) return; const t = e.touches[0]; dx = t.clientX - x0; const dy = Math.abs(t.clientY - y0);
      if (!mode) { if (dy > 9 || dx < -12) { clearTimeout(hold); mode = "scroll"; } else if (dx > 14 && x0 > 28) { clearTimeout(hold); mode = "swipe"; msg.classList.add("swipe"); } }
      if (mode === "swipe") { msg.style.setProperty("--dx", Math.max(0, Math.min(84, dx * .8)) + "px"); msg.classList.toggle("go", dx > 62); }
    }, { passive: true });
    el.addEventListener("touchend", (e) => {
      if (mode === "held") { if (e.cancelable) e.preventDefault(); end(); return; }
      if (msg && !mode && !e.target.closest("a, button")) { const id = msg.dataset.id, n = Date.now(); if (tapId === id && n - tapAt < 320) { R.room.react(id, "❤️"); tapAt = 0; } else { tapAt = n; tapId = id; } }
      end();
    }); el.addEventListener("touchcancel", end);
    el.addEventListener("contextmenu", (e) => { const m = e.target.closest(".tk-m[data-id]"); if (!m || e.target.closest("a, img")) { if (m && touch()) e.preventDefault(); return; } e.preventDefault(); if (!touch()) K.menu.open(m.dataset.id, m, e); });
    el.addEventListener("dblclick", (e) => { const m = e.target.closest(".tk-m[data-id]"); if (m && !touch() && !e.target.closest("a, button")) { R.room.react(m.dataset.id, "❤️"); const s = getSelection(); if (s) s.removeAllRanges(); } });
  }
})();
