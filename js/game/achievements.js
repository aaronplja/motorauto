/**
 * MOTORAUTO — page Succès (#/succes) : ton niveau, les récompenses à prendre, les paliers, les filtres du site, puis les succès.
 * Les succès et leurs récompenses viennent du moteur de jeu ; le serveur vérifie chaque récupération (claimBadgeReward).
 */
(function () {
  "use strict";
  let C = null, run = "", fx = null, shown = 0;
  const STEP = 24, F0 = { etat: "all", palier: "all", famille: "all", query: "", sort: "best", n: STEP };
  const f = Object.assign({}, F0);
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), $ = (id) => document.getElementById(id), nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const TIERS = [["bronze", "Bronze"], ["silver", "Argent"], ["gold", "Or"], ["diamond", "Diamant"]], tierOf = (b) => b.tier || "bronze", tierName = (b) => T((TIERS.find((t) => t[0] === tierOf(b)) || TIERS[0])[1]);
  const FAMS = [["cartes", "Cartes", /^(card|brands|epic|leg|shiny|mythic|special|sets|opened|up\d|lvmax|fuse|r-col)/], ["marques", "Marques", /^b-/], ["jeux", "Jeux", /^(quiz|pm\d|chal|r-game)/], ["pilotes", "Communauté", /^(cmt|like|car\d|photo|follow|mentor|event|rsvp|r-soc)/], ["piste", "Circuits", /^(lap|record|podium|globe|r-perf)/], ["marche", "Échanges et marché", /^(swap|sell|buy|wish)/], ["temps", "Niveau et série", /^(streak|lvl)/]];
  const famOf = (b) => (FAMS.find((x) => x[2].test(b.id)) || FAMS[0])[0];

  // ------------------------------------------------------------------ données
  const all = () => window.MAGame.BADGES.filter((b) => !window.MAGame.HIDDEN.test(b.id));
  const taken = (id) => { const d = window.MACards && window.MACards.mine && window.MACards.mine(); return !!(d && (d.bclaimed || []).indexOf(id) >= 0); };
  function rows() {
    const s = window.MAGame.statsOf(C.user.uid), got = new Set(s.badges);
    return all().map((b) => { const goal = typeof b.goal === "function" ? b.goal() : b.goal, cur = Math.min(goal, b.get(s) || 0), on = got.has(b.id); return { b, goal, cur, on, claim: on && !taken(b.id), pct: on ? 100 : goal ? Math.floor((cur / goal) * 100) : 0 }; });
  }
  const pick = (l) => {
    const q = norm(f.query).split(/\s+/).filter(Boolean);
    const r = l.filter((x) => (f.etat === "all" || (f.etat === "claim" ? x.claim : f.etat === "on" ? x.on : !x.on)) && (f.palier === "all" || tierOf(x.b) === f.palier) && (f.famille === "all" || famOf(x.b) === f.famille) && q.every((w) => norm(x.b.label + " " + x.b.desc).includes(w)));
    const rank = { bronze: 0, silver: 1, gold: 2, diamond: 3 };
    return r.sort(f.sort === "name" ? (a, z) => a.b.label.localeCompare(z.b.label, "fr") : f.sort === "tier" ? (a, z) => rank[tierOf(z.b)] - rank[tierOf(a.b)] || z.pct - a.pct : (a, z) => z.claim - a.claim || a.on - z.on || z.pct - a.pct);   // à récupérer, puis les plus proches, puis les obtenus
  };
  const RAR = { common: "Série", rare: "Sport", epic: "Élite", legendary: "Prestige" };
  /** texte de la récompense d'un succès */
  function reward(b) {
    const r = window.MAGame.badgeReward(b), p = [];
    if (r.card) p.push(r.brand ? T("1 carte") + " " + r.brand + " (" + T(RAR[r.card] || r.card) + ")" : T("1 carte") + " " + T(RAR[r.card] || r.card));
    if (r.dust) p.push(r.dust + " " + T("cristaux"));
    if (r.packs) p.push(r.packs + " " + T(r.packs > 1 ? "packs bonus" : "pack bonus"));
    return p.join(" + ");
  }
  const medal = (x, big) => `<span class="su-m ${tierOf(x.b)}${x.on ? " on" : ""}${big ? " big" : ""}" style="--p:${x.pct}%" aria-hidden="true"><i>${x.b.icon}</i></span>`;

  // ------------------------------------------------------------------ page
  function hero(l) {
    const s = window.MAGame.statsOf(C.user.uid), L = window.MAGame.levelOf(s.xp), n = l.filter((x) => x.on).length;
    return `<div class="bq-wt"><small>${T("Tes succès")}</small><b>${n}<i> / ${l.length}</i></b><p>${T("Niveau")} ${L.level.n} · ${esc(T(L.level.name))}${s.days ? ` · ${nf(s.days)} ${T(s.days > 1 ? "jours de suite" : "jour de suite")}` : ""}</p>
      <span class="pj-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${L.pct}"><u style="width:${L.pct}%"></u></span><p>${L.next ? `${T("Encore")} ${nf(L.toNext)} XP ${T("avant le niveau")} ${L.next.n}` : T("Niveau maximum")}</p>
      <div class="bq-wa"><button type="button" data-lv-open="${s.xp}">${T("Voir les niveaux")}</button></div></div>${art("succes")}`;
  }
  const claimBar = (n) => (n || run ? `<div class="pj-claim"><span><b>${run ? T("Récupération…") + " " + run : `${n} ${T(n > 1 ? "récompenses t'attendent" : "récompense t'attend")}`}</b><small>${T("Cartes, cristaux et packs bonus.")}</small></span><button type="button" class="cta-btn fill-btn" data-ac-all ${run ? "disabled" : ""}>${T("Tout récupérer")}</button></div>` : "");
  const tiers = (l) => TIERS.map(([k, t]) => { const a = l.filter((x) => tierOf(x.b) === k), n = a.filter((x) => x.on).length; return a.length ? `<button type="button" class="su-t ${k}${f.palier === k ? " on" : ""}" data-su-tier="${k}" aria-pressed="${f.palier === k}"><b>${T(t)}</b><small>${n} / ${a.length}</small><span class="pj-bar"><u style="width:${(n / a.length) * 100}%"></u></span></button>` : ""; }).join("");
  function draw() {
    const root = $("achievements-root"); if (!root) return;
    if (!C.user) { fx = null; root.innerHTML = `<div class="empty-note">${T("Connecte-toi pour")} ${T("voir tes succès")}.<br><button type="button" class="cta-btn fill-btn mt" data-action="open-auth">${T("Me connecter")}</button></div>`; return; }
    const l = rows(), nc = l.filter((x) => x.claim).length;
    if (!$("su-list")) {
      root.innerHTML = `<div class="bq pj"><section class="bq-w pj-hero" id="su-hero"></section><div id="su-claim"></div><section class="bq-s"><header class="bq-h"><h2>${T("Paliers")}</h2></header><div class="su-ts" id="su-tiers"></div></section><section class="bq-s"><header class="bq-h"><h2>${T("Tous les succès")}</h2></header><div id="su-fx"></div><div id="su-list"></div></section></div>`;
      fx = window.MAFilters.mount($("su-fx"), { search: { id: "su-q", ph: "Rechercher un succès…" }, quick: "etat", noun: ["succès", "succès"], count: () => shown,
        get: () => f, set: (k, v, quiet) => { f[k] = v; f.n = STEP; if (!quiet) draw(); }, apply: draw, sort: { opts: [["best", "Les plus proches d'abord"], ["tier", "Par palier"], ["name", "Nom (A-Z)"]] },
        groups: [{ key: "etat", label: "État", opts: [["all", "Tous"], ["claim", "À récupérer"], ["off", "En cours"], ["on", "Obtenus"]] }, { key: "palier", label: "Palier", opts: () => [["all", "Tous"]].concat(TIERS.filter((t) => all().some((b) => tierOf(b) === t[0]))) }, { key: "famille", label: "Famille", opts: [["all", "Toutes"]].concat(FAMS.map((x) => [x[0], x[1]])) }] });
    }
    const r = pick(l); shown = r.length;
    $("su-hero").innerHTML = hero(l); $("su-claim").innerHTML = claimBar(nc); $("su-claim").hidden = !(nc || run); $("su-tiers").innerHTML = tiers(l); fx.paint();
    $("su-list").innerHTML = r.length ? `<div class="su-g" role="list">${r.slice(0, f.n).map((x) => `<button type="button" class="su-c${x.claim ? " claim" : x.on ? " got" : ""}" role="listitem" data-ac-open="${esc(x.b.id)}">${medal(x)}<b>${esc(T(x.b.label))}</b><small>${x.claim ? T("À récupérer") : x.on ? T("Obtenu") : `${nf(x.cur)} / ${nf(x.goal)}`}</small></button>`).join("")}</div>${r.length > f.n ? `<button type="button" class="cta-btn btn-ghost pj-next" data-su-next>${T("Voir plus")} (${r.length - f.n})</button>` : ""}` : `<div class="empty-note"><b>${T("Aucun succès ici")}</b><span>${T("Essaie une autre recherche ou retire un filtre.")}</span></div>`;
  }

  // ------------------------------------------------------------------ fenêtres
  function sheet(id) {
    const x = rows().find((y) => y.b.id === id); if (!x) return; const b = x.b;
    window.MAShop.pop(T(b.label), `<div class="su-big">${medal(x, 1)}</div><h2>${esc(T(b.label))}</h2><p class="bq-ab">${esc(T(b.desc))}</p>
      <span class="pj-bar big"><u style="width:${x.pct}%"></u></span><dl class="bq-dl"><div><dt>${T("Avancement")}</dt><dd>${nf(x.cur)} / ${nf(x.goal)}</dd></div><div><dt>${T("Palier")}</dt><dd>${tierName(b)}</dd></div><div><dt>${T("Récompense")}</dt><dd>${esc(reward(b))}</dd></div></dl>
      ${x.claim ? `<button type="button" class="cta-btn fill-btn" data-ac-claim="${esc(b.id)}">${T("Récupérer")}</button>` : `<p class="bq-nt">${x.on ? T("Récompense récupérée") : `${T("Encore")} <b>${nf(x.goal - x.cur)}</b> ${T("pour le débloquer.")}`}</p>`}`);
  }
  async function claim(id, btn) {
    btn.disabled = true;
    try {
      const r = await window.MAGameAPI.call("claimBadgeReward", { id }), b = window.MAGame.BADGES.find((x) => x.id === id), w = r.reward || {}; window.MACards.applyDoc(r.doc); window.MAShop.close();
      C.toast(T("Récompense récupérée") + " : " + reward(b), "ok"); window.MACards.showReward({ title: T("Récompense récupérée"), sub: b ? b.label : "", card: w.card, dust: w.dust, packs: w.packs });
      document.dispatchEvent(new CustomEvent("ma:badgeclaim")); draw();
    } catch (e) { btn.disabled = false; C.toast(e.message, "err"); }
  }
  /** récupère d'un coup toutes les récompenses de succès, puis montre le total et les cartes gagnées */
  async function acAll() {
    if (run || !C.user) return; const uid = C.user.uid, list = rows().filter((x) => x.claim).map((x) => x.b); if (!list.length) return;
    let dust = 0, packs = 0, ok = 0, err = ""; const cards = [];
    const bar = () => { if ($("su-claim")) $("su-claim").innerHTML = claimBar(1); }; run = String(list.length); bar();
    const res = await window.MAGameAPI.many("claimBadgeReward", list.map((x) => ({ id: x.id })), (i) => { run = (i + 1) + " / " + list.length; bar(); });
    if (!C.user || C.user.uid !== uid) { run = ""; return; }
    res.forEach((x) => { if (x.error) { err = x.error.message || "Erreur"; return; } const w = x.r.reward || {}; window.MACards.applyDoc(x.r.doc); ok++; dust += w.dust || 0; packs += w.packs || 0; if (w.card) cards.push(w.card); });
    run = ""; document.dispatchEvent(new CustomEvent("ma:badgeclaim")); if (C.Router.is("achievements")) draw(); if (err) C.toast(err, "err"); if (!ok) return;
    window.MAShop.pop(T("Récompenses récupérées"), `<h2>${T("Récompenses récupérées")}</h2><p class="bq-ab">${ok} ${T("succès")}</p>
      <div class="ac-gains">${dust ? `<span><b>+${nf(dust)}</b>${T("cristaux")}</span>` : ""}${packs ? `<span><b>+${packs}</b>${T(packs > 1 ? "packs bonus" : "pack bonus")}</span>` : ""}${cards.length ? `<span><b>+${cards.length}</b>${T(cards.length > 1 ? "cartes" : "carte")}</span>` : ""}</div>
      ${cards.length ? `<div class="ac-won">${cards.map((id) => { const c = window.MACards.cardObj(id); return c ? window.MACards.cardHtml(c, { owned: true, count: 0 }) : ""; }).join("")}</div>` : ""}<button type="button" class="cta-btn fill-btn" data-x>${T("Super !")}</button>`, "wide");
  }
  async function enter() {
    const root = $("achievements-root"); if (root && C.user && !$("su-list")) root.innerHTML = `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i><i></i></div>`;
    if (C.user) { try { await window.MAGame.loadAll(true); } catch (_) { /* affichage partiel */ } try { await window.MACards.load(); } catch (_) { /* les récompenses déjà prises restent inconnues */ } }
    if (C.Router.is("achievements")) draw();
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("achievements", { enter, leave: () => { const r = $("achievements-root"); if (r) r.innerHTML = ""; fx = null; Object.assign(f, F0); } });
    document.addEventListener("ma:auth", () => { if (ctx.Router.is("achievements")) { const r = $("achievements-root"); if (r) r.innerHTML = ""; enter(); } });
    document.addEventListener("click", (e) => {
      const t = e.target; if (!t.closest) return; let b;
      if ((b = t.closest("[data-su-tier]"))) { f.palier = f.palier === b.dataset.suTier ? "all" : b.dataset.suTier; f.n = STEP; draw(); }
      else if (t.closest("[data-su-next]")) { f.n += STEP; draw(); }
      else if (t.closest("[data-ac-all]")) acAll();
      else if ((b = t.closest("[data-ac-open]"))) { if (C.user) sheet(b.dataset.acOpen); }
      else if ((b = t.closest("[data-ac-claim]"))) claim(b.dataset.acClaim, b);
    });
  });
})();
