/**
 * MOTORAUTO — un seul dessin pour tous les classements (chronos, circuits, modèles, pilotes, collectionneurs, clubs…) :
 * les trois premiers sur un podium, les suivants dans une liste.
 *   MA.rank([{ img: html, name: html, sub: html, val: html, unit: texte, attr: 'href="…"' | 'data-action="…"', extra: html, me: bool }], { empty: texte })  → html
 *   MA.rankHero({ small, big, text, art, actions })  → html du bandeau en tête de page
 */
(function () {
  "use strict";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const wrap = (r, cls, inner) => (/^href=/.test(r.attr || "") ? `<a class="${cls}" ${r.attr}>${inner}</a>` : r.attr ? `<button type="button" class="${cls}" ${r.attr}>${inner}</button>` : `<div class="${cls}">${inner}</div>`);
  const val = (r) => `<span class="rk-v"><b data-no-i18n>${r.val}</b>${r.unit ? `<small>${T(r.unit)}</small>` : ""}</span>`;
  function rank(rows, o) {
    if (!rows.length) return `<div class="empty-note">${T((o && o.empty) || "Rien à classer pour l'instant.")}</div>`;
    const pod = rows.slice(0, 3), rest = rows.slice(3);
    return `<ol class="rk-p n${pod.length}">${pod.map((r, i) => `<li class="p${i + 1}${r.me ? " me" : ""}">${wrap(r, "rk-c", `<span class="rk-i">${r.img || ""}<i data-no-i18n>${i + 1}</i></span><span class="rk-n"><b>${r.name}</b>${r.sub ? `<small>${r.sub}</small>` : ""}</span>${val(r)}`)}${r.extra ? `<span class="rk-x">${r.extra}</span>` : ""}</li>`).join("")}</ol>${rest.length ? `<ol class="rk-l" start="4">${rest.map((r, i) => `<li${r.me ? ` class="me"` : ""}>${wrap(r, "rk-r", `<i data-no-i18n>${i + 4}</i>${r.img || ""}<span class="rk-n"><b>${r.name}</b>${r.sub ? `<small>${r.sub}</small>` : ""}</span>${val(r)}`)}${r.extra ? `<span class="rk-x">${r.extra}</span>` : ""}</li>`).join("")}</ol>` : ""}`;
  }
  function hero(h) {
    const A = window.MAEmoji && window.MAEmoji.hubArt;
    return `<section class="bq-w pj-hero"><div class="bq-wt"><small>${T(h.small)}</small><b data-no-i18n>${h.big}</b>${h.text ? `<p>${h.text}</p>` : ""}${h.actions ? `<div class="bq-wa">${h.actions}</div>` : ""}</div>${A && A[h.art] ? A[h.art]() : ""}</section>`;
  }
  if (window.MA) { window.MA.rank = rank; window.MA.rankHero = hero; }
})();
