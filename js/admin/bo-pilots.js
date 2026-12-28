/**
 * MOTORAUTO — Administration › Pilotes et Équipe : une seule fiche par pilote, avec tout ce qu'on peut faire pour lui.
 *   users, collections/{uid} (cristaux, cartes), mutes/{uid} { untilMs, perma, reason }, admins/{uid}, pro_grants/{uid}
 * Cadeaux et cartes : fonctions du serveur adminGameTool et adminGrantCard. Nommer un administrateur : administrateur principal seulement.
 */
(function () {
  "use strict";
  const B = window.MABO, esc = B.esc, G = window.MAGameCore, C = () => B.ctx(), db = () => C().db;
  const st = { query: "", kind: "all", sort: "name", n: 40 }; let fx = null, count = 0;
  B.source("mutes", () => B.docs(db().collection("mutes").limit(200)).then((l) => l.filter((m) => m.perma || m.untilMs > Date.now())));
  B.source("admins", () => C().MA.admins.load(db()).then(() => B.docs(db().collection("admins").limit(200))));
  B.source("grants", () => B.docs(db().collection("pro_grants").limit(500)).catch(() => []));
  const muted = (uid) => (B.get("mutes") || []).find((m) => m.id === uid), isAdm = (uid) => C().MA.admins.has(uid), users = () => B.get("users") || [];
  const car = (u) => (u.currentCar && !/^(Non renseignée|Projet Principal)$/.test(u.currentCar) ? u.currentCar : ""), av = (u, c) => C().avatarImg(u.avatar, c || "bo-av");
  const tags = (u) => (isAdm(u.id) ? `<em class="bo-tag a">Admin</em>` : "") + (muted(u.id) ? `<em class="bo-tag m">Sourdine</em>` : "");

  function render(host) {
    host.innerHTML = `<div id="bo-pfx"></div><div class="bo-list" id="bo-plist">${B.skel()}</div>`;
    fx = window.MAFilters.mount(host.querySelector("#bo-pfx"), { search: { id: "bo-pq", ph: "Pseudo ou voiture…", label: "Rechercher un pilote" }, quick: "kind", noun: ["pilote", "pilotes"], count: () => count, get: () => st, set: (k, v, q) => { st[k] = v; st.n = 40; if (!q) list(); }, apply: () => list(),
      sort: { opts: [["name", "Nom (A-Z)"], ["new", "Derniers inscrits"]] }, groups: [{ key: "kind", label: "Afficher", opts: [["all", "Tous"], ["new", "Inscrits cette semaine"], ["muted", "En sourdine"], ["admin", "Administrateurs"]] }] });
    const box = host.querySelector("#bo-plist"); B.use(box, ["users", "mutes", "admins"], list);
  }
  function list() {
    const box = document.getElementById("bo-plist"); if (!box || !B.get("users")) return; const q = st.query.trim(), week = Date.now() - 7 * 864e5;
    const l = users().filter((u) => (st.kind === "all" || (st.kind === "new" ? B.ms(u.createdAt) > week : st.kind === "muted" ? muted(u.id) : isAdm(u.id))) && (!q || window.MA.matchText(u.name + " " + (u.currentCar || ""), q)));
    if (st.sort === "new" || st.kind === "new") l.sort((a, b) => B.ms(b.createdAt) - B.ms(a.createdAt)); count = l.length; fx.paint();
    box.innerHTML = l.length ? l.slice(0, st.n).map((u) => `<button type="button" class="bo-row" data-p="${esc(u.id)}">${av(u)}<span><b>${esc(u.name)} ${tags(u)}</b><small>${esc(car(u) || "Voiture non renseignée")}${st.sort === "new" && B.ms(u.createdAt) ? " · inscrit " + B.when(u.createdAt) : ""}</small></span>${B.ico("next")}</button>`).join("") + (l.length > st.n ? `<button type="button" class="cta-btn btn-ghost bo-more" data-pmore>Afficher plus de pilotes</button>` : "") : B.empty("Aucun pilote", "Essaie une autre recherche ou un autre filtre.");
  }

  // ------------------------------------------------------------------ fiche d'un pilote
  async function pilot(uid) {
    if (!uid) return; await Promise.all(["users", "mutes", "admins"].map((k) => B.load(k).catch(() => {})));
    let u = users().find((x) => x.id === uid); if (!u) { const s = await db().collection("users").doc(uid).get().catch(() => null); u = s && s.exists ? Object.assign({ id: uid, name: s.data().username || "Pilote" }, s.data()) : null; }
    if (!u) { C().toast("Ce profil n'existe plus.", "err"); return; }
    let col = null, pro = null, serie = {}; const c = C(), me = uid === c.user.uid, name = u.name, dm = "#/chat/dm/" + encodeURIComponent(uid);
    const w = B.pop(name, B.skel(2), { wide: true, head: `<div class="bo-ph">${av(u, "bo-av big")}<div><h2>${esc(name)} ${tags(u)}</h2><small>${esc(car(u) || "Voiture non renseignée")}${B.ms(u.createdAt) ? " · inscrit " + B.when(u.createdAt) : ""}</small></div></div>`, click, submit });
    const read = async () => { const [a, b, s] = await Promise.all([db().collection("collections").doc(uid).get().catch(() => null), db().collection("pro_grants").doc(uid).get().catch(() => null), db().collection("streaks").doc(uid).get().catch(() => null)]); serie = s && s.exists ? s.data() : {}; col = a && a.exists ? a.data() : {}; pro = b && b.exists ? b.data() : null; };
    const tile = (n, l) => `<div><b>${B.nf(n)}</b><small>${l}</small></div>`, big = (a, i, t, s, cls) => `<button type="button" class="bo-act ${cls || ""}" data-a="${a}">${B.ico(i)}<span><b>${t}</b>${s ? `<small>${s}</small>` : ""}</span></button>`;
    function draw() {
      if (!w.isConnected) return; const today = G.dayKey(), m = muted(uid), live = pro && B.ms(pro.until) > Date.now(), leg = Object.keys(col.owned || {}).filter((id) => (G.LEGEND_IDS || Object.values(G.LEGENDS || {})).includes(id) && col.owned[id] > 0);
      w.querySelector(".bo-in").innerHTML = `<div class="bo-stats">${tile(col.count || 0, "cartes")}${tile(col.dust || 0, "cristaux")}${tile(col.opened || 0, "packs ouverts")}${tile(col.bonus || 0, "packs en attente")}</div>
        <div class="bo-links"><a class="cta-btn btn-ghost" href="#/pilote/${encodeURIComponent(uid)}">Voir le profil</a>${me ? "" : `<a class="cta-btn btn-ghost" href="${dm}">Écrire</a>`}</div>
        <h3>Offrir</h3><form class="bo-gift" data-gift><div class="bo-chips" role="group" aria-label="Cadeau">${[["bonus", "Packs"], ["dust", "Cristaux"]].map(([k, l], n) => `<label class="bo-rad"><input type="radio" name="k" value="${k}" ${n ? "" : "checked"}><span>${l}</span></label>`).join("")}</div><div class="bo-line"><input type="number" name="n" min="1" max="100000" value="3" inputmode="numeric" aria-label="Quantité"><button type="submit" class="cta-btn fill-btn">Offrir</button></div></form>
        <div class="bo-acts">${big("card", "cards", "Donner ou retirer une carte", "Toutes les cartes, spéciales comprises")}${big("reset", "gift", "Rendre le pack du jour", "Il pourra l'ouvrir de nouveau")}${big("wheel", "star", "Réarmer la roue du jour", today === col.wheelDay ? "Déjà tournée aujourd'hui" : "Pas encore tournée aujourd'hui")}${big("daycard", "cards", "Réarmer la carte du jour", today === col.dcDay ? "Déjà récupérée aujourd'hui" : "Pas encore récupérée aujourd'hui")}${big("serie", "star", "Redonner une série de jours", serieTxt(serie))}${big("pro", "pro", live ? "Accès PRO offert" : "Offrir l'accès PRO", live ? "Jusqu'au " + new Date(B.ms(pro.until)).toLocaleDateString("fr-FR") : "Choisir la durée")}</div>
        ${me ? "" : `<h3>Modération</h3><div class="bo-acts">${m ? big("unmute", "mute", "Lever la sourdine", (m.perma ? "Définitive" : "Jusqu'au " + new Date(m.untilMs).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })) + (m.reason ? " · " + esc(m.reason) : "")) : isAdm(uid) ? "" : big("mute", "mute", "Mettre en sourdine", "Il lit, mais ne publie plus")}${c.isSuper ? big("adm", "shield", isAdm(uid) ? "Retirer le grade d'administrateur" : "Nommer administrateur", "") : ""}</div>`}
        <details class="bo-det danger"><summary>Actions définitives</summary><div class="bo-acts">${leg.length ? big("legend", "star", "Retirer une carte Héritage", B.pl(leg.length, "carte") + " Héritage", "red") : ""}${big("all", "layers", "Tout débloquer", "Une copie de chaque carte", "red")}${big("zero", "trash", "Remettre la collection à zéro", "Cartes, cristaux et packs", "red")}${me || isAdm(uid) ? "" : big("del", "trash", "Supprimer le profil", "Le compte de connexion reste actif", "red")}</div></details>`;
    }
    const redo = async () => { await read(); draw(); if (uid === c.user.uid && window.MACards) window.MACards.load(true).catch(() => {}); }, note = (d) => B.log("game-tool", { target: uid, targetName: name, detail: d });
    async function submit(e) {
      const f = e.target; if (!f.matches("[data-gift]")) return; const k = f.elements.k.value, n = Math.floor(Number(f.elements.n.value)); if (!(n > 0) || (k === "bonus" && n > 100)) { c.toast(k === "bonus" ? "De 1 à 100 packs à la fois." : "Indique une quantité.", "err"); return; }
      const what = k === "bonus" ? B.pl(n, "pack") : B.pl(n, "cristal", "cristaux"); if (await B.run(f.querySelector("[type=submit]"), () => B.tool(k, { uid, qty: n }), `${what} pour ${name}.`)) { note(k + " ×" + n); if (!me) c.MA.notif.send(uid, { type: "game", from: "MOTORAUTO", text: `L'équipe t'offre ${what}.`, link: "index.html#/jouer/boutique" }); redo(); }
    }
    async function click(e) {
      const b = e.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a;
      if (a === "card") return giveCard(u);
      if (a === "pro") { B.closePop(); location.hash = "#/admin/pro"; if (window.MAPro && window.MAPro.admin && window.MAPro.admin.section) window.MAPro.admin.section("access", uid, name); return; }
      if (a === "serie") return streak(u);
      if (a === "reset") { if (await B.run(b, () => B.tool("resetDaily", { uid }), "Pack du jour rendu.")) { note("resetDaily"); redo(); } return; }
      if (a === "wheel" || a === "daycard") { const k = a === "wheel" ? "resetWheel" : "resetDayCard"; if (await B.run(b, () => B.tool(k, { uid }), a === "wheel" ? "Roue du jour réarmée." : "Carte du jour réarmée.")) { note(k); redo(); } return; }
      if (a === "mute") return mute(uid, name);
      if (a === "unmute") { if (await B.run(b, () => db().collection("mutes").doc(uid).delete(), "Sourdine levée.")) { B.log("unmute", { target: uid, targetName: name }); await B.load("mutes", true); draw(); list(); } return; }
      if (a === "adm") { await window.MAApp.toggleAdmin(uid, name); B.drop("admins"); await B.load("admins", true).catch(() => {}); draw(); list(); return; }
      if (a === "all" && !await B.ask(`Débloquer toutes les cartes pour ${name} ?`, "Tout débloquer")) return;
      if (a === "zero" && !await B.ask(`Remettre à zéro la collection de ${name} ?\nCartes, cristaux et packs sont effacés. C'est définitif.`, "Tout effacer")) return;
      if (a === "all" || a === "zero") { if (await B.run(b, () => B.tool(a === "all" ? "unlockAll" : "resetCollection", { uid }), "C'est fait.")) { note(a === "all" ? "unlockAll" : "resetCollection"); redo(); } return; }
      if (a === "legend") return legend(u, col);
      if (a === "del") {
        if (!await B.ask(`Supprimer le profil de ${name} ?\nIl disparaît de la communauté pour tout le monde. Le compte de connexion se supprime dans la console Firebase.`, "Supprimer le profil")) return;
        if (await B.run(b, async () => { await db().collection("users").doc(uid).collection("garage").doc("data").delete().catch(() => {}); await db().collection("users").doc(uid).delete(); }, "Profil supprimé.")) { B.log("user-delete", { target: uid, targetName: name, detail: "profil supprimé" }); B.put("users", users().filter((x) => x.id !== uid)); B.closePop(); list(); }
      }
    }
    await read(); draw();
  }
  // ------------------------------------------------------------------ série de jours (streaks/{uid} : écriture permise aux administrateurs par les règles)
  const daysAgo = (d) => Math.round((Date.parse(G.dayKey() + "T12:00:00Z") - Date.parse(String(d) + "T12:00:00Z")) / 864e5);
  /** série encore en cours ? (venu hier ou aujourd'hui, ou assez de gels pour couvrir l'absence) */
  const alive = (s) => !!s.last && daysAgo(s.last) - 1 <= (Number(s.freezes) || 0);
  const serieTxt = (s) => (!s.last ? "Aucune série pour l'instant" : `${alive(s) ? "En cours" : "Perdue"} : ${B.pl(Number(s.days) || 0, "jour")} · record ${Number(s.best) || 0}`);
  async function streak(u) {
    const ref = db().collection("streaks").doc(u.id), snap = await ref.get().catch(() => null), s = snap && snap.exists ? snap.data() : {}, top = Math.max(Number(s.best) || 0, Number(s.days) || 0, 1);
    B.pop(`Série de ${u.name}`, `<form id="bo-se"><p>${serieTxt(s)}.</p><label class="bo-f"><span>Nombre de jours</span><input type="number" name="n" min="1" max="3650" value="${top}" inputmode="numeric" required></label><p>La série repart d'aujourd'hui : elle continue dès sa prochaine visite, demain au plus tard.</p></form>`, { foot: `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-se" class="cta-btn fill-btn">Enregistrer</button>`,
      submit: async (e, w) => {
        const c = C(), n = Math.floor(Number(e.target.elements.n.value)); if (!(n >= 1 && n <= 3650)) { c.toast("Indique un nombre de jours, de 1 à 3650.", "err"); return; }
        const r = await B.run(w.querySelector("[type=submit]"), () => ref.set({ days: n, best: Math.max(Number(s.best) || 0, n), last: G.dayKey(), freezes: Number(s.freezes) || 0, fzMonth: s.fzMonth || "", updatedAt: c.FieldValue.serverTimestamp() }), `Série de ${u.name} : ${B.pl(n, "jour")}.`);
        if (!r) return; B.log("game-tool", { target: u.id, targetName: u.name, detail: `série : ${Number(s.days) || 0} → ${n} jours` });
        if (u.id !== c.user.uid) c.MA.notif.send(u.id, { type: "game", from: "MOTORAUTO", text: `Ta série de jours est de nouveau à ${B.pl(n, "jour")}.`, link: "index.html#/pilotes" });
        pilot(u.id);
      } });
  }
  /** donner ou retirer n'importe quelle carte, avec un aperçu */
  async function giveCard(u, preset) {
    const M = window.MACards; await Promise.all([M.loadSpecials().catch(() => {}), M.loadRarOv().catch(() => {})]);
    const all = Array.from(M.specials().values()).map((s) => s.id).concat(M.pool().map((c) => c.id)); let id = preset || "", q = "";
    const w = B.pop(`Carte pour ${u.name}`, `<div class="bo-give"></div>`, { wide: true, click, input: (e) => { if (e.target.id !== "bo-cq") return; q = e.target.value; res(); } });
    const res = () => { const l = all.filter((x) => { const c = M.cardObj(x); return c && (!q.trim() || window.MA.matchText(`${c.brand} ${c.model}`, q)); }).slice(0, 24); w.querySelector(".bo-cards").innerHTML = l.map((x) => `<button type="button" data-c="${esc(x)}" aria-label="${esc(B.carName(M.cardObj(x)))}">${M.cardHtml(M.cardObj(x), { cls: "tcg-mini" })}<small class="mi-n">${esc(B.carName(M.cardObj(x)))}</small></button>`).join("") || `<p class="bo-none">Aucune carte trouvée.</p>`; };
    function draw() {
      const box = w.querySelector(".bo-give"), c = id && M.cardObj(id);
      if (!c) { box.innerHTML = `<label class="fx-search">${window.MAFilters.ico("lens")}<input type="search" id="bo-cq" placeholder="Rechercher une carte…" aria-label="Rechercher une carte" autocomplete="off" value="${esc(q)}"></label><div class="bo-cards"></div>`; res(); return; }
      box.innerHTML = `<div class="bo-one"><div class="bo-onec">${M.cardHtml(c, { cls: "tcg-mini" })}</div><div><b>${esc(B.carName(c))}</b><label class="bo-f"><span>Exemplaires (10 au plus)</span><input type="number" id="bo-qty" min="1" max="10" value="1" inputmode="numeric"></label><button type="button" class="cta-btn fill-btn" data-g="grant">Donner la carte</button><button type="button" class="cta-btn btn-ghost" data-g="revoke">Retirer la carte</button>${preset ? "" : `<button type="button" class="cta-btn btn-ghost" data-back>Choisir une autre carte</button>`}</div></div>`;
    }
    async function click(e) {
      const c = e.target.closest("[data-c]"); if (c) { id = c.dataset.c; draw(); return; } if (e.target.closest("[data-back]")) { id = ""; draw(); return; }
      const g = e.target.closest("[data-g]"); if (!g) return; const mode = g.dataset.g, qty = Math.max(1, Math.min(10, Math.floor(Number(w.querySelector("#bo-qty").value)) || 1)), nm = B.carName(M.cardObj(id));
      if (mode === "revoke" && !await B.ask(`Retirer ${B.pl(qty, "exemplaire")} de « ${nm} » à ${u.name} ?`, "Retirer")) return;
      const r = await B.run(g, () => window.MAGameAPI.call("adminGrantCard", { uid: u.id, cardId: id, qty, mode }), (x) => (mode === "grant" ? `Carte donnée à ${u.name}${x.serials && x.serials.length ? " (n° " + x.serials.join(", ") + ")" : ""}.` : "Carte retirée."));
      if (r) { B.log("special-grant", { target: u.id, targetName: u.name, detail: (mode === "grant" ? "carte donnée : " : "carte retirée : ") + nm }); B.drop("specials"); B.closePop(); if (B.at() === "cartes") B.again(); }
    }
    draw(); const f = w.querySelector("#bo-cq"); if (f) f.focus({ preventScroll: true });
  }
  function legend(u, col) {
    const L = G.LEGENDS || {}, own = Object.keys(L).filter((k) => (col.owned || {})[L[k]] > 0), M = window.MACards;
    B.pop("Retirer une carte Héritage", `<form id="bo-leg"><div class="bo-list">${own.map((k, n) => `<label class="bo-row"><input type="radio" name="c" value="${esc(L[k])}" ${n ? "" : "checked"}><span><b>${esc(B.carName(M.cardObj(L[k])) || L[k])}</b></span></label>`).join("")}</div><label class="bo-ck"><input type="checkbox" name="r"><span>Rouvrir l'album : le pilote pourra regagner la carte et ses cristaux</span></label></form>`, { foot: `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-leg" class="cta-btn bo-danger">Retirer</button>`,
      submit: async (e, w) => { const f = e.target.elements, id = f.c.value, nm = B.carName(M.cardObj(id)); const r = await B.run(w.querySelector("[type=submit]"), () => B.tool("revokeLegend", { uid: u.id, cardId: id, reopen: f.r.checked }), "Carte Héritage retirée."); if (r) { B.log("game-tool", { target: u.id, targetName: u.name, detail: "Héritage retirée : " + nm + (r.reopened ? " (album rouvert)" : "") }); pilot(u.id); } } });
  }
  const DUR = [["1h", "1 heure", 36e5], ["24h", "24 heures", 864e5], ["7d", "7 jours", 6048e5], ["30d", "30 jours", 2592e6], ["perma", "Définitive", 0]];
  function mute(uid, name) {
    B.pop(`Sourdine pour ${name}`, `<form id="bo-mu"><p>Le pilote garde l'accès au site, mais ne peut plus écrire ni publier.</p><div class="bo-chips wrap" role="group" aria-label="Durée">${DUR.map(([k, l], n) => `<label class="bo-rad"><input type="radio" name="d" value="${k}" ${n === 1 ? "checked" : ""}><span>${l}</span></label>`).join("")}</div><label class="bo-f"><span>Motif (le pilote le voit)</span><input name="r" maxlength="140" autocomplete="off" placeholder="Propos injurieux dans le salon"></label></form>`, { foot: `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-mu" class="cta-btn bo-danger">Mettre en sourdine</button>`,
      submit: async (e, w) => {
        const d = DUR.find((x) => x[0] === e.target.elements.d.value), reason = e.target.elements.r.value.trim(), perma = d[0] === "perma", c = C();
        const r = await B.run(w.querySelector("[type=submit]"), () => db().collection("mutes").doc(uid).set({ untilMs: perma ? 4102444800000 : Date.now() + d[2], perma, reason, by: c.user.uid, byName: c.pilotName().slice(0, 40), createdAt: c.FieldValue.serverTimestamp() }), `${name} est en sourdine.`);
        if (!r) return; B.log("mute", { target: uid, targetName: name, detail: d[1] + (reason ? " : " + reason : "") }); c.MA.notif.send(uid, { type: "mute", from: "MOTORAUTO", text: "Tu as été mis en sourdine" + (reason ? " : " + reason : "."), link: "index.html" }); await B.load("mutes", true).catch(() => {}); B.closePop(); list();
      } });
  }

  // ------------------------------------------------------------------ équipe
  function team(host) {
    B.use(host, ["users", "admins"], () => {
      const c = C(), l = users().filter((u) => isAdm(u.id)), since = new Map((B.get("admins") || []).map((a) => [a.id, a.grantedAt]));
      host.innerHTML = `${c.isSuper ? `<button type="button" class="cta-btn fill-btn" data-team-add>${B.ico("plus")}<span>Ajouter un administrateur</span></button>` : `<p class="bo-info">Seul l'administrateur principal peut nommer ou retirer quelqu'un.</p>`}<div class="bo-list">${l.map((u) => `<button type="button" class="bo-row" data-p="${esc(u.id)}">${av(u)}<span><b>${esc(u.name)}</b><small>${since.has(u.id) ? "Administrateur" + (since.get(u.id) ? " depuis " + B.when(since.get(u.id)).replace(/^il y a /, "") : "") : "Administrateur principal"}</small></span>${B.ico("next")}</button>`).join("")}</div>`;
    });
  }
  function addAdmin() {
    const w = B.pop("Nommer un administrateur", `<p>Il pourra modifier le catalogue, gérer le jeu et modérer le site.</p><label class="fx-search">${window.MAFilters.ico("lens")}<input type="search" id="bo-aq" placeholder="Pseudo…" aria-label="Rechercher un pilote" autocomplete="off"></label><div class="bo-res"></div>`, { focus: "#bo-aq", input: (e) => draw(e.target.value), click: async (e) => { const b = e.target.closest("[data-u]"); if (!b) return; const u = users().find((x) => x.id === b.dataset.u); B.closePop(); await window.MAApp.toggleAdmin(u.id, u.name); B.drop("admins"); await B.load("admins", true).catch(() => {}); if (B.at() === "equipe") B.again(); } });
    const draw = (q) => { w.querySelector(".bo-res").innerHTML = users().filter((u) => !isAdm(u.id) && (!q.trim() || window.MA.matchText(u.name, q))).slice(0, 12).map((u) => `<button type="button" class="bo-row" data-u="${esc(u.id)}">${av(u)}<span><b>${esc(u.name)}</b></span></button>`).join("") || `<p class="bo-none">Aucun pilote trouvé.</p>`; }; draw("");
  }
  document.addEventListener("click", (e) => { const t = e.target; if (!t.closest || !t.closest("#bo-view")) return; const p = t.closest("[data-p]"); if (p) { pilot(p.dataset.p); return; } if (t.closest("[data-pmore]")) { st.n += 40; list(); return; } if (t.closest("[data-team-add]")) addAdmin(); });
  Object.assign(B, { pilot, giveCard, mute });
  B.act("Offrir un cadeau à un pilote", "cadeau pack bonus cristaux donner", "gift", () => { location.hash = "#/admin/pilotes"; C().toast("Choisis le pilote.", "ok"); });
  B.view("pilotes", { group: "Au quotidien", order: 2, icon: "pilots", title: "Pilotes", desc: "Cadeaux, cartes, sourdine, grades", lead: "Touche un pilote pour ouvrir sa fiche : cadeaux, cartes, accès PRO et modération au même endroit.", words: "membres joueurs utilisateurs sourdine muet ban cristaux packs cadeau", sub: () => { const l = B.get("users"); return l ? B.pl(l.length, "inscrit") : ""; }, render });
  B.view("equipe", { group: "Site", order: 3, icon: "shield", title: "Équipe", desc: "Administrateurs du site", words: "admin grade droits administrateurs", sub: () => { const l = users().filter((u) => isAdm(u.id)).length; return l ? B.pl(l, "administrateur") : ""; }, render: team });
})();
