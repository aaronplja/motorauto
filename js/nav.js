/**
 * MOTORAUTO — navigation v3 : Accueil · Catalogue · Jouer · Chat · Pilotes. Ce fichier gère le menu « Mon compte » (bouton du compte, en haut à droite) : raccourcis, administration, réglages, contact, légal, déconnexion.
 * Un panneau qui arrive de la droite, sur mobile comme sur ordinateur ; il se ferme aussi en le poussant vers la droite.
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let layer = null, lastFocus = null;

  const ICON = {
    car: '<path d="M3.5 16v-3.2c0-.8.5-1.4 1.2-1.7L7 7.5c.3-.5.9-.8 1.5-.8h6.4c.6 0 1.2.3 1.5.8l1.8 3.3 1.8.7c.8.3 1.3 1 1.3 1.8V16"/><path d="M3.5 16h2M9.5 16h5M18.5 16h2"/><path d="M7.5 14.6a2 2 0 1 0 .01 0zM16.5 14.6a2 2 0 1 0 .01 0z" fill="currentColor" fill-opacity=".16"/>',
    garage: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    cards: '<rect x="3" y="5" width="12" height="16" rx="2" transform="rotate(-8 9 13)"/><path d="M9 3.5h8a2 2 0 0 1 2 2V17"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.6"/><path d="M17 14.2c2.6.2 4.5 2 4.5 5"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    bar: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v3M12 19.5v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1.5 12h3M19.5 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    news: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 16h7M9 8.5h3"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    heart: '<path d="M12 20.500S3.500 15.600 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6.300-8.500 11.200-8.500 11.200z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>'
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

  function ctx() { try { return window.MAApp && window.MAApp.ctx ? window.MAApp.ctx() : {}; } catch (_) { return {}; } }
  const row = (href, icon, label, extra, attrs) => `<a class="me-row" href="${href}" ${attrs || ""}><span class="me-ico">${ico(icon)}</span><span class="me-label">${label}</span>${extra || ""}<i class="me-chev" aria-hidden="true">›</i></a>`;
  const btnRow = (act, icon, label, cls) => `<button type="button" class="me-row ${cls || ""}" data-me="${act}"><span class="me-ico">${ico(icon)}</span><span class="me-label">${label}</span><i class="me-chev" aria-hidden="true">›</i></button>`;

  function build() {
    const c = ctx(), user = c.user, p = c.profile || {};
    const unread = window.MA && MA.unread ? MA.unread.count() : 0;
    const av = window.MA && MA.safeUrl ? MA.safeUrl(p.avatar) : "";
    const cover = window.MA && MA.safeUrl ? MA.safeUrl(p.carPhoto) || av : "", badge = (n) => (n ? `<span class="me-badge">${n}</span>` : "");
    const head = user
      ? `<a class="me-card" href="#/pilotes" data-me="close-link" aria-label="Voir mon profil"><i class="me-cover" aria-hidden="true">${cover ? `<img src="${esc(cover)}" alt="">` : ""}</i><span class="me-avatar">${av ? `<img src="${esc(av)}" alt="" data-fallback="avatar">` : ico("user")}</span><div class="me-who"><b>${esc(p.username || user.displayName || "Pilote")}</b><small>${c.isAdmin ? "Administrateur" : "Voir mon profil"}</small></div></a>`
      : `<div class="me-card guest"><i class="me-cover" aria-hidden="true"></i><div class="me-who"><b>Bienvenue sur MOTORAUTO</b><small>Connecte-toi pour ton garage, tes cartes et le chat.</small></div><button type="button" class="cta-btn me-login" data-me="login">Connexion</button></div>`;
    const tile = (href, icon, label) => `<a class="me-row me-tile" href="${href}"><span class="me-ico">${ico(icon)}</span><span class="me-label">${label}</span></a>`, pro = c.isAdmin && Number(document.body.dataset.proTodo) ? Number(document.body.dataset.proTodo) : 0, g = $("guide-btn");
    const rows = [
      c.isAdmin ? row("#/admin", "shield", "Administration", badge(window.MAAdminTodo && MAAdminTodo.count())) : "",
      user ? "" : btnRow("theme", "sun", "Ambiance visuelle"),   // connecté : dans Réglages (la page Réglages demande un compte)
      row("#/reglages", "cog", "Réglages", "", 'data-me-link'),
      g && !g.hidden ? btnRow("guide", "help", "Aide de cette page") : "",
      row("#/contact", "mail", "Contact"),
      window.MADons && window.MADons.visible() ? row("#/dons", "heart", "Faire un don") : ""
    ].join("");
    return `
      <div class="me-sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <span class="me-grip" aria-hidden="true"></span>
        <button type="button" class="me-close" data-me="close" aria-label="Fermer">&times;</button>
        ${head}
        <a class="me-row me-pro" href="#/pro"><span class="me-label"><b>MOTORAUTO PRO</b><small>Les modifications, voiture par voiture.</small></span><span class="me-badge">PRO${pro ? " · " + pro : ""}</span></a>
        <div class="me-tiles">${tile("#/communaute", "people", "Communauté")}${tile("#/clubs", "shield", "Clubs")}${user ? tile("#/garage/suivi", "car", "Suivi de ma voiture") : tile("#/catalogue", "car", "Catalogue")}${tile("#/nouveautes", "news", "Nouveautés")}</div>
        <div class="me-group">${rows}</div>
      </div>`;
  }

  function isOpen() { return !!layer && layer.classList.contains("on"); }
  function setExpanded(v) { { const b = $("user-profile-btn"); if (b) b.setAttribute("aria-expanded", String(v)); } }

  /** le contenu n'est refait que s'il a changé : le menu est prêt d'avance, l'ouverture n'a plus qu'à le faire glisser */
  let made = "";
  function prepare() {
    if (!layer) {
      layer = document.createElement("div"); layer.className = "me-layer";
      layer.innerHTML = '<div class="me-backdrop" data-me="close"></div><div class="me-slot"></div>';
      layer.addEventListener("click", onClick); layer.firstChild.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
      swipe(layer); document.body.appendChild(layer);
    }
    const h = build(); if (h !== made) { made = h; layer.lastChild.innerHTML = h; }
  }
  /** la croix se pose exactement sur la ligne des boutons du haut : même hauteur, même taille, quel que soit l'écran */
  function line() {
    const b = $("user-profile-btn"), s = layer && layer.querySelector(".me-sheet"); if (!b || !s) return;
    const r = b.getBoundingClientRect(); if (!r.width) return; const gap = document.documentElement.clientWidth - r.right;
    layer.style.setProperty("--mx-t", Math.max(4, r.top) + "px"); layer.style.setProperty("--mx-s", r.height + "px"); layer.style.setProperty("--mx-r", (gap <= 40 ? Math.max(8, gap) : 16) + "px");   // très grand écran : le bouton est loin du bord, la croix reste dans le coin du menu
  }
  function open() {
    if (isOpen()) return close();
    lastFocus = document.activeElement;
    prepare(); line();
    void layer.offsetWidth; layer.classList.add("on");
    document.body.classList.add("me-open");
    setExpanded(true);
    const first = layer.querySelector(".me-row, .me-login");
    if (first) setTimeout(() => { if (isOpen()) first.focus({ preventScroll: true }); }, 340);   // après le glissement
  }
  function close() {
    if (!isOpen()) return;
    layer.classList.remove("on");
    document.body.classList.remove("me-open");
    setExpanded(false);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (_) { /* rien */ }
  }
  /** fermer en poussant le menu vers la droite : il suit le doigt */
  function swipe(l) {
    let p = null; const sh = () => l.querySelector(".me-sheet");
    l.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && isOpen()) p = { x: e.clientX, y: e.clientY, t: e.timeStamp, on: false, id: e.pointerId }; });
    l.addEventListener("pointermove", (e) => {
      if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (!p.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { p = null; return; } if (dx < 10) return; p.on = true; l.classList.add("drag"); try { l.setPointerCapture(p.id); } catch (_) { /* rien */ } }
      sh().style.setProperty("--dx", Math.max(0, dx) + "px");
    });
    const up = (e) => {
      if (!p || e.pointerId !== p.id) return; const d = p, dx = e.clientX - d.x, fast = dx / Math.max(1, e.timeStamp - d.t) > .5; p = null; if (!d.on) return;
      l.classList.remove("drag"); sh().style.removeProperty("--dx");
      if (e.type === "pointerup" && (dx > 90 || (fast && dx > 24))) close();
    };
    l.addEventListener("pointerup", up); l.addEventListener("pointercancel", up);
  }
  function onClick(e) {
    const t = e.target.closest("[data-me], a.me-row, .me-legal a");
    if (!t) return;
    const act = t.dataset.me;
    if (act === "close") return close();
    if (act === "guide") { close(); const g = $("guide-btn"); if (g) setTimeout(() => g.click(), 120); return; }
    if (act === "theme") { close(); const b = $("theme-btn"); if (b) b.click(); return; }
    if (act === "login") { close(); const c = ctx(); if (c.requireLogin) c.requireLogin(); return; }
    if (act === "logout") { close(); const b = $("logout-btn"); if (b) b.click(); return; }
    if (t.matches("a.me-row, a.me-card, .me-legal a")) {
      close(); const to = t.getAttribute("href") || "";   // le menu part d'abord, la page se prépare juste après : les deux ne se gênent plus
      if (to[0] === "#" && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); requestAnimationFrame(() => setTimeout(() => { location.hash = to; }, 60)); }
    }
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("#user-profile-btn");
    if (!trigger) return;
    e.preventDefault(); e.stopImmediatePropagation();
    open();
  }, true);
  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (e.key === "Tab") {
      const f = Array.from(layer.querySelectorAll("a[href], button:not([disabled])")).filter((n) => n.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }, true);
  window.addEventListener("hashchange", () => { if (isOpen()) close(); });
  window.addEventListener("resize", () => { if (isOpen()) line(); });
  // préparé quand le téléphone ne fait rien
  const soon = () => (window.requestIdleCallback || setTimeout)(() => { if (!isOpen()) prepare(); }, { timeout: 3000 }); window.addEventListener("load", () => setTimeout(soon, 1500)); document.addEventListener("ma:auth", () => setTimeout(soon, 1500));
  // connecté : le bouton du compte devient une simple roue crantée ; visiteur : « Connexion »
  // barre du bas : l'onglet « Pilote » affiche la photo (et le cadre équipé) du pilote connecté
  function syncTab() {
    const av = $("touch-pilot-av"); if (!av) return;
    const c = ctx(), u = c.user;
    const url = u && window.MA && MA.safeUrl ? MA.safeUrl((c.profile || {}).avatar) : "";
    const btn = av.closest(".touch-bar-item");
    av.classList.toggle("has-photo", !!url);
    if (!u) {
      if (av.dataset.uid) {
        delete av.dataset.uid; delete av.dataset.cosmF; delete av.dataset.k;
        av.className = "chip-avatar touch-me-av"; av.style.removeProperty("--cf"); av.style.removeProperty("--cf2");
        av.innerHTML = ico("user");
      }
      return;
    }
    if (av.dataset.uid !== u.uid) { av.dataset.uid = u.uid; delete av.dataset.cosmF; }
    const key = url || "-";
    if (av.dataset.k !== key) { av.dataset.k = key; av.innerHTML = url ? `<img src="${esc(url)}" alt="" data-fallback="avatar">` : ico("user"); }
    try { if (window.MACosm && window.MACosm.decorate) window.MACosm.decorate(btn || av); } catch (_) { /* rien */ }
  }
  // bouton du haut : toujours l'icône « menu » (trois barres) ; la photo du pilote est dans la barre du bas
  function syncChip() {
    syncTab();
    const chip = $("user-profile-btn"); if (!chip) return;
    chip.classList.add("is-gear");
    chip.setAttribute("aria-label", "Menu");
    chip.setAttribute("title", "Menu");
    const old = chip.querySelector(".chip-avatar"); if (old) old.remove();
    chip.classList.remove("has-avatar");
  }
  document.addEventListener("ma:auth", () => setTimeout(syncChip, 0));
  ["ma:profile-ready", "ma:profile-garage", "ma:cosm"].forEach((n) => document.addEventListener(n, () => setTimeout(syncChip, 0)));
  setTimeout(syncChip, 300); setTimeout(syncChip, 1500); setTimeout(syncChip, 3500);
  window.addEventListener("hashchange", () => setTimeout(syncChip, 400));
  // cloche des notifications : toujours visible en haut ; un visiteur est invité à se connecter au lieu d'ouvrir le panneau
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#notif-btn")) return;
    const c = ctx(); if (c.user) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (c.requireLogin) c.requireLogin();
  }, true);
  window.MANav = { open, close, syncAvatar: syncTab };
})();
