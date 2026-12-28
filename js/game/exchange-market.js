/**
 * MOTORAUTO — Échanges › Marché : acheter et vendre des doublons à prix fixe, en cristaux (10 % de commission, détruits).
 * L'annonce met la carte de côté jusqu'à la vente ; le serveur vérifie tout (marketList, marketBuy, marketCancel).
 */
(function () {
  "use strict";
  const X = window.MAExchange, G = window.MAGameCore, T = X.T, $ = (id) => document.getElementById(id);
  const st = { sub: "buy", list: [], mine: [], at: 0, uid: "", err: "", busy: null, n: 24 }, f = { query: "", rar: "all", sort: "new", fresh: false, reach: false, wish: false, pmax: null }, sf = { query: "" };
  let bfx = null, sfx = null, bCount = 0, sCount = 0;
  const C = () => X.ctx(), cards = () => window.MACards, dust = () => (cards().mine() || {}).dust || 0, gem = (n, px) => `<span class="x-gem">${window.MA.dustIcon(px || 16)}<b>${n}</b></span>`;
  const sellable = () => X.spares().filter((id) => !G.isSpecial(id) && X.rar(id) !== "mythic"), openMine = () => st.mine.filter((l) => l.status === "open");

  function load(force) {
    const uid = C().user.uid; if (!force && st.uid === uid && Date.now() - st.at < 20000) return Promise.resolve();
    if (st.busy && !force) return st.busy;
    st.busy = (async () => {
      const q = (a, v, n) => C().db.collection("card_listings").where(a, "==", v).limit(n).get().then((s) => s.docs.map((d) => Object.assign({ id: d.id }, d.data())));
      try {
        const [l, m] = await Promise.all([q("status", "open", 250), q("uid", uid, 80)]), by = (a, b) => X.tsMs(b.soldAt || b.createdAt) - X.tsMs(a.soldAt || a.createdAt);
        st.list = l.filter((x) => X.card(x.cardId)); st.mine = m.sort(by); st.at = Date.now(); st.uid = uid; st.err = "";
      } catch (_) { st.err = T("Le marché n'a pas pu être chargé."); }
      st.busy = null;
    })();
    return st.busy;
  }
  /** annonces des autres pour une carte, la moins chère d'abord */
  const offers = (id) => st.list.filter((l) => l.cardId === id && l.uid !== C().user.uid).sort((a, b) => a.price - b.price);

  function view(host) {
    const known = st.uid === C().user.uid && st.at, n = openMine().length;
    const act = [["buy", "Retour au marché"], ["sell", "Vendre une carte"], ["mine", "Mes ventes"]].filter((x) => x[0] !== st.sub).map(([k, l]) => `<button type="button" data-m-sub="${k}">${T(l)}${k === "mine" && n ? ` (${n})` : ""}</button>`).join("");
    host.innerHTML = window.MA.rankHero({ small: "Tes cristaux", big: String(dust()), text: T("Prix fixe, en cristaux. 10 % de chaque vente disparaissent, le reste va au vendeur."), art: "cristaux", actions: act }) + `${st.sub === "buy" ? "" : `<header class="bq-h"><h2>${T(st.sub === "sell" ? "Vendre une carte" : "Mes ventes")}</h2></header>`}<div id="m-body"></div>`;
    const b = $("m-body");
    if (!known) b.innerHTML = `<div class="x-wait" role="status" aria-label="${T("Chargement")}"><i class="skel"></i><i class="skel"></i></div>`;
    else if (st.err) b.innerHTML = X.empty(st.err, T("Vérifie ta connexion, puis réessaie."), `<button type="button" class="cta-btn fill-btn" data-m-retry>${T("Réessayer")}</button>`);
    else ({ buy, sell, mine })[st.sub](b);
    const at = st.at; load().then(() => { if (st.at !== at || (!known && st.err)) { st.uid = C().user ? C().user.uid : ""; st.at = st.at || Date.now(); if (X.here() && $("x-body") && $("x-body").dataset.tab === "market") X.paint(); } });
  }

  // ---- acheter
  function buy(b) {
    b.innerHTML = `<div id="m-fx"></div><div id="m-list" class="x-shop"></div>`;
    const RAR = cards().RAR;
    bfx = window.MAFilters.mount($("m-fx"), { search: { id: "m-q", ph: "Rechercher une carte…" }, quick: "rar", noun: ["carte en vente", "cartes en vente"], count: () => bCount, def: { fresh: false, reach: false, wish: false, pmax: null },
      get: () => f, set: (k, v, quiet) => { f[k] = v; st.n = 24; if (!quiet) buyList(); }, apply: () => buyList(), sort: { opts: [["new", "Plus récentes"], ["price", "Prix croissant"], ["pricey", "Prix décroissant"], ["rar", "Échelon"]] },
      groups: [{ key: "rar", label: "Échelon", opts: [["all", "Tous"]].concat(G.ORDER.filter((r) => r !== "mythic").map((r) => [r, RAR[r].label, X.RC[r]])) },
        { key: "fresh", label: "Nouvelles pour moi", note: "Cache les cartes que tu possèdes déjà", type: "toggle" }, { key: "reach", label: "À ma portée", note: "Selon tes cristaux", type: "toggle" }, { key: "wish", label: "Dans mes souhaits", type: "toggle" },
        { type: "range", label: "Prix", keys: [null, "pmax"], unit: "cristaux", ph: ["", "100"], max: 99999 }] });
    buyList();
  }
  function buyList() {
    const box = $("m-list"); if (!box) return; const q = f.query.trim(), my = new Set(X.myWishes()), me = C().user.uid;
    const l = st.list.filter((x) => (f.rar === "all" || X.rar(x.cardId) === f.rar) && (!f.fresh || !X.has(x.cardId)) && (!f.reach || x.price <= dust()) && (!f.wish || my.has(x.cardId)) && (f.pmax == null || x.price <= f.pmax) && (!q || window.MA.matchText(X.text(x.cardId), q)))
      .sort(f.sort === "price" ? (a, b) => a.price - b.price : f.sort === "pricey" ? (a, b) => b.price - a.price : f.sort === "rar" ? (a, b) => X.rank(a.cardId) - X.rank(b.cardId) || a.price - b.price : (a, b) => X.tsMs(b.createdAt) - X.tsMs(a.createdAt));
    bCount = l.length; bfx.paint();
    box.innerHTML = l.length ? l.slice(0, st.n).map((x) => { const own = x.uid === me, lack = !own && x.price > dust();
      return `<button type="button" class="x-item${lack ? " lack" : ""}" data-m-open="${X.esc(x.id)}" aria-label="${X.esc(X.nameOf(x.cardId))}, ${x.price} ${T("cristaux")}">${X.face(x.cardId)}${own ? `<em>${T("Ton annonce")}</em>` : my.has(x.cardId) ? `<em>${T("Dans tes souhaits")}</em>` : ""}<span class="x-price">${gem(x.price, 18)}</span></button>`; }).join("") + (l.length > st.n ? `<button type="button" class="cta-btn btn-ghost x-next" data-m-next>${T("Voir plus de cartes")}</button>` : "")
      : st.list.length ? X.empty(T("Aucune carte pour ces filtres"), T("Essaie une autre recherche ou retire un filtre.")) : X.empty(T("Le marché est vide"), T("Mets un de tes doublons en vente : tu seras le premier."), `<button type="button" class="cta-btn fill-btn" data-m-sub="sell">${T("Vendre une carte")}</button>`);
  }
  /** fiche d'une annonce : on confirme ici, jamais d'achat en un seul toucher */
  function openItem(id) {
    const l = st.list.concat(st.mine).find((x) => x.id === id && x.status === "open"); if (!l) { C().toast(T("Cette carte vient d'être vendue ou retirée."), "err"); reload(); return; }
    const own = l.uid === C().user.uid, left = dust() - l.price;
    X.popup("buy", X.nameOf(l.cardId), `<div class="x-one"><div class="x-big">${X.face(l.cardId)}</div><div class="x-info2"><h2 data-no-i18n>${X.esc(X.nameOf(l.cardId))}</h2>
      <p>${own ? T("Ton annonce") : `${T("Vendue par")} <a href="#/pilote/${encodeURIComponent(l.uid)}" data-no-i18n>${X.esc(X.who(l.uid, l.name))}</a>`}</p>${own ? "" : X.mark(l.cardId)}<div class="x-cost">${gem(l.price, 28)}</div>
      ${own ? `<p>${T("Si elle se vend, tu reçois")} <b>${G.marketNet(l.price)}</b> ${T("cristaux")}.</p><button type="button" class="cta-btn btn-ghost" data-off="1">${T("Retirer de la vente")}</button>`
        : left >= 0 ? `<p>${T("Il te restera")} <b>${left}</b> ${T("cristaux")}.</p><button type="button" class="cta-btn fill-btn" data-buy="1">${T("Acheter")}</button>` : `<p>${T("Il te manque")} <b>${-left}</b> ${T("cristaux")}.</p><button type="button" class="cta-btn fill-btn" disabled>${T("Pas assez de cristaux")}</button>`}</div></div>`, async (e) => {
      const b = e.target.closest("[data-buy]"), o = e.target.closest("[data-off]"); if (!b && !o) return;
      const r = await X.run(b || o, b ? "Achat en cours…" : "Retrait en cours…", () => window.MAGameAPI.call(b ? "marketBuy" : "marketCancel", { id }));
      if (r) { X.closeWin(); C().toast(b ? `${T("Carte achetée :")} ${X.nameOf(l.cardId)}` : T("Annonce retirée : la carte est revenue dans ta collection."), "ok"); }
      reload();
    });
  }
  async function reload() { await load(true); await X.refresh(); }

  // ---- vendre
  function sell(b) {
    const full = openMine().length >= G.MARKET_MAX_LISTINGS;
    b.innerHTML = sellable().length ? `<p class="x-lead">${full ? `${T("Tu as déjà")} ${G.MARKET_MAX_LISTINGS} ${T("cartes en vente : retires-en une pour en ajouter.")}` : T("Touche un de tes doublons pour choisir son prix. Tu gardes toujours un exemplaire.")}</p><div id="s-fx"></div><div id="s-list" class="x-shop"></div>`
      : X.empty(T("Aucun doublon à vendre"), T("Une carte devient un doublon dès que tu en possèdes deux exemplaires. Les cartes verrouillées, spéciales et Héritage ne se vendent pas."), `<a class="cta-btn fill-btn" href="#/jouer/boutique">${T("Ouvrir des packs")}</a>`);
    if (!$("s-fx")) return;
    sfx = window.MAFilters.mount($("s-fx"), { search: { id: "s-q", ph: "Rechercher dans tes doublons…" }, groups: [], noun: ["doublon", "doublons"], count: () => sCount, get: () => sf, set: (k, v) => { sf[k] = v; sellList(full); } }); sellList(full);
  }
  function sellList(full) {
    const q = sf.query.trim(), l = sellable().filter((id) => !q || window.MA.matchText(X.text(id), q)); sCount = l.length; sfx.paint();
    $("s-list").innerHTML = l.map((id) => `<button type="button" class="x-item" data-m-sell="${X.esc(id)}" aria-label="${T("Vendre")} ${X.esc(X.nameOf(id))}" ${full ? "disabled" : ""}>${X.face(id)}<span class="x-price">×${X.has(id) - 1}</span></button>`).join("") || X.empty(T("Aucune carte trouvée"), "");
  }
  function sellWin(id) {
    if (!sellable().includes(id)) { C().toast(T("Cette carte ne peut pas être vendue : il faut un doublon non verrouillé."), "err"); return; }
    const r = X.rar(id), b = G.marketBounds(r), R = cards().RAR[r], low = offers(id)[0], clamp = (v) => Math.min(b.max, Math.max(b.min, Math.round(v) || b.min));
    let price = clamp(low ? low.price : R.craft * 0.5);
    const w = X.popup("sell", T("Vendre une carte"), `<div class="x-one"><div class="x-big">${X.face(id)}</div><form class="x-info2" novalidate><h2 data-no-i18n>${X.esc(X.nameOf(id))}</h2><p>${low ? `${T("Déjà en vente à partir de")} <b>${low.price}</b> ${T("cristaux")}.` : T("Personne ne la vend en ce moment.")}</p>
      <label class="x-pr"><span>${T("Ton prix")}</span><span class="x-prin">${window.MA.dustIcon(24)}<input type="number" inputmode="numeric" min="${b.min}" max="${b.max}" value="${price}"></span></label><input type="range" min="${b.min}" max="${b.max}" value="${price}" aria-label="${T("Ton prix")}"><small class="x-mm"><span>${b.min}</span><span>${b.max}</span></small>
      <p class="x-net"></p><button type="submit" class="cta-btn fill-btn">${T("Mettre en vente")}</button></form></div>`);
    const num = w.querySelector("input[type=number]"), rg = w.querySelector("input[type=range]"), show = () => { const ok = price >= b.min && price <= b.max; w.querySelector(".x-net").innerHTML = ok ? `${T("Tu recevras")} <b>${G.marketNet(price)}</b> ${T("cristaux")}.` : `${T("Prix entre")} ${b.min} ${T("et")} ${b.max}.`; w.querySelector("[type=submit]").disabled = !ok; };
    num.addEventListener("input", () => { price = Math.floor(Number(num.value)) || 0; rg.value = price; show(); }); rg.addEventListener("input", () => { price = Number(rg.value); num.value = price; show(); }); show();
    w.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault(); const r2 = await X.run(w.querySelector("[type=submit]"), "Mise en vente…", () => window.MAGameAPI.call("marketList", { cardId: id, price })); if (!r2) return;
      X.closeWin(); st.sub = "mine"; C().toast(`${T("En vente :")} ${X.nameOf(id)}, ${price} ${T("cristaux")}`, "ok"); reload();
    });
  }

  // ---- mes ventes
  function mine(b) {
    const open = openMine(), sold = st.mine.filter((l) => l.status === "sold").slice(0, 30), sum = sold.reduce((t, l) => t + G.marketNet(l.price), 0);
    b.innerHTML = `<h3 class="x-h">${T("En vente")} <small>${open.length} / ${G.MARKET_MAX_LISTINGS}</small></h3>${open.length ? `<div class="x-shop">${open.map((l) => `<button type="button" class="x-item" data-m-open="${X.esc(l.id)}">${X.face(l.cardId)}<span class="x-price">${gem(l.price, 18)}</span></button>`).join("")}</div>` : X.empty(T("Aucune carte en vente"), "", `<button type="button" class="cta-btn fill-btn" data-m-sub="sell">${T("Vendre une carte")}</button>`)}
      ${sold.length ? `<h3 class="x-h">${T("Vendues")} <small>+${sum} ${T("cristaux")}</small></h3><ul class="x-sold">${sold.map((l) => `<li><span class="x-th">${X.face(l.cardId)}</span><b data-no-i18n>${X.esc(X.nameOf(l.cardId))}</b>${gem("+" + G.marketNet(l.price), 16)}</li>`).join("")}</ul>` : ""}`;
  }
  X.views.market = view; X.offers = offers; X.loadMarket = load; X.openItem = openItem; X.sellWin = sellWin;
  document.addEventListener("ma:auth", () => { st.list = []; st.mine = []; st.at = 0; st.uid = ""; st.sub = "buy"; });
  document.addEventListener("click", (e) => {
    const t = e.target; if (!t.closest || !t.closest("#exchange-root")) return;
    const s = t.closest("[data-m-sub]"); if (s) { st.sub = s.dataset.mSub; X.paint(); return; }
    if (t.closest("[data-m-retry]")) { st.at = 0; st.uid = ""; X.paint(); return; }
    if (t.closest("[data-m-next]")) { st.n += 24; buyList(); return; }
    const o = t.closest("[data-m-open]"); if (o) { openItem(o.dataset.mOpen); return; }
    const v = t.closest("[data-m-sell]"); if (v) sellWin(v.dataset.mSell);
  });
})();
