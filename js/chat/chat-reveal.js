/**
 * MOTORAUTO — apparition douce du salon : la liste des canaux / messages privés à l'ouverture, puis chaque conversation à son ouverture.
 * Même mouvement que les autres pages du site (fondu + montée légère, échelonnés). Seuls les éléments déjà présents au moment du
 * changement s'animent : ce que le réseau ajoute ensuite (nouveaux messages, présence) apparaît sans animation, donc sans clignotement.
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const run = (el, i, base, step) => {
    if (!el || el.nodeType !== 1 || el.hidden) return;
    el.style.setProperty("--rvd", (base + Math.min(i, 9) * step) + "ms");
    el.classList.remove("chat-rv"); void el.offsetWidth; el.classList.add("chat-rv");
    setTimeout(() => { el.classList.remove("chat-rv"); el.style.removeProperty("--rvd"); }, 900 + base + step * 9);
  };
  const tagKids = (box, base, step, max) => { if (!box) return 0; const k = Array.prototype.slice.call(box.children, -max); k.forEach((c, i) => run(c, i, base, step)); return k.length; };

  // ---- ouverture du salon : en-tête, recherche, onglets, puis la liste dès qu'elle est remplie
  function intro(now) {
    ["#chat-side .side-head", "#chat-side .side-search", "#chat-side .side-tabs"].forEach((s, i) => run(document.querySelector(s), i, 30, 60));
    const lists = [$("chat-channels-list"), $("chat-convs-list")].filter(Boolean);
    let done = false;
    const fill = () => {
      if (done || !lists.some((l) => l.children.length)) return;
      done = true; mo.disconnect();
      let n = 0; lists.forEach((l) => { tagKids(l, 180 + n * 40, 45, 10); n += Math.min(l.children.length, 3); });
    };
    const mo = new MutationObserver(fill);
    if (!now) lists.forEach((l) => mo.observe(l, { childList: true }));
    fill();
    setTimeout(() => { done = true; mo.disconnect(); }, 6000);
  }
  /** retour sur le salon (page gardée en mémoire par le site) : on rejoue l'apparition de ce qui est déjà affiché */
  function replay() {
    const app = $("chat-app"); if (!app) return;
    if (app.dataset.view === "conv") { const m = $("chat-messages-container"), h = document.querySelector(".conv-head"); run(h, 0, 0, 0); tagKids(m, 90, 35, 10); return; }
    intro(true);
  }

  // ---- ouverture d'une conversation : en-tête, puis les derniers messages déjà présents
  function conversation() {
    const msgs = $("chat-messages-container"), head = document.querySelector(".conv-head"), title = $("chat-header-title");
    if (!msgs || !title) return;
    let armed = false, t = 0;
    const fire = () => {
      if (!armed || !msgs.children.length) return;
      armed = false; clearTimeout(t);
      run(head, 0, 0, 0); tagKids(msgs, 90, 35, 10);
    };
    const arm = () => { armed = true; clearTimeout(t); t = setTimeout(() => { armed = false; }, 4000); fire(); };
    new MutationObserver(arm).observe(title, { childList: true, characterData: true, subtree: true });
    new MutationObserver(() => { if (armed) fire(); }).observe(msgs, { childList: true });
    const app = $("chat-app");
    if (app) new MutationObserver(() => { if (app.dataset.view === "conv") arm(); }).observe(app, { attributes: true, attributeFilter: ["data-view"] });
  }

  const boot = () => {
    const g = $("guide-btn"); if (g) g.addEventListener("click", () => { try { window.parent.postMessage({ ma: "guide" }, location.origin); } catch (_) { /* hors cadre */ } });
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    intro(); conversation();
    window.addEventListener("message", (e) => { if (e.origin === location.origin && e.data && e.data.ma === "chat-enter" && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) replay(); });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
