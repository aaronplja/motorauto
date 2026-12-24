/** MOTORAUTO — garde-fous d'interface : aucun écran bloqué, aucune zone qui ne défile plus. */
(function () {
  "use strict";
  const body = document.body;
  if (!body) return;

  // 1) le verrouillage du défilement ne peut pas « fuir » : il n'existe que si une fenêtre est réellement ouverte
  function syncLocks() {
    const modal = !!document.querySelector(".modal-layer.active");
    const tcg = !!document.querySelector(".tcg-overlay.on, .tcg-overlay[data-kind]");
    const light = !!document.querySelector(".lightbox");
    body.classList.toggle("modal-open", modal);
    if (!tcg) body.classList.remove("tcg-open");
    if (!modal && !tcg && !light) { body.style.overflow = ""; body.style.position = body.style.position === "fixed" ? "" : body.style.position; }
  }
  let pending = false;
  new MutationObserver(() => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; syncLocks(); addOverlayClose(); }); })
    .observe(body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  window.addEventListener("hashchange", () => { closeStrayOverlays(); setTimeout(syncLocks, 50); });
  window.addEventListener("pageshow", syncLocks);

  // 2) les surcouches plein écran (cartes, packs) ont toujours une croix de fermeture et se ferment au retour arrière
  function addOverlayClose() {
    document.querySelectorAll(".tcg-overlay").forEach((o) => {
      if (o.querySelector(".ov-x")) return;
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
    if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest(".chat-composer, #chat-form")) return;
    if (!window.matchMedia("(max-width: 900px)").matches) return;
    // seulement si le clavier le recouvre : un champ déjà visible ne fait plus bouger la page
    setTimeout(() => {
      try { const v = window.visualViewport, a = v ? v.offsetTop : 0, z = a + (v ? v.height : innerHeight), b = t.getBoundingClientRect(); if (document.activeElement !== t || (b.top >= a + 8 && b.bottom <= z - 8)) return; t.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (_) { /* ignoré */ }
    }, 320);
  });

  // 3b) clavier ouvert : la barre de navigation du bas s'efface pour ne rien recouvrir
  const isField = (t) => t && /^(INPUT|TEXTAREA)$/.test(t.tagName) && !/^(checkbox|radio|button|submit|range|file|color)$/.test(t.type || "");
  document.addEventListener("focusin", (e) => { if (isField(e.target) && window.matchMedia("(max-width: 900px)").matches) body.classList.add("kb-open"); });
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
  const vv = window.visualViewport;
  const sync = () => {
    if (!vv) return;
    // écart entre le bas de la zone visible et le bas de la fenêtre de mise en page (zoom, clavier, rebond) : on y recale la barre fixe
    const shift = Math.round(vv.height + vv.offsetTop - window.innerHeight);
    document.documentElement.style.setProperty("--vv-shift", (Math.abs(shift) > 1 && !document.body.classList.contains("kb-open") ? shift : 0) + "px");
  };
  if (vv) { vv.addEventListener("resize", sync); vv.addEventListener("scroll", sync); }
  window.addEventListener("orientationchange", () => setTimeout(sync, 250));
  window.addEventListener("pageshow", sync);
  document.addEventListener("scroll", () => { if (vv && Math.abs(vv.height + vv.offsetTop - window.innerHeight) > 1) sync(); }, { passive: true });
  sync();
  // pas de menu « ouvrir dans un nouvel onglet / copier l'image » au toucher long, sauf dans les champs de saisie et les textes autorisés
  const editable = (t) => !!(t && t.closest && t.closest("input, textarea, select, [contenteditable], .selectable, .msg-text, .b-text, .bubble"));
  document.addEventListener("contextmenu", (e) => {
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches && !editable(e.target)) e.preventDefault();
  });
  document.addEventListener("dragstart", (e) => { if (e.target && e.target.tagName === "IMG") e.preventDefault(); });
})();
