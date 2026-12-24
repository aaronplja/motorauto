/**
 * MOTORAUTO — petite bannière quand un message ou une notification arrive, sur tout le site : photo, nom, début du message.
 * Elle descend sous la barre du haut, s'efface seule, s'ouvre au toucher et se chasse d'un glissement vers le haut ou le côté.
 * Muette quand elle n'apporte rien : liste des discussions déjà à l'écran, story ouverte, onglet caché.
 */
(function () {
  "use strict";
  const LIFE = 5200, pics = new Map(); let C = null, el = null, timer = 0, cur = "", act = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => window.MA.esc(String(s == null ? "" : s));
  async function pic(uid) {
    if (!uid || !C) return ""; if (pics.has(uid)) return pics.get(uid); const K = window.MATalkKit, p = K && K.pilots && K.pilots.get(uid); let u = p ? p.avatar : null;
    if (u == null) try { const d = await C.db.collection("users").doc(uid).get(); u = d.exists ? d.data().avatar : ""; } catch (_) { u = ""; }
    pics.set(uid, u || ""); return u || "";
  }
  const useless = (n) => { const de = document.documentElement; return document.hidden || de.classList.contains("sty-on") || (n.type === "dm" && de.classList.contains("on-chat") && (!de.classList.contains("chat-conv") || matchMedia("(min-width: 1000px)").matches)); };
  function top() { const h = document.querySelector(".app-header"), r = h && h.getBoundingClientRect(); return r && r.height && r.bottom > 20 && !document.documentElement.classList.contains("chat-conv") ? Math.round(r.bottom + 8) : 0; }
  function hide(way) { clearTimeout(timer); if (!el) return; const e = el; el = null; cur = ""; e.classList.add(way || "bye"); setTimeout(() => e.remove(), 320); }
  function arm() { clearTimeout(timer); timer = setTimeout(hide, LIFE); }
  async function show(n, label, go) {
    if (useless(n)) return; const sys = !n.fromUid || n.from === "MOTORAUTO", src = sys ? "" : await pic(n.fromUid); if (useless(n)) return; act = go;
    const dm = n.type === "dm", inner = `${sys ? `<span class="nb-av sys">${window.MA.LOGO}</span>` : C.avatarImg(src, "nb-av")}<span class="nb-t"><b${dm ? " data-no-i18n" : ""}>${esc(dm ? n.from || "Pilote" : label)}</b>${n.text ? `<span data-no-i18n>${esc(n.text)}</span>` : ""}</span>${dm ? `<em>${T("Répondre")}</em>` : ""}`;
    if (el && cur === n.type + n.fromUid) { el.querySelector(".nb-b").innerHTML = inner; el.classList.remove("again"); void el.offsetWidth; el.classList.add("again"); arm(); return; }
    if (el) { el.remove(); el = null; }
    cur = n.type + n.fromUid; el = document.createElement("div"); el.className = "nb"; el.setAttribute("role", "status"); el.dataset.noIcons = ""; el.dataset.noicons = ""; const y = top(); if (y) el.style.top = y + "px"; else el.classList.add("edge");
    el.innerHTML = `<button type="button" class="nb-b">${inner}</button>`; document.body.appendChild(el); touch(el); arm();
  }
  function touch(e) {
    let p = null, moved = false; const b = e.firstElementChild;
    e.addEventListener("pointerdown", (ev) => { p = { x: ev.clientX, y: ev.clientY, id: ev.pointerId }; moved = false; clearTimeout(timer); });
    e.addEventListener("pointermove", (ev) => { if (!p || ev.pointerId !== p.id) return; const dx = ev.clientX - p.x, dy = Math.min(0, ev.clientY - p.y); if (Math.abs(dx) > 8 || dy < -8) { moved = true; b.style.transition = "none"; b.style.transform = Math.abs(dx) > -dy ? `translateX(${dx}px)` : `translateY(${dy}px)`; b.style.opacity = String(Math.max(.2, 1 - Math.max(Math.abs(dx) / 260, -dy / 120))); } });
    const up = (ev) => { if (!p) return; const dx = ev.clientX - p.x, dy = ev.clientY - p.y; p = null; if (el !== e) return; if (moved && (Math.abs(dx) > 80 || dy < -28)) { hide("gone"); return; } b.style.transition = b.style.transform = b.style.opacity = ""; arm(); };
    e.addEventListener("pointerup", up); e.addEventListener("pointercancel", up); e.addEventListener("mouseenter", () => clearTimeout(timer)); e.addEventListener("mouseleave", () => { if (el === e) arm(); });
    b.addEventListener("click", () => { if (moved) return; const f = act; hide(); if (f) f(); });
  }
  window.MA.register("NotifBanner", { show, hide, pic, peek: (uid) => pics.get(uid) });
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; document.addEventListener("ma:auth", () => { hide(); pics.clear(); }); });
})();
