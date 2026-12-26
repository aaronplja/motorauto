/**
 * MOTORAUTO — Échanges › Souhaits : ma liste (où trouver chaque carte) et ce que cherchent les autres pilotes parmi mes doublons.
 *   wishlists/{uid} { ids (40 maximum), updatedAt }, écrit par MACards.toggleWish
 */
(function () {
  "use strict";
  const X = window.MAExchange, T = X.T, $ = (id) => document.getElementById(id), C = () => X.ctx();
  const st = { sub: "mine", all: false, query: "" }; let fx = null, count = 0;
  /** pilotes qui ont cette carte en double */
  const holders = (id) => X.D.others.filter((o) => o.dups.includes(id));
  function view(host) {
    const asked = askers().filter((r) => r.mine.length).length;
    host.innerHTML = `<div class="x-seg" role="tablist"><button type="button" role="tab" class="${st.sub === "mine" ? "on" : ""}" aria-selected="${st.sub === "mine"}" data-w-sub="mine">${T("Ma liste")} <i>${X.myWishes().length}</i></button><button type="button" role="tab" class="${st.sub === "asked" ? "on" : ""}" aria-selected="${st.sub === "asked"}" data-w-sub="asked">${T("Ils cherchent")}${asked ? ` <i>${asked}</i>` : ""}</button></div><div id="w-body"></div>`;
    (st.sub === "mine" ? list : others)($("w-body"));
  }
  function list(b) {
    const ids = X.myWishes().sort((a, c) => (X.has(a) > 0) - (X.has(c) > 0) || holders(c).length - holders(a).length || X.rank(a) - X.rank(c));
    const add = `<button type="button" class="cta-btn fill-btn" data-w-add>${X.ico("plus")}<span>${T("Ajouter une carte")}</span></button>`;
    b.innerHTML = ids.length ? `<div class="x-wtop"><p class="x-lead">${T("Les autres pilotes voient ta liste. Tu es prévenu quand une de ces cartes est mise en vente.")}</p>${add}</div><div class="x-wish">${ids.map((id) => {
      const h = holders(id).length, o = X.offers ? X.offers(id)[0] : null, got = X.has(id) > 0;
      return `<article class="x-w${got ? " got" : ""}"><button type="button" class="x-rm" data-w-rm="${X.esc(id)}" aria-label="${T("Retirer")} ${X.esc(X.nameOf(id))}">${X.ico("x")}</button><div class="x-wc">${X.face(id)}</div><div><b data-no-i18n>${X.esc(X.nameOf(id))}</b>${got ? `<small>${T("Tu l'as obtenue")}</small>` : `${o ? `<button type="button" class="x-go" data-m-open="${X.esc(o.id)}">${T("Acheter")} ${window.MA.dustIcon(15)} ${o.price}</button>` : ""}${h ? `<button type="button" class="x-go alt" data-w-who="${X.esc(id)}">${X.plural(h, "pilote l'échange", "pilotes l'échangent")}</button>` : ""}${!o && !h ? `<small>${T("Introuvable pour l'instant")}</small>` : ""}`}</div></article>`; }).join("")}</div>`
      : X.empty(T("Ta liste est vide"), T("Ajoute les cartes que tu cherches : tu verras ici qui les échange ou les vend."), add);
    if (X.loadMarket && !list.done) { list.done = true; X.loadMarket().then(() => { if (X.here() && $("w-body") && st.sub === "mine") X.paint(); }); }
  }
  /** les listes des autres : d'abord ceux qui cherchent un de mes doublons */
  function askers() {
    const sp = new Set(X.spares()), out = [];
    X.D.wishes.forEach((ids, uid) => { if (uid === C().user.uid || !X.D.users.has(uid)) return; const o = X.D.others.find((x) => x.uid === uid), own = (o && o.owned) || {}, l = ids.filter((id) => X.card(id) && !(own[id] > 0)); if (l.length) out.push({ uid, o, ids: l, mine: l.filter((id) => sp.has(id)) }); });
    return out.sort((a, b) => b.mine.length - a.mine.length || b.ids.length - a.ids.length);
  }
  function others(b) {
    b.innerHTML = `<div id="w-fx"></div><div id="w-list" class="x-rows"></div>`;
    fx = window.MAFilters.mount($("w-fx"), { search: { id: "w-q", ph: "Un pilote ou une carte…" }, noun: ["pilote", "pilotes"], count: () => count, quick: "all", def: { all: "no" }, groups: [{ key: "all", label: "Afficher", opts: [["no", "Cherchent un de tes doublons"], ["yes", "Toutes les listes"]] }],
      get: () => ({ query: st.query, all: st.all ? "yes" : "no" }), set: (k, v) => { if (k === "all") st.all = v === "yes"; else st.query = v; rows(); }, apply: () => rows() });
    rows();
  }
  function rows() {
    const box = $("w-list"); if (!box) return; const q = st.query.trim();
    const l = askers().filter((r) => st.all || r.mine.length).filter((r) => !q || window.MA.matchText(X.who(r.uid), q) || r.ids.some((id) => window.MA.matchText(X.text(id), q))); count = l.length; fx.paint();
    box.innerHTML = l.length ? l.slice(0, 40).map((r) => { const show = st.all ? r.mine.concat(r.ids.filter((id) => !r.mine.includes(id))) : r.mine, can = r.o && X.matchOf(r.o).want.length;
      return `<article class="x-row"><header><a href="#/pilote/${encodeURIComponent(r.uid)}" class="x-who">${C().avatarImg(X.user(r.uid).avatar, "x-av")}<span><b data-no-i18n>${X.esc(X.who(r.uid))}</b><small>${r.mine.length ? X.plural(r.mine.length, "de tes doublons l'intéresse", "de tes doublons l'intéressent") : X.plural(r.ids.length, "carte recherchée", "cartes recherchées")}</small></span></a>${r.mine.length && can ? `<button type="button" class="cta-btn fill-btn" data-x-with="${X.esc(r.uid)}" data-give="${X.esc(r.mine[0])}">${T("Proposer")}</button>` : ""}</header>
        <div class="x-strip">${show.slice(0, 12).map((id) => { const m = r.mine.includes(id); return `<button type="button" class="x-c${m ? " mine" : ""}" ${m && can ? `data-x-with="${X.esc(r.uid)}" data-give="${X.esc(id)}"` : "disabled"} aria-label="${X.esc(X.nameOf(id))}">${X.face(id)}${m ? `<em>${T("Tu l'as en double")}</em>` : ""}</button>`; }).join("")}</div></article>`; }).join("")
      : X.empty(T("Personne pour l'instant"), st.all ? T("Aucun pilote n'a publié de liste.") : T("Aucun pilote ne cherche un de tes doublons."));
  }
  /** « qui l'échange ? » */
  function whoWin(id) {
    const l = holders(id).slice(0, 40), can = X.spares().length > 0;
    X.popup("who", X.nameOf(id), `<header class="x-wh"><span class="x-th">${X.face(id)}</span><div><small>${T("Ils l'ont en double")}</small><h2 data-no-i18n>${X.esc(X.nameOf(id))}</h2></div></header><div class="x-list">${l.map((o) => `<button type="button" class="x-li" data-u="${X.esc(o.uid)}" ${can ? "" : "disabled"}>${C().avatarImg(X.user(o.uid).avatar, "x-av")}<b data-no-i18n>${X.esc(X.who(o.uid))}</b><span>${T("Proposer")}</span></button>`).join("")}</div>${can ? "" : `<p class="x-none">${T("Il te faut d'abord un doublon à donner.")}</p>`}`, (e) => { const u = e.target.closest("[data-u]"); if (u) X.compose(u.dataset.u, { want: id }); });
  }
  /** ajouter des cartes à ma liste */
  function addWin() {
    let q = "", changed = false;
    const pool = window.MACards.pool().filter((c) => !X.has(c.id)).sort((a, b) => X.rank(a.id) - X.rank(b.id));
    const w = X.popup("add", T("Ajouter une carte"), `<header class="x-wh"><div><h2>${T("Que cherches-tu ?")}</h2><small class="x-cnt"></small></div></header><label class="fx-search">${window.MAFilters.ico("lens")}<input type="search" placeholder="${T("Rechercher une carte…")}" aria-label="${T("Rechercher une carte")}" autocomplete="off"></label><div class="x-pick"></div><footer class="one"><button type="button" class="cta-btn fill-btn" data-x-close>${T("Terminé")}</button></footer>`, async (e) => {
      const c = e.target.closest("[data-id]"); if (!c || c.disabled) return; c.disabled = true; changed = true; await window.MACards.toggleWish(c.dataset.id); draw(false);
    });
    function draw(top) {
      const my = new Set(window.MACards.myWish()), l = pool.filter((c) => !q || window.MA.matchText(`${c.brand} ${c.model}`, q)).slice(0, 30), box = w.querySelector(".x-pick"), y = top ? 0 : box.scrollTop;
      w.querySelector(".x-cnt").textContent = `${my.size} / ${X.WISH_MAX}`;
      box.innerHTML = l.map((c) => { const on = my.has(c.id); return `<button type="button" class="x-c${on ? " on" : ""}" data-id="${X.esc(c.id)}" aria-pressed="${on}" aria-label="${X.esc(X.nameOf(c.id))}">${X.face(c.id)}${on ? `<i class="x-tick">${X.ico("check")}</i>` : ""}</button>`; }).join("") || `<p class="x-none">${T("Aucune carte trouvée.")}</p>`; box.scrollTop = y;
    }
    let t = 0; w.querySelector("input").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); draw(true); }, 120); });
    draw(true); const end = new MutationObserver(() => { if (!w.isConnected) { end.disconnect(); if (changed && X.here()) X.paint(); } }); end.observe(document.body, { childList: true });
  }
  X.views.wish = view;
  document.addEventListener("click", async (e) => {
    const t = e.target; if (!t.closest || !t.closest("#exchange-root")) return;
    const s = t.closest("[data-w-sub]"); if (s) { st.sub = s.dataset.wSub; X.paint(); return; }
    if (t.closest("[data-w-add]")) { addWin(); return; }
    const r = t.closest("[data-w-rm]"); if (r) { r.disabled = true; await window.MACards.toggleWish(r.dataset.wRm); X.paint(); return; }
    const w = t.closest("[data-w-who]"); if (w) whoWin(w.dataset.wWho);
  });
  document.addEventListener("ma:auth", () => { list.done = false; st.sub = "mine"; });
})();
