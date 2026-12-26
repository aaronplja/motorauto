/**
 * MOTORAUTO — icônes unifiées.
 * Remplace les émojis / symboles de l'interface (boutons, titres, onglets, badges, toasts) par des icônes SVG au trait,
 * qui prennent la couleur du texte. Les textes écrits par les pilotes (messages, commentaires, bios) ne sont jamais touchés :
 * seuls les éléments d'interface listés dans UI_SEL sont traités.
 *   MAIcons.svg("flag", 18)  →  chaîne SVG        MAIcons.apply(racine)  →  convertit les émojis d'une zone
 */
(function () {
  "use strict";
  /** dessins : ceux de js/emoji-icons.js (un seul jeu d'icônes) ; ici, seulement les réseaux et trois signes qu'il n'a pas */
  const OWN = {
    undo: '<path d="M9 7L4.5 11.5 9 16M5 11.5h9.5a4.5 4.5 0 0 1 0 9H12"/>',
    at: '<circle cx="12" cy="12" r="3.6"/><path d="M15.6 8.4v5a2.2 2.2 0 0 0 4.4 0V12a8 8 0 1 0-3.2 6.4"/>',
    instagram: '<rect x="4" y="4" width="16" height="16" rx="4.6"/><circle cx="12" cy="12" r="3.7"/><path d="M16.9 7.2v.1"/>',
    snapchat: '<path d="M12 4c-2.6 0-4.2 1.8-4.2 4.4v2.3c-.8.3-2 .5-2.8.5.4.9 1.4 1.3 2.3 1.5-.3 1.2-1.2 2-2.3 2.4 1 .9 2.4.9 3.4 1.3.3.7.9 1.1 1.6 1.1.7 0 1.3-.4 2-.4s1.3.4 2 .4c.7 0 1.3-.4 1.6-1.1 1-.4 2.4-.4 3.4-1.3-1.1-.4-2-1.2-2.3-2.4.9-.2 1.9-.6 2.3-1.5-.8 0-2-.2-2.8-.5V8.4C16.2 5.8 14.6 4 12 4z"/>',
    tiktok: '<path d="M14 4v10.2a3.7 3.7 0 1 1-3.7-3.7"/><path d="M14 4c.3 2.4 2 4 4.5 4.2"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1 1M14 10a4 4 0 0 0-5.6 0l-3 3A4 4 0 0 0 11 18.6l1-1"/>',
    inbox: '<path d="M4 13.5l2.4-7.5h11.2l2.4 7.5V19H4z"/><path d="M4 13.5h4.5a3.5 3.5 0 0 0 7 0H20"/>'
  };
  const ALIAS = { flame: "fire", arrow: "arrow_r", swap: "refresh", edit: "pencil", warning: "warn", x: "cross", dot: "dot_k", user: "person", star: "star_o", heart: "heart_o", sparkle: "sparkle_c" };
  const draw = (name) => OWN[name] || (window.MAEmoji ? window.MAEmoji.icon(ALIAS[name] || name) : "");
  const svg = (name, size, cls) => {
    const p = draw(name); if (!p) return "";
    const s = size || 18;
    return `<svg class="ic-svg ${cls || ""}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
  };
  // émoji / symbole → [icône, classe de couleur facultative]
  const MAP = {
    "🏁": ["flag"], "🚩": ["flag"], "★": ["star", "ic-fill"], "⭐": ["star", "ic-fill"], "☆": ["star"], "🔥": ["flame"], "📷": ["camera"], "📸": ["camera"],
    "♥": ["heart", "ic-fill"], "❤": ["heart", "ic-fill"], "♡": ["heart"], "✨": ["sparkle"], "✦": ["sparkle"], "🎉": ["sparkle"], "🏆": ["trophy"],
    "🗑": ["trash"], "🚗": ["car"], "🏎": ["car"], "💬": ["chat"], "➔": ["arrow"], "🎁": ["gift"], "✓": ["check"], "✔": ["check"],
    "✅": ["check", "ic-ok"], "❌": ["x", "ic-bad"], "✕": ["x"], "🎯": ["target"], "📍": ["pin"], "🎴": ["cards"], "🔄": ["swap"], "🤝": ["swap"],
    "✎": ["edit"], "🔧": ["wrench"], "⚠": ["warning"], "✉": ["mail"], "📩": ["mail"], "📨": ["mail"], "📅": ["calendar"],
    "🥇": ["medal", "ic-gold"], "🥈": ["medal", "ic-silver"], "🥉": ["medal", "ic-bronze"], "🏅": ["medal"], "🗺": ["map"], "🛡": ["shield"],
    "🔔": ["bell"], "⚡": ["bolt"], "🏷": ["tag"], "🌐": ["globe"], "📊": ["chart"], "🧭": ["compass"], "🔇": ["mute"], "🛣": ["road"],
    "↩": ["undo"], "🔴": ["dot", "ic-bad"], "🟢": ["dot", "ic-ok"], "⚫": ["dot"], "🔒": ["lock"]
  };
  const RE = new RegExp(Object.keys(MAP).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + "|\\uFE0F", "g");
  // éléments d'interface traités (les textes des pilotes ne sont jamais concernés)
  const UI_SEL = "button, a.page-tab, a.touch-bar-item, a.nav-link, a.cta-btn, h1, h2, h3, h4, h5, summary, label, th, legend, .sec-title, .panel-section-title, .status-tag-verified, .contest-kicker, .contest-prize, .lap-meta, .empty-note, .toast, .badge, .badge-row span, .feed-when, .vote-pill, .tcg-tag, .pk-logo, .chal-card b, .hub-card b, .stat-chip, .tag, .pill, .footer-links a, .notif-ico, .hub-ico, .event-banner b";
  const SKIP = "textarea, input, select, script, style, svg, [contenteditable], .msg, .msg-text, .reaction, [data-noicons]";

  function replaceIn(node) {
    const t = node.nodeValue; if (!t || !RE.test(t)) { RE.lastIndex = 0; return; }
    RE.lastIndex = 0;
    const frag = document.createDocumentFragment(); let last = 0, m;
    while ((m = RE.exec(t))) {
      if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
      const def = MAP[m[0]];
      if (def) { const sp = document.createElement("span"); sp.className = "ic " + (def[1] || ""); sp.innerHTML = svg(def[0], 18); frag.appendChild(sp); }
      last = m.index + m[0].length;
    }
    if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }
  function apply(root) {
    root = root || document.body; if (!root || root.nodeType !== 1) return;
    const targets = root.matches && root.matches(UI_SEL) ? [root] : [];
    root.querySelectorAll(UI_SEL).forEach((e) => targets.push(e));
    targets.forEach((el) => {
      if (el.closest(SKIP)) return;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), list = [];
      while (w.nextNode()) { const n = w.currentNode; if (n.parentNode && !n.parentNode.closest(SKIP) && RE.test(n.nodeValue)) list.push(n); RE.lastIndex = 0; }
      list.forEach(replaceIn);
    });
  }
  let queued = false; const pending = new Set();
  function schedule(n) { pending.add(n); if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; const items = [...pending]; pending.clear(); items.forEach((x) => { const el = x.nodeType === 1 ? x : x.parentElement; if (el && el.isConnected) apply(el.closest(UI_SEL) || el); }); }); }
  function start() {
    apply(document.body);
    new MutationObserver((muts) => { for (const m of muts) { if (m.type === "childList") m.addedNodes.forEach((n) => { if (n.nodeType === 1 || n.nodeType === 3) schedule(n); }); else if (m.type === "characterData") schedule(m.target); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  window.MAIcons = { svg, apply };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
