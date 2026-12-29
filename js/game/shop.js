/**
 * MOTORAUTO — page Boutique (#/jouer/boutique). Du haut vers le bas : le portefeuille, ce qui est gratuit aujourd'hui, les missions,
 * les offres du jour, tous les packs (filtrables), le gel de série, les taux et l'historique.
 * Ce fichier dessine et ouvre les fenêtres ; les comptes et les achats sont dans cards.js (shopData, openPack, buyOffer), vérifiés par le serveur.
 */
(function () {
  "use strict";
  const G = window.MAGameCore; if (!G) return;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; }, gem = (n) => window.MA.dustIcon(n || 16);
  const pl = (n, one, many) => nf(n) + " " + T(n > 1 ? many : one), short = (c) => { const m = String(c.model).replace(/\s*\(.*$/, ""), b = String(c.brand || ""); return esc(m.toLowerCase().startsWith(b.toLowerCase() + " ") ? m : b + " " + m); };   // la marque une seule fois
  let D = null, kind = "tous", host = null, last = "", win = null;

  // ------------------------------------------------------------------ packs : une seule liste, quel que soit leur genre
  function packs() {
    const now = Date.now(), pool = D.C.cars;
    const list = D.rows.map((r) => ({ id: r.id, kind: ["world", "circuit", "prestige"].includes(r.id) ? "special" : "pays", name: r.id === "world" ? T("Pack mondial") : r.id === "circuit" ? T("Pack Circuit") : T(r.label), cost: r.cost, have: r.have, total: r.total, min: r.id === "circuit" ? 1 : 2,
      free: r.id === "prestige" ? D.doc.prestigeFree || 0 : 0, text: r.id === "world" ? T("3 cartes tirées dans tout le catalogue.") : r.id === "circuit" ? T("3 cartes de circuits.") : r.id === "prestige" ? T("3 cartes, toutes Élite ou mieux.") : T("3 voitures du pays, dont 1 Sport ou mieux.") }));
    const themes = (G.themePacksNow ? G.themePacksNow(now) : []).map((t) => { if (window.MAPackArt) window.MAPackArt.addTheme(t); const l = pool.filter((c) => G.themeMatch(t.id, c) && D.rarityOf(c) !== "mythic"); return { id: t.id, kind: "theme", name: T(t.name), cost: t.cost, have: l.filter((c) => D.countOf(c.id) > 0).length, total: l.length, min: 6, free: 0, text: T(String(t.about).replace("épique", "Élite")), tag: T("Durée limitée") }; });
    return themes.concat(list);
  }
  const soon = () => Object.keys(G.THEME_PACKS || {}).filter((id) => !G.themePackActive(id, Date.now())).map((id) => ({ n: T(G.THEME_PACKS[id].name), d: G.themePackNext(id, Date.now()) })).filter((x) => x.d > 0).sort((a, b) => a.d - b.d).slice(0, 3);
  const price = (p, cost) => (p.free && cost == null ? `<span class="bq-price">${T("Offert")} ×${p.free}</span>` : `<span class="bq-price">${cost != null ? `<s>${nf(p.cost)}</s>` : ""}<b>${nf(cost != null ? cost : p.cost)}</b>${gem(15)}</span>`);
  const face = (id) => `<span class="bq-face" style="${D.faceStyle(id)}" aria-hidden="true">${D.face(id)}</span>`;

  // ------------------------------------------------------------------ morceaux de la page
  const head = (t, side) => `<header class="bq-h"><h2>${T(t)}</h2>${side || ""}</header>`, clock = () => `<span class="bq-clock">${T("Nouveau dans")} <b data-nextday>${D.left}</b></span>`;
  const tile = (attrs, key, t, sub, on, badge, img) => `<button type="button" class="hub-tile hub-art-tile hub-art-s bq-tile${on ? "" : " done"}" ${attrs} ${D.busy ? "disabled" : ""}>${img || art(key)}${badge ? `<span class="bq-tag red">${badge}</span>` : ""}<span class="hub-txt"><b>${t}</b><small>${sub}</small></span></button>`;
  function free() {
    const gift = window.MADayCard ? window.MADayCard.state(D.doc) : null, got = gift && gift.id ? D.cardObj(gift.id) : null, b = Number(D.doc.bonus) || 0, ok = T("Gratuit"), dis = "disabled";
    return `<section class="bq-s">${head("Gratuit aujourd'hui", clock())}<div class="hub-grid bq-free">
      ${tile(D.daily ? 'data-pack="daily"' : dis, "packJour", T("Pack du jour"), D.daily ? T("3 cartes à ouvrir.") : T("Déjà ouvert."), D.daily, D.daily ? ok : "")}
      ${gift ? tile(!gift.done ? "data-daycard" + (gift.busy ? " disabled" : "") : got ? `data-card="${esc(gift.id)}"` : dis, "carteJour", T("Carte du jour"), !gift.done ? T("À révéler.") : got ? short(got) : T("Déjà récupérée."), !gift.done, !gift.done ? ok : "", got ? `<span class="bq-got" aria-hidden="true">${D.cardHtml(got, { owned: true, count: 0, cls: "tcg-mini" })}</span>` : "") : ""}
      ${tile(D.wheel ? "data-wheel" : dis, "roueJour", T("Roue du jour"), D.wheel ? T("Un tour à jouer.") : T("Déjà tournée."), D.wheel, D.wheel ? ok : "")}
      ${tile(b ? 'data-pack="bonus"' : dis, "packBonus", T("Packs bonus"), b ? T("Prêts à ouvrir.") : T("Gagnés en jouant."), b > 0, b ? "×" + b : "")}
    </div></section>`;
  }
  function missions() {
    const left = D.missions.filter((x) => !x.ok).length;
    return `<section class="bq-s">${head("Missions du jour", `<span class="bq-clock">${left ? pl(left, "à faire", "à faire") : T("Toutes terminées")}</span>`)}<div class="bq-mis">${D.missions.map((x) => `<div class="bq-mi${x.ok ? " ok" : ""}"><span class="bq-mt"><b>${esc(T(x.label))}</b><em>${x.ok ? T("Terminée") : x.n + " / " + x.goal}</em></span>${D.gauge(x.n, x.goal)}<span class="bq-price">+${nf(x.reward)}${gem(15)}</span></div>`).join("")}</div></section>`;
  }
  function offers(all) {
    const o = D.offer, p = all.find((x) => x.id === o.pack), c = o.card && D.cardObj(o.card), own = c && D.countOf(c.id) > 0, off = (cls, img, k, t, sub, pr, btn) => `<article class="bq-of ${cls}"><div class="bq-oi">${img}<span class="bq-tag hot">-${G.OFFER_PCT} %</span></div><div class="bq-ot"><small>${k}</small><b>${t}</b><p>${sub}</p>${pr}${btn}</div></article>`;
    if (!p && !c) return "";
    const btn = (attrs, t, dis) => `<button type="button" class="cta-btn fill-btn" ${attrs} ${dis || D.busy ? "disabled" : ""}>${t}</button>`, lack = (cost) => T("Il manque") + " " + nf(cost - D.doc.dust);
    return `<section class="bq-s">${head("Offres du jour", clock())}<div class="bq-ofs">
      ${p ? off("p", face(p.id), T("Pack"), esc(p.name), `${nf(p.have)} / ${nf(p.total)} ${T("cartes")}`, price(p, o.packCost), btn(`data-bq-pack="${p.id}" data-bq-offer`, o.packUsed ? T("Offre utilisée") : D.doc.dust < o.packCost ? lack(o.packCost) : T("Voir le pack"), o.packUsed || D.doc.dust < o.packCost)) : ""}
      ${c ? off("c", `<span class="bq-card">${D.cardHtml(c, { owned: true, count: 0, cls: "tcg-mini" })}</span>`, T("Carte"), short(c), esc(T(D.RAR[D.rarityOf(c)].label)), `<span class="bq-price"><s>${nf(o.cardFull)}</s><b>${nf(o.cardCost)}</b>${gem(15)}</span>`, btn(`data-offer-card="${esc(c.id)}"`, own ? T("Tu l'as déjà") : o.cardUsed ? T("Offre utilisée") : D.doc.dust < o.cardCost ? lack(o.cardCost) : T("Acheter"), own || o.cardUsed || D.doc.dust < o.cardCost)) : ""}
    </div></section>`;
  }
  function shelf(all) {
    const has = all.some((p) => p.kind === "theme"), K = [["tous", "Tous"]].concat(has ? [["theme", "Thèmes"]] : [], [["pays", "Pays"], ["special", "Spéciaux"]]); if (!K.some((k) => k[0] === kind)) kind = "tous";
    const l = all.filter((p) => kind === "tous" || p.kind === kind), next = soon();
    return `<section class="bq-s" id="bq-packs">${head("Tous les packs", `<span class="bq-clock">${pl(l.length, "pack", "packs")}</span>`)}
      <div class="fx-quick bq-k" role="group" aria-label="${T("Type de pack")}">${K.map(([k, t]) => `<button type="button" class="fx-chip${kind === k ? " on" : ""}" data-bq-kind="${k}" aria-pressed="${kind === k}">${T(t)}</button>`).join("")}</div>
      <div class="bq-grid">${l.map((p) => { const full = p.total > 0 && p.have >= p.total, miss = p.free ? 0 : p.cost - D.doc.dust; return `<button type="button" class="bq-pack${miss > 0 ? " lack" : ""}" data-bq-pack="${p.id}" aria-label="${esc(p.name)}"><span class="bq-st">${face(p.id)}${full ? `<span class="bq-tag">${T("Complet")}</span>` : p.tag ? `<span class="bq-tag hot">${p.tag}</span>` : ""}</span><span class="bq-pt"><b>${esc(p.name)}</b><small>${nf(p.have)} / ${nf(p.total)}</small></span>${D.gauge(p.have, p.total, full ? "full" : "")}${price(p)}</button>`; }).join("")}</div>
      ${next.length && (kind === "tous" || kind === "theme") ? `<p class="bq-next"><b>${T("Bientôt")}</b>${next.map((x) => `<span>${esc(x.n)} · ${pl(x.d, "jour", "jours")}</span>`).join("")}</p>` : ""}</section>`;
  }
  function extras() {
    const f = window.MAFreeze ? window.MAFreeze.state() : null;
    return `<section class="bq-s">${head("Pour ta série et tes packs")}<div class="bq-more">
      ${f ? `<article class="hub-tile hub-art-tile hub-full bq-gel">${art("gel")}<div class="hub-txt"><b>${T("Gel de série")}</b><small>${T("Protège ta série le premier jour raté. 1 offert chaque mois.")}</small><span class="bq-stock"><b>${f.known ? f.n : "…"} / ${f.max}</b> ${T("en stock")}</span><button type="button" class="cta-btn fill-btn" data-shop-freeze ${f.full || f.busy || !f.known || f.miss ? "disabled" : ""}>${f.full ? T("Stock plein") : f.miss ? T("Il manque") + " " + nf(f.miss) : `${T("Acheter")} · ${nf(f.cost)}`}</button></div></article>` : ""}
      ${tile("data-bq-rates", "taux", T("Taux"), T("Chances et garanties."), true)}${tile("data-bq-log", "historique", T("Historique"), T("Tes derniers packs."), true)}</div></section>`;
  }
  const wallet = () => `<section class="bq-w"><div class="bq-wt"><small>${T("Tes cristaux")}</small><b>${nf(D.doc.dust)}</b><p>${nf(G.seenCount(D.doc.owned))} / ${nf(D.total)} ${T("cartes")} · ${pl(D.dups, "doublon", "doublons")} · ${pl(D.doc.frags || 0, "fragment", "fragments")}</p>
    <div class="bq-wa"><button type="button" data-recycle>${T("Recycler")}</button><button type="button" data-dust-log aria-label="${T("Historique des cristaux")}">${T("Historique")}</button></div></div>${art("cristaux")}</section>`;

  /** la page n'est réécrite que si elle a changé : pas de clignotement quand une donnée arrive pour rien */
  function draw(el, data) {
    D = data; host = el; const all = packs();
    const html = `<div class="bq">${D.notice ? `<p class="tcg-alert" role="status">${esc(D.notice)}</p>` : ""}${wallet()}${free()}${missions()}${offers(all)}${shelf(all)}${extras()}</div>`;
    if (html === last && el.firstElementChild) return;
    const q = el.querySelector(".bq-k"), x = q ? q.scrollLeft : 0; el.innerHTML = last = html; const n = el.querySelector(".bq-k"); if (n) n.scrollLeft = x;
  }

  // ------------------------------------------------------------------ fenêtres au centre
  function pop(label, html, cls) {
    if (win) win.close(); const back = document.activeElement, o = document.createElement("div"); o.className = "dc-pop bq-pop " + (cls || ""); o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", label);
    o.innerHTML = `<div class="dc-win" tabindex="-1"><button type="button" class="dc-x" data-x aria-label="${T("Fermer")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>${html}</div>`;
    document.body.appendChild(o); document.documentElement.classList.add("fx-lock");
    const key = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); o.close(); } if (e.key !== "Tab") return;
      const f = Array.from(o.querySelectorAll("button:not([disabled]), input, select, textarea, a[href], summary")), i = f.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1; if (i < 0 || n < 0 || n >= f.length) { e.preventDefault(); f[n < 0 ? f.length - 1 : 0].focus(); }
    };
    o.close = () => { if (win !== o) return; win = null; document.removeEventListener("keydown", key, true); document.documentElement.classList.remove("fx-lock"); o.remove(); if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); };
    document.addEventListener("keydown", key, true); win = o; o.firstElementChild.focus({ preventScroll: true });
    o.addEventListener("click", (e) => { if (e.target === o || e.target.closest("[data-x], [data-pack]")) o.close(); });   // « Ouvrir » : la fenêtre se ferme, cards.js prend la suite
    return o;
  }
  function packPop(id, offer) {
    const p = packs().find((x) => x.id === id); if (!p) return; const cost = offer ? D.offer.packCost : p.free ? 0 : p.cost, rest = D.doc.dust - cost, ok = rest >= 0 && p.total >= p.min;
    pop(p.name, `<div class="bq-big">${face(p.id)}</div><h2>${esc(p.name)}</h2><p class="bq-ab">${esc(p.text)}</p>
      <dl class="bq-dl"><div><dt>${T("Ta collection")}</dt><dd>${nf(p.have)} / ${nf(p.total)}</dd></div><div><dt>${T("Prix")}</dt><dd>${price(p, offer ? cost : null)}</dd></div><div><dt>${T(ok ? "Il te restera" : "Il te manque")}</dt><dd><span class="bq-price"><b>${nf(Math.abs(rest))}</b>${gem(15)}</span></dd></div></dl>
      <button type="button" class="cta-btn fill-btn bq-go" data-pack="shop" data-shop="${p.id}" ${offer ? 'data-offer="1"' : ""} ${ok && !D.busy ? "" : "disabled"}>${T(ok ? "Ouvrir ce pack" : "Pas assez de cristaux")}</button><p class="bq-nt">${T("Les doublons rapportent des cristaux.")}</p>`);
  }
  function logPop() {
    const d = D.doc, all = Math.max(d.packsAll || 0, d.opened || 0), best = String(d.best || "").split("|"), bc = best[0] && D.cardObj(best[0]), br = best[1] && D.RAR[best[1]], K = { daily: "Pack du jour", bonus: "Pack bonus", shop: "Pack acheté" }, log = (d.log || []).slice(-12).reverse();
    pop(T("Historique des packs"), `<h2>${T("Historique des packs")}</h2><dl class="bq-dl"><div><dt>${T("Packs ouverts")}</dt><dd>${nf(all)}</dd></div><div><dt>${T("Meilleure carte")}</dt><dd>${bc && br ? `${short(bc)}<br><span class="tcg-rar-chip ${esc(best[1])}">${esc(T(br.label))}</span>` : "–"}</dd></div></dl>
      ${log.length ? `<ul class="bq-log">${log.map((l) => { const c = D.cardObj(l.id), r = D.RAR[l.r]; return `<li><time>${esc(String(l.t || "").slice(5).split("-").reverse().join("/"))}</time><span><b>${c ? short(c) : ""}</b><small>${T(K[l.k] || "Pack")}</small></span><span class="tcg-rar-chip ${esc(l.r)}">${r ? esc(T(r.label)) : ""}</span></li>`; }).join("")}</ul>` : `<p class="bq-ab">${T("Tes prochains packs s'afficheront ici.")}</p>`}`, "wide");
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-bq-kind], [data-bq-pack], [data-bq-rates], [data-bq-log]"); if (!t || !D || !host || !host.contains(t)) return;
    if (t.dataset.bqKind) { kind = t.dataset.bqKind; draw(host, D); const b = host.querySelector(`[data-bq-kind="${kind}"]`); if (b) b.focus({ preventScroll: true }); }
    else if (t.dataset.bqPack) packPop(t.dataset.bqPack, "bqOffer" in t.dataset);
    else if ("bqRates" in t.dataset) D.rates(); else logPop();
  });
  document.addEventListener("ma:route", () => { if (win) win.close(); });
  // pop / close : la même fenêtre au centre, aussi pour les succès et le duel
  window.MAShop = { draw, pop, close: () => { if (win) win.close(); } };
})();
