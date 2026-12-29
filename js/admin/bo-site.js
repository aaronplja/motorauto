/**
 * MOTORAUTO — Administration › Publier et Site : annonce aux pilotes, réponses toutes prêtes, fiches PRO, saisons, mode travaux, erreurs du site, journal.
 *   adminBroadcast (serveur)            canned_replies/{auto} { title, text, createdAt } (pas de modification : on remplace)
 *   site_settings/seasons { halloween… } config/maintenance (js/maintenance.js)   client_errors   admin_log
 */
(function () {
  "use strict";
  const B = window.MABO, esc = B.esc, C = () => B.ctx(), db = () => C().db, KEY = "ma_bo_annonce";
  const LS = { get() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) { return null; } }, set(v) { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (_) { /* stockage indisponible */ } } };

  // ------------------------------------------------------------------ journal
  const LABEL = {
    "lap-delete": "Chrono supprimé", "user-delete": "Profil supprimé", "car-delete": "Fiche supprimée", "car-photo": "Photo ajoutée à une fiche", "brand-logo": "Logo de marque", "suggestion-approve": "Proposition acceptée", "suggestion-reject": "Proposition refusée",
    "report-delete": "Contenu signalé supprimé", "report-dismiss": "Signalement classé", "fix-done": "Erreur de fiche corrigée", "fix-reject": "Erreur de fiche rejetée", "quiz-approve": "Question publiée", "quiz-reject": "Question refusée", "admin-grant": "Grade accordé", "admin-revoke": "Grade retiré",
    "contact-delete": "Message supprimé", "contact-reply": "Réponse envoyée", mute: "Mise en sourdine", unmute: "Sourdine levée", "comment-delete": "Commentaire supprimé", "event-delete": "Sortie supprimée", "chat-delete": "Message du salon supprimé", "listing-delete": "Annonce retirée", "club-delete": "Club supprimé",
    "circuit-edit": "Circuit modifié", "circuit-photo": "Photo de circuit", "contest-approve": "Photo de concours remise", "contest-reject": "Photo de concours retirée", contest: "Concours", "special-card": "Carte spéciale", "special-grant": "Carte spéciale donnée", "special-delete": "Carte spéciale supprimée",
    "featured-car": "Voiture à l'affiche", rarity: "Échelon de carte", "game-tool": "Jeu", "game-settings": "Réglage du jeu", broadcast: "Annonce envoyée", maintenance: "Mode travaux", page: "Page du site", seasons: "Ambiance de saison", "error-done": "Erreur résolue"
  };
  const TYPES = [["all", "Tout"], ["mod", "Modération", /report|mute|user|comment|event|chat|listing|club|lap|contact|suggestion|fix|quiz/], ["car", "Voitures", /^car|brand|featured/], ["game", "Jeu", /game|special|rarity|contest|circuit/], ["site", "Site", /broadcast|^page$|maintenance|seasons|admin|error/]], jr = { type: "all", by: "all", n: 40 };
  B.source("log", () => B.docs(db().collection("admin_log").orderBy("createdAt", "desc").limit(100)));
  const logRow = (x) => `<li><time>${B.when(x.createdAt)}</time><div><b>${esc(LABEL[x.action] || x.action)}</b>${x.targetName ? ` <span>${esc(x.targetName)}</span>` : ""}<small>${esc([x.byName || "Admin", x.detail].filter(Boolean).join(" · "))}</small></div></li>`;
  function journal(host) {
    B.use(host, ["log"], () => {
      const all = B.get("log"), who = Array.from(new Map(all.map((x) => [x.by, x.byName || "Admin"]))), re = (TYPES.find((t) => t[0] === jr.type) || [])[2], l = all.filter((x) => (!re || re.test(x.action)) && (jr.by === "all" || x.by === jr.by)), chip = (k, v, t, on) => `<button type="button" class="fx-chip${on ? " on" : ""}" data-j="${k}" data-v="${esc(v)}" aria-pressed="${on}">${esc(t)}</button>`;
      host.innerHTML = all.length ? `<div class="bo-chips">${TYPES.map((t) => chip("type", t[0], t[1], jr.type === t[0])).join("")}</div>${who.length > 1 ? `<div class="bo-chips">${[["all", "Toute l'équipe"]].concat(who).map(([k, t]) => chip("by", k, t, jr.by === k)).join("")}</div>` : ""}<ul class="bo-log">${l.slice(0, jr.n).map(logRow).join("") || `<li class="none">Aucune action de ce type.</li>`}</ul>${l.length > jr.n ? `<button type="button" class="cta-btn btn-ghost bo-more" data-jmore>Afficher plus</button>` : ""}` : B.empty("Aucune action enregistrée");
    });
  }

  // ------------------------------------------------------------------ annonce à tous les pilotes
  const DEST = [["#/", "Accueil"], ["#/nouveautes", "Nouveautés"], ["#/jouer", "Jeux"], ["#/catalogue", "Catalogue"], ["#/communaute", "Communauté"], ["#/chat", "Chat"]]; let an = null;
  function annonce(host) {
    an = an || LS.get() || { text: "", link: "#/", name: "" }; B.load("users").then(() => count()).catch(() => {}); B.load("log").then(() => past()).catch(() => {});
    host.innerHTML = `<form id="bo-an" class="bo-form"><label class="bo-f"><span>Message</span><textarea name="t" rows="3" maxlength="120" required placeholder="Un nouveau pack est arrivé !">${esc(an.text)}</textarea><small class="bo-cnt"></small></label>
      <fieldset class="bo-dest"><legend>Ouvre quelle page ?</legend><div class="bo-chips wrap"></div></fieldset><label class="bo-f" data-free hidden><span>Adresse</span><input name="l" value="${esc(an.link)}" maxlength="200" placeholder="#/voiture/… ou https://…"></label>
      <div class="bo-notif"><img src="assets/icon-petrole-192.png" alt="" width="40" height="40"><div><b>MOTORAUTO</b><p></p></div></div><button type="submit" class="cta-btn fill-btn"></button></form><div class="bo-past"></div>`;
    draw();
  }
  const isFree = () => an.free || !(an.name || DEST.some((d) => d[0] === an.link));
  function draw() {
    const f = document.getElementById("bo-an"); if (!f) return; const free = isFree(), chip = (v, t, on) => `<button type="button" class="fx-chip${on ? " on" : ""}" data-dest="${v}" aria-pressed="${on}">${esc(t)}</button>`;
    f.querySelector(".bo-dest div").innerHTML = DEST.map(([k, t]) => chip(k, t, !free && !an.name && an.link === k)).join("") + chip("car", an.name || "Une voiture…", !!an.name && !free) + chip("free", "Autre adresse", free); f.querySelector("[data-free]").hidden = !free; live();
  }
  function live() { const f = document.getElementById("bo-an"); if (!f) return; f.querySelector(".bo-notif p").textContent = an.text.trim() || "Ton message s'affichera comme ceci."; f.querySelector(".bo-cnt").textContent = `${an.text.length} / 120`; LS.set(an.text ? an : null); count(); }
  const count = () => { const b = document.querySelector("#bo-an [type=submit]"), n = (B.get("users") || []).length; if (b && !b.classList.contains("is-busy")) { b.textContent = n ? `Envoyer à ${B.pl(n, "pilote")}` : "Envoyer à tous les pilotes"; b.disabled = an.text.trim().length < 3; } };
  const past = () => { const h = document.querySelector("#bo-view .bo-past"), l = (B.get("log") || []).filter((x) => x.action === "broadcast"); if (h && l.length) h.innerHTML = `<h2 class="bo-h">Dernières annonces</h2><ul class="bo-log">${l.slice(0, 6).map((x) => `<li><time>${B.when(x.createdAt)}</time><div><b>${esc(x.detail || "Annonce")}</b><small>${esc(x.byName || "Admin")}</small></div></li>`).join("")}</ul>`; };

  // ------------------------------------------------------------------ réponses toutes prêtes
  const EX = [["Merci pour ta suggestion", "Merci pour ta suggestion ! Je l'ajoute à ma liste et je reviens vers toi dès que la fiche est en ligne."], ["Bug : peux-tu préciser ?", "Merci d'avoir signalé ce bug. Peux-tu me dire sur quel appareil et navigateur, et ce que tu faisais juste avant ? Une capture d'écran m'aiderait beaucoup."], ["Fiche ajoutée", "Bonne nouvelle : la fiche que tu demandais est maintenant dans le catalogue. Dis-moi si tu repères une erreur !"], ["Correction prise en compte", "Merci, ta correction a été vérifiée et appliquée sur la fiche."]];
  B.source("canned", () => B.docs(db().collection("canned_replies").limit(50)).then((l) => l.sort((a, b) => B.ms(a.createdAt) - B.ms(b.createdAt))));
  const addReply = (title, text) => db().collection("canned_replies").add({ title: title.slice(0, 60), text: text.slice(0, 600), createdAt: C().FieldValue.serverTimestamp() });
  function replies(host) {
    B.use(host, ["canned"], () => { const l = B.get("canned"); host.innerHTML = l.length ? `<button type="button" class="cta-btn fill-btn" data-rp="new">${B.ico("plus")}<span>Ajouter une réponse</span></button><div class="bo-list">${l.map((r) => `<button type="button" class="bo-row" data-rp="${esc(r.id)}"><i class="bo-ic">${B.ico("reply")}</i><span><b>${esc(r.title)}</b><small>${esc(r.text)}</small></span>${B.ico("next")}</button>`).join("")}</div>` : B.empty("Aucune réponse prête", "Écris-en une, ou pars de quatre exemples.", `<button type="button" class="cta-btn fill-btn" data-rp="new">Écrire une réponse</button><button type="button" class="cta-btn btn-ghost" data-rp="seed">Ajouter les exemples</button>`); });
  }
  function replyForm(r) {
    B.pop(r ? "Modifier la réponse" : "Nouvelle réponse", `<form id="bo-rp"><label class="bo-f"><span>Titre</span><input name="t" maxlength="60" required value="${esc(r ? r.title : "")}"></label><label class="bo-f"><span>Message</span><textarea name="x" rows="6" maxlength="600" required>${esc(r ? r.text : "")}</textarea></label></form>`, { focus: "[name=t]", foot: `${r ? `<button type="button" class="cta-btn bo-danger" data-del>Supprimer</button>` : `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button>`}<button type="submit" form="bo-rp" class="cta-btn fill-btn">Enregistrer</button>`,
      click: async (e) => { const b = e.target.closest("[data-del]"); if (!b || !await B.ask("Supprimer cette réponse ?", "Supprimer")) return; if (await B.run(b, () => db().collection("canned_replies").doc(r.id).delete(), "Réponse supprimée.")) end(); },
      submit: async (e, w) => { const t = e.target.elements.t.value.trim(), x = e.target.elements.x.value.trim(); if (!t || !x) return; if (await B.run(w.querySelector("[type=submit]"), async () => { await addReply(t, x); if (r) await db().collection("canned_replies").doc(r.id).delete(); }, "Réponse enregistrée.")) end(); } });
    const end = async () => { B.closePop(); await B.load("canned", true).catch(() => {}); B.again(); };
  }

  // ------------------------------------------------------------------ saisons
  B.source("seasons", async () => { const s = await db().collection("site_settings").doc("seasons").get(); return s.exists ? s.data() : {}; });
  function seasons(host) {
    B.use(host, ["seasons"], () => {
      const T = window.MATheme, f = B.get("seasons"), now = T.seasonNow(), d = (a) => new Date(2026, a[0] - 1, a[1]).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
      host.innerHTML = `<div class="bo-list">${Object.keys(T.SEASONS).map((k) => { const s = T.SEASONS[k]; return `<div class="bo-row static"><i class="bo-dot big" style="--c:${s.color};--c2:${s.color2}"></i><span><b>${s.label}${now === k ? ` <em class="bo-tag a">En ce moment</em>` : ""}</b><small>Du ${d(s.from)} au ${d(s.to)}</small></span>${B.sw(f[k] !== false, `data-sais="${k}"`, "Ambiance " + s.label)}</div>`; }).join("")}</div>`;
    });
  }

  // ------------------------------------------------------------------ pages (js/pages-off.js)
  function pages(host) {
    const P = window.MA.pages, n = P.list.filter((x) => P.off(x[0])).length;
    host.innerHTML = `<p class="bo-info">${n ? B.pl(n, "page désactivée", "pages désactivées") + "." : "Toutes les pages sont ouvertes."}</p><div class="bo-list">${P.list.map((x) => `<div class="bo-row static"><span><b>${esc(x[1])}${P.off(x[0]) ? ` <em class="bo-tag m">Désactivée</em>` : ""}</b><small>${esc(x[2])}</small></span>${B.sw(!P.off(x[0]), `data-pgo="${x[0]}"`, "Page " + x[1])}</div>`).join("")}</div>`;
  }
  // ------------------------------------------------------------------ mode travaux
  function works(host) {
    const M = window.MAMaint, s = M.state();
    host.innerHTML = `<div class="bo-card row ${s.on ? "alert" : ""}"><div><b>${s.on ? "Le site est fermé aux visiteurs" : "Le site est ouvert"}</b><small>${s.on ? "Seuls les administrateurs le voient." : "Tout le monde y a accès."}</small></div>${B.sw(s.on, "data-maint", "Fermer le site aux visiteurs")}</div>
      <form id="bo-mt" class="bo-form"><label class="bo-f"><span>Message affiché</span><textarea name="m" rows="3" maxlength="400" placeholder="${esc(M.DEFAULT)}">${esc(s.message)}</textarea></label><label class="bo-f"><span>Image (facultatif)</span><input type="url" name="i" inputmode="url" maxlength="500" value="${esc(s.image)}" placeholder="https://…"></label><button type="submit" class="cta-btn fill-btn">Enregistrer le message</button></form>`;
  }

  // ------------------------------------------------------------------ erreurs du site
  B.source("errors", () => B.docs(db().collection("client_errors").orderBy("last", "desc").limit(150)));
  const isOpen = (e) => !e.done || (e.n || 0) > (e.doneN || 0), KIND = { promesse: "Action", "mycar-save": "Enregistrement" }; let doneTab = false;
  const openErr = () => (B.get("errors") || []).filter(isOpen);
  function errors(host) {
    B.use(host, ["errors"], () => {
      const l = B.get("errors"), o = l.filter(isOpen), s = doneTab ? l.filter((x) => !isOpen(x)) : o;
      host.innerHTML = `<div class="x-seg" role="tablist"><button type="button" role="tab" class="${doneTab ? "" : "on"}" aria-selected="${!doneTab}" data-et="0">À corriger ${o.length ? `<i>${o.length}</i>` : ""}</button><button type="button" role="tab" class="${doneTab ? "on" : ""}" aria-selected="${doneTab}" data-et="1">Résolues ${l.length - o.length ? `<i>${l.length - o.length}</i>` : ""}</button></div>
        ${!doneTab && o.length ? `<div class="bo-tools"><button type="button" class="cta-btn btn-ghost" data-ea="copy">Copier la liste</button><button type="button" class="cta-btn btn-ghost" data-ea="all">Tout marquer résolu</button></div>` : doneTab && s.length ? `<div class="bo-tools"><button type="button" class="cta-btn btn-ghost" data-ea="clear">Effacer les erreurs résolues</button></div>` : ""}
        <div class="bo-todos">${s.map((e) => `<article class="bo-todo" data-err="${esc(e.id)}"><header><em class="bo-n flat">${B.nf(e.n || 1)}</em><div><b>${esc(e.msg || "")}</b><small>${esc([KIND[e.kind] || "Page", e.src, e.page, e.ua].filter(Boolean).join(" · "))}</small></div><time>${B.when(e.last)}</time></header><footer>${isOpen(e) ? `<button type="button" class="cta-btn fill-btn" data-ea="done">${B.ico("check")}<span>Résolue</span></button>` : ""}<button type="button" class="cta-btn btn-ghost" data-ea="del">Supprimer</button></footer></article>`).join("") || B.empty(doneTab ? "Aucune erreur résolue" : "Aucune erreur", doneTab ? "" : "Tout fonctionne chez les pilotes.")}</div>`;
    });
  }
  async function errAct(a, id, btn, host) {
    const ref = (x) => db().collection("client_errors").doc(x), l = B.get("errors"), e = l.find((x) => x.id === id), save = (n) => { B.put("errors", n); errors(host); B.refresh(); };
    if (a === "copy") { const t = openErr().map((x) => `${x.n || 1}× ${x.msg}\n   ${[x.src, x.page, x.ua].filter(Boolean).join(" · ")}`).join("\n"); try { await navigator.clipboard.writeText(t); C().toast("Liste copiée.", "ok"); } catch (_) { C().toast("La copie est bloquée par le navigateur.", "err"); } return; }
    if (a === "done") { if (await B.run(btn, () => ref(id).update({ done: true, doneN: Number(e.n) || 0 }), "Erreur résolue. Elle reviendra si elle se reproduit.")) { e.done = true; e.doneN = Number(e.n) || 0; save(l); } return; }
    if (a === "del") { if (await B.run(btn, () => ref(id).delete(), "Erreur supprimée.")) save(l.filter((x) => x.id !== id)); return; }
    if (a === "all") { const o = openErr(); if (!await B.ask(`Marquer ${B.pl(o.length, "erreur")} comme résolue${o.length > 1 ? "s" : ""} ?`, "Tout résoudre", true)) return; if (await B.run(btn, () => Promise.all(o.map((x) => ref(x.id).update({ done: true, doneN: Number(x.n) || 0 }))), "Tout est marqué résolu.")) { o.forEach((x) => { x.done = true; x.doneN = Number(x.n) || 0; }); B.log("error-done", { detail: B.pl(o.length, "erreur") }); save(l); } return; }
    if (a === "clear") { const d = l.filter((x) => !isOpen(x)); if (await B.ask("Effacer toutes les erreurs résolues ?", "Effacer") && await B.run(btn, () => Promise.all(d.map((x) => ref(x.id).delete())), "Liste effacée.")) save(l.filter(isOpen)); }
  }

  document.addEventListener("click", async (e) => {
    const t = e.target; if (!t.closest || !t.closest("#bo-view")) return; let b; const host = document.querySelector("#bo-view .bo-body");
    if ((b = t.closest("[data-j]"))) { jr[b.dataset.j] = b.dataset.v; jr.n = 40; B.again(); return; } if (t.closest("[data-jmore]")) { jr.n = 100; B.again(); return; }
    if ((b = t.closest("[data-dest]"))) { const v = b.dataset.dest; if (v === "car") { B.pickCar("Quelle voiture ?", (c) => { an.free = false; an.link = "#/voiture/" + encodeURIComponent(c.id); an.name = B.carName(c); draw(); }); return; } an.free = v === "free"; an.name = ""; if (v !== "free") an.link = v; draw(); if (v === "free") { const i = document.querySelector("#bo-an [name=l]"); i.value = an.link; i.focus(); } return; }
    if ((b = t.closest("[data-rp]"))) { const v = b.dataset.rp; if (v === "seed") { if (await B.run(b, async () => { for (const x of EX) await addReply(x[0], x[1]); }, "Exemples ajoutés.")) { await B.load("canned", true).catch(() => {}); B.again(); } } else replyForm(v === "new" ? null : B.get("canned").find((x) => x.id === v)); return; }
    if ((b = t.closest("[data-sais]"))) { const k = b.dataset.sais, f = B.get("seasons"), on = f[k] === false; if (await B.run(b, () => db().collection("site_settings").doc("seasons").set({ [k]: on }, { merge: true }), on ? "Ambiance activée." : "Ambiance désactivée.")) { f[k] = on; B.log("seasons", { detail: window.MATheme.SEASONS[k].label + (on ? " activée" : " désactivée") }); B.again(); } return; }
    if ((b = t.closest("[data-pgo]"))) { const P = window.MA.pages, k = b.dataset.pgo, x = P.list.find((y) => y[0] === k), on = P.off(k), l = P.list.map((y) => y[0]).filter((id) => (id === k ? !on : P.off(id))); if (await B.run(b, () => P.set(l), on ? "Page activée." : "Page désactivée.")) { B.log("page", { targetName: x[1], detail: on ? "activée" : "désactivée" }); B.again(); } return; }
    if ((b = t.closest("[data-maint]"))) { const on = !window.MAMaint.state().on; if (on && !await B.ask("Fermer le site à tous les visiteurs ?\nToi, tu continues de le voir.", "Fermer le site")) return; if (await B.run(b, () => window.MAMaint.save({ on }), on ? "Site fermé aux visiteurs." : "Site rouvert.")) { B.log("maintenance", { detail: on ? "site fermé" : "site rouvert" }); B.again(); } return; }
    if ((b = t.closest("[data-et]"))) { doneTab = b.dataset.et === "1"; B.again(); return; } if ((b = t.closest("[data-ea]"))) { const r = b.closest("[data-err]"); errAct(b.dataset.ea, r && r.dataset.err, b, host); }
  });
  document.addEventListener("input", (e) => { if (!e.target.closest || !e.target.closest("#bo-an")) return; if (e.target.name === "t") an.text = e.target.value; else an.link = e.target.value.trim(); live(); });
  document.addEventListener("submit", async (e) => {
    if (e.target.id === "bo-mt") { e.preventDefault(); const i = e.target.elements.i.value.trim(); if (i && !/^https?:\/\//i.test(i)) { C().toast("Le lien de l'image doit commencer par https://", "err"); return; } await B.run(e.target.querySelector("[type=submit]"), () => window.MAMaint.save({ message: e.target.elements.m.value.trim(), image: i }), "Message enregistré."); return; }
    if (e.target.id !== "bo-an") return; e.preventDefault(); const text = an.text.trim(), link = an.link || "#/"; if (!/^(#\/|https:\/\/)/.test(link)) { C().toast("L'adresse doit commencer par #/ ou https://", "err"); return; }
    if (!await B.ask(`Envoyer cette notification à tous les pilotes ?\n« ${text} »`, "Envoyer", true)) return; const r = await B.run(e.target.querySelector("[type=submit]"), () => window.MAGameAPI.call("adminBroadcast", { text, link }), (x) => `Annonce envoyée à ${B.pl(x.sent, "pilote")}.`);
    if (r) { B.log("broadcast", { detail: text }); an = null; LS.set(null); setTimeout(() => { B.load("log", true).catch(() => {}).then(() => { if (B.at() === "annonce") B.again(); }); }, 600); }
  });
  Object.assign(B, { logRow, openErr });
  B.act("Envoyer une annonce", "notification message pilotes push", "horn", () => { location.hash = "#/admin/annonce"; }); B.act("Fermer ou rouvrir le site", "maintenance travaux", "cone", () => { location.hash = "#/admin/travaux"; });
  B.view("annonce", { group: "Publier", order: 1, icon: "horn", title: "Annonce", desc: "Notification à tous les pilotes", lead: "Un message court, envoyé en notification à tous les pilotes.", words: "notification message push broadcast", render: annonce });
  B.view("reponses", { group: "Publier", order: 2, icon: "reply", title: "Réponses prêtes", desc: "Messages réutilisables", lead: "Elles apparaissent quand tu réponds à un message, ici et dans la messagerie.", words: "canned reponse rapide messagerie", render: replies });
  B.view("pro", { group: "Au quotidien", order: 0, icon: "pro", title: "MOTORAUTO PRO", desc: "Fiches, accès offerts, catégories", words: "pro fiches abonnes acces categories prix", badge: () => Number(document.body.dataset.proTodo) || 0 });
  B.view("saisons", { group: "Site", order: 1, icon: "star", title: "Saisons", desc: "Ambiances de Noël, d'été…", lead: "Une saison s'active seule à ses dates. Coupe celles que tu ne veux pas.", words: "noel halloween ete hiver ambiance neige", render: seasons });
  B.act("Activer ou désactiver une page", "pages bouton fermer masquer circuits", "layers", () => { location.hash = "#/admin/pages"; });
  B.view("pages", { group: "Site", order: 0, icon: "layers", title: "Pages", desc: "Activer ou désactiver une page", lead: "Une page désactivée ne s'ouvre plus, pour personne, et ses boutons disparaissent du site.", words: "desactiver masquer fermer bouton circuits page", sub: () => { const P = window.MA.pages, n = P.list.filter((x) => P.off(x[0])).length; return n ? B.pl(n, "page désactivée", "pages désactivées") : ""; }, render: pages });
  B.view("travaux", { group: "Site", order: 2, icon: "cone", title: "Mode travaux", desc: "Fermer le site aux visiteurs", words: "maintenance fermer site", sub: () => (window.MAMaint && window.MAMaint.state().on ? "Activé : site fermé aux visiteurs" : ""), badge: () => (window.MAMaint && window.MAMaint.state().on ? 1 : 0), render: works });
  B.view("erreurs", { group: "Site", order: 4, icon: "bug", title: "Erreurs du site", desc: "Ce qui plante chez les pilotes", words: "bug plantage erreur javascript", sub: () => { const n = openErr().length; return n ? B.pl(n, "erreur") + " à corriger" : ""; }, badge: () => openErr().length, render: errors });
  B.view("journal", { group: "Site", order: 5, icon: "log", title: "Journal", desc: "Qui a fait quoi", lead: "Les 100 dernières actions de l'équipe.", words: "historique actions log", render: journal });
})();
