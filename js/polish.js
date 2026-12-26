/** MOTORAUTO — garde-fous d'interface : aucun écran bloqué, aucune zone qui ne défile plus. */
(function () {
  "use strict";
  const body = document.body;
  if (!body) return;

  // 1) le verrouillage du défilement ne peut pas « fuir » : il n'existe que si une fenêtre est réellement ouverte
  const live = (c) => document.getElementsByClassName(c), MODALS = live("modal-layer"), TCG = live("tcg-overlay"), LIGHT = live("lightbox"), PE = live("pe-layer"), STY = live("sty"), NUDGE = live("nudge"), TRAY = live("compare-tray");
  const some = (l, f) => { for (let i = 0; i < l.length; i++) if (f(l[i])) return true; return false; }, set = (c, on) => { if (body.classList.contains(c) !== on) body.classList.toggle(c, on); };
  function syncLocks() {
    const modal = some(MODALS, (m) => m.classList.contains("active")), tcg = TCG.length > 0, light = LIGHT.length > 0;
    set("modal-open", modal); if (!tcg) set("tcg-open", false);
    // remplace des règles « body:has(…) » : elles faisaient recalculer les styles de toute la page au moindre ajout
    set("ov-open", modal || tcg || PE.length > 0 || STY.length > 0); set("ask-push", !!document.getElementById("push-ask")); set("nudge-on", some(NUDGE, (n) => !n.hidden)); set("tray-on", some(TRAY, (n) => !n.hidden));
    if (!modal && !tcg && !light) { if (body.style.overflow) body.style.overflow = ""; if (body.style.position === "fixed") body.style.position = ""; }
  }
  let pending = false;
  const later = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; for (let i = 0; i < NUDGE.length; i++) if (!NUDGE[i].__w) { NUDGE[i].__w = 1; watch.observe(NUDGE[i], { attributes: true, attributeFilter: ["class", "hidden"] }); } syncLocks(); addOverlayClose(); }); };
  new MutationObserver(later).observe(body, { subtree: true, childList: true });
  // ouverture / fermeture : on n'écoute que les fenêtres concernées, pas chaque changement de classe du site
  const watch = new MutationObserver(later); [MODALS, NUDGE, TRAY].forEach((l) => Array.from(l).forEach((n) => watch.observe(n, { attributes: true, attributeFilter: ["class", "hidden"] })));
  window.addEventListener("hashchange", () => { closeStrayOverlays(); setTimeout(syncLocks, 50); });
  window.addEventListener("pageshow", syncLocks);

  // 2) les surcouches plein écran (cartes, packs) ont toujours une croix de fermeture et se ferment au retour arrière
  function addOverlayClose() {
    Array.from(TCG).forEach((o) => {
      if (o.querySelector(".ov-x, .dc-x")) return;
      const b = document.createElement("button");
      b.type = "button"; b.className = "ov-x"; b.setAttribute("aria-label", "Fermer"); b.innerHTML = "&times;";
      b.addEventListener("click", (e) => { e.stopPropagation(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
      ((o.classList.contains("bat") && o.querySelector(".tcg-stage")) || o).appendChild(b);   // bataille : dans la fenêtre
    });
  }
  function closeStrayOverlays() {
    if (document.querySelector(".tcg-overlay")) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  }

  // 3) les champs de saisie restent visibles quand le clavier mobile s'ouvre
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest(".chat-composer, #chat-form, .sty")) return;
    if (!window.matchMedia("(max-width: 900px)").matches) return;
    // seulement si le clavier le recouvre : un champ déjà visible ne fait plus bouger la page
    setTimeout(() => {
      try { const v = window.visualViewport, a = v ? v.offsetTop : 0, z = a + (v ? v.height : innerHeight), b = t.getBoundingClientRect(); if (document.activeElement !== t || (b.top >= a + 8 && b.bottom <= z - 8)) return; t.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (_) { /* ignoré */ }
    }, 320);
  });

  // 3b) clavier ouvert : la barre de navigation du bas s'efface pour ne rien recouvrir
  const isField = (t) => t && /^(INPUT|TEXTAREA)$/.test(t.tagName) && !/^(checkbox|radio|button|submit|range|file|color)$/.test(t.type || "");
  document.addEventListener("focusin", (e) => { if (isField(e.target) && window.matchMedia("(max-width: 900px)").matches) body.classList.add("kb-open"); });
  // Android : clavier refermé avec le geste retour, le champ garde le curseur ; la barre du bas doit revenir quand même
  if (document.documentElement.classList.contains("kb-resize")) { let top = innerHeight, wid = innerWidth; window.addEventListener("resize", () => { if (innerWidth !== wid) { wid = innerWidth; top = 0; } top = Math.max(top, innerHeight); body.classList.toggle("kb-open", isField(document.activeElement) && top - innerHeight > 120 && window.matchMedia("(max-width: 900px)").matches); }); }
  document.addEventListener("focusout", () => setTimeout(() => { if (!isField(document.activeElement)) body.classList.remove("kb-open"); }, 80));

  // 4) les onglets défilants montrent toujours l'onglet actif
  function centerActiveTabs() {
    if (document.documentElement.classList.contains("on-chat")) return;
    document.querySelectorAll(".page-tabs, .categories-scroll, .phases-strip").forEach((bar) => {
      const a = bar.querySelector(".active, [aria-selected='true']");
      if (a && bar.scrollWidth > bar.clientWidth + 2) bar.scrollTo({ left: Math.max(0, a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2), behavior: "auto" });
    });
  }
  window.addEventListener("hashchange", () => setTimeout(centerActiveTabs, 120));
  document.addEventListener("click", (e) => { if (e.target.closest(".page-tab, .filter-pill, .phase-pill-btn")) setTimeout(centerActiveTabs, 60); });
  setTimeout(centerActiveTabs, 600);
  syncLocks();
})();


/* Comportement d'application : barre du bas collée au bas de l'écran visible, pas de menu contextuel au toucher long */
(function () {
  "use strict";
  const vv = window.visualViewport, bar = document.getElementById("mobile-touch-bar"); let last = "0px";
  const sync = () => {
    if (!vv) return;
    // écart entre le bas de la zone visible et le bas de la fenêtre de mise en page (zoom, clavier, rebond) : on y recale la barre fixe
    const shift = Math.round(vv.height + vv.offsetTop - window.innerHeight);
    const v = (Math.abs(shift) > 1 && !document.body.classList.contains("kb-open") ? shift : 0) + "px"; if (v === last) return; last = v;
    if (bar) bar.style.setProperty("--vv-shift", v);   // sur la barre seule : posée sur <html>, elle faisait recalculer toute la page à chaque image
  };
  if (vv) { let vr = 0; const soon = () => { if (!vr) vr = requestAnimationFrame(() => { vr = 0; sync(); }); }; vv.addEventListener("resize", soon); vv.addEventListener("scroll", soon); }
  window.addEventListener("orientationchange", () => setTimeout(sync, 250));
  window.addEventListener("pageshow", sync);
  sync();
  // pas de menu « ouvrir dans un nouvel onglet / copier l'image » au toucher long, sauf dans les champs de saisie et les textes autorisés
  const editable = (t) => !!(t && t.closest && t.closest("input, textarea, select, [contenteditable], .selectable, .msg-text, .b-text, .bubble"));
  document.addEventListener("contextmenu", (e) => {
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches && !editable(e.target)) e.preventDefault();
  });
  document.addEventListener("dragstart", (e) => { if (e.target && e.target.tagName === "IMG") e.preventDefault(); });
})();
