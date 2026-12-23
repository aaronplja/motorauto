/**
 * MOTORAUTO — outils de couleur (contraste) et ambiances saisonnières.
 * Le site a un seul thème, en clair (studio-creme) ou en sombre (studio-nuit) : couleurs dans css/themes/themes-studio.css.
 * Les ambiances de saison (Halloween, Noël, Nouvel an) se posent PAR-DESSUS : elles n'en changent
 * que des détails (ornement, filet d'en-tête, mot-clé du titre, particules) avec une couleur recalculée pour rester lisible.
 */
(function () {
  "use strict";
  // ------------------------------------------------------------------ couleurs
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const hex2rgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || "").trim()); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (c) => "#" + c.map((x) => clamp(x).toString(16).padStart(2, "0")).join("");
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);          // t = part de b
  const WHITE = [255, 255, 255];
  /** rapproche fg du noir ou du blanc (selon le fond) jusqu'au contraste demandé */
  function ensure(fg, bg, min) {
    const bgs = Array.isArray(bg[0]) ? bg : [bg];
    const avg = [0, 1, 2].map((i) => bgs.reduce((n, b) => n + b[i], 0) / bgs.length);
    const toward = contrast(avg, [0, 0, 0]) >= contrast(avg, WHITE) ? [0, 0, 0] : WHITE;
    const worst = (c) => Math.min.apply(null, bgs.map((b) => contrast(c, b)));
    let c = fg.slice();
    for (let i = 0; i < 40 && worst(c) < min; i++) c = mix(c, toward, 0.1);
    return worst(c) >= min ? c : toward;
  }

  // ------------------------------------------------------------------ saisons
  const SEASONS = {
    halloween: { label: "Halloween", from: [10, 27], to: [11, 2], color: "#ff7a1a", color2: "#8b5cf6" },
    noel: { label: "Noël", from: [12, 2], to: [12, 28], color: "#e5392d", color2: "#2fa66a" },
    nouvelan: { label: "Nouvel an", from: [12, 29], to: [1, 3], color: "#f5c542", color2: "#7dd3fc" },
    hiver: { label: "Hiver", from: [1, 4], to: [3, 19], color: "#7cc8f0", color2: "#c7d2fe" },
    ete: { label: "Été", from: [6, 21], to: [9, 22], color: "#ffb02e", color2: "#ff6b6b" }
  };
  function parisParts() {
    try { const p = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", month: "numeric", day: "numeric" }).formatToParts(new Date()); return { m: +p.find((x) => x.type === "month").value, d: +p.find((x) => x.type === "day").value }; }
    catch (_) { const n = new Date(); return { m: n.getMonth() + 1, d: n.getDate() }; }
  }
  const md = (m, d) => m * 100 + d;
  function seasonNow(dateParts) {
    const t = dateParts || parisParts(), v = md(t.m, t.d);
    for (const k of ["nouvelan", "halloween", "noel", "hiver", "ete"]) {            // fêtes d'abord (nouvel an passe avant Noël le 29 décembre), puis hiver et été
      const s = SEASONS[k], a = md(s.from[0], s.from[1]), b = md(s.to[0], s.to[1]);
      if (a <= b ? v >= a && v <= b : v >= a || v <= b) return k;
    }
    return null;
  }

  const api = { contrast, hex2rgb, rgb2hex, mix, ensure, lum, SEASONS, seasonNow };
  if (typeof module === "object" && module.exports) module.exports = api; else window.MATheme = api;
})();
