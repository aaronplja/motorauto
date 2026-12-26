/**
 * MOTORAUTO — Administration › À traiter : tout ce qui attend une décision, dans une seule liste, réglé sur place.
 *   reports, listing_reports, contest_reports (signalements) · suggestions (photos et corrections proposées) · car_reports (erreurs de fiche)
 *   contact_messages (demandes, bugs, idées) · quiz_proposals (questions) · pro_proposals (fiches PRO, réglées dans l'écran PRO)
 */
(function () {
  "use strict";
  const B = window.MABO, esc = B.esc, G = window.MAGameCore, C = () => B.ctx(), db = () => C().db;
  const KINDS = { report: ["Signalements", "horn"], sugg: ["Propositions", "photo"], fix: ["Erreurs de fiche", "pen"], ask: ["Voitures demandées", "car"], msg: ["Messages", "chat"], quiz: ["Questions de quiz", "q"], pro: ["Fiches PRO", "pro"] };
  const WHY = { insulte: "Insultes ou harcèlement", spam: "Spam ou publicité", illegal: "Contenu choquant ou illégal", perso: "Informations personnelles", autre: "Autre", scam: "Arnaque ou faux", other: "Autre" };
  const MSG = { vehicle: "Voiture demandée", bug: "Bug", data: "Erreur de fiche", idea: "Idée", other: "Message" };
  const LANGS = { en: "Anglais", es: "Espagnol", de: "Allemand", it: "Italien" };
  const st = { kind: "all", n: 20 };
  const where = (p) => (p.startsWith("stories/") ? "Story" : p.startsWith("posts/") ? "Post" : p.startsWith("post_comments/") ? "Commentaire" : p.startsWith("feed/") ? "Fil" : p.startsWith("comments/") ? "Commentaire de fiche" : p.startsWith("global_chat") ? "Salon général" : p.startsWith("custom_channels") ? "Canal " + (p.split("/")[1] || "") : p.startsWith("clubs/") ? "Canal de club" : "Message privé");

  B.source("todo", async () => {
    const q = (c, f, v, n) => B.docs(db().collection(c).where(f, "==", v).limit(n || 100)).catch((e) => { if (/permission/i.test(String(e.code))) return []; throw e; });
    const [rp, sg, lr, cr, fx, qz, pp, ct] = await Promise.all([q("reports", "status", "open"), q("suggestions", "status", "pending"), q("listing_reports", "status", "open"), q("contest_reports", "status", "open"), q("car_reports", "status", "open"), q("quiz_proposals", "status", "pending"), q("pro_proposals", "status", "pending", 50), B.docs(db().collection("contact_messages").orderBy("createdAt", "desc").limit(100)).catch(() => [])]);
    const out = [], add = (k, x, o) => out.push(Object.assign({ k, id: k + ":" + (o.src || "") + x.id, x, at: B.ms(x.createdAt || x.updatedAt) }, o));
    rp.forEach((x) => add("report", x, { tag: WHY[x.reason] || x.reason, title: x.msgPilot || "Pilote", uid: x.msgUid || "", sub: `${where(String(x.msgPath || ""))} · signalé par ${x.reporter || "un pilote"}`, text: x.msgText, note: x.details }));
    lr.forEach((x) => add("report", x, { src: "l", tag: WHY[x.reason] || x.reason, title: x.title || "Annonce", sub: `Annonce · signalée par ${x.reporter || "un pilote"}`, uid: "" }));
    cr.forEach((x) => add("report", x, { src: "c", tag: WHY[x.reason] || x.reason, title: x.title || "Photo du concours", sub: `Concours photo · signalée par ${x.reporter || "un pilote"}`, uid: "", img: x.photo }));
    sg.forEach((x) => add("sugg", x, { tag: x.kind === "photo" ? "Photo" : "Correction", title: x.carName || "Voiture", uid: x.uid, sub: `Par ${x.pilot || "un pilote"}${x.field ? " · " + x.field : ""}`, text: x.text, img: x.kind === "photo" ? x.photoUrl : "", src2: x.source }));
    fx.forEach((x) => add("fix", x, { tag: x.field || "Fiche", title: x.carName || x.carId, uid: x.uid, sub: `Par ${x.pilot || "un pilote"}`, text: x.text }));
    ct.filter((x) => !x.done).forEach((x) => { const v = x.type === "vehicle"; add(v ? "ask" : "msg", x, { soft: !v, tag: MSG[x.type] || "Message", title: v ? [x.brand, x.model].filter(Boolean).join(" ") || "Voiture demandée" : x.pilot || "Visiteur", uid: x.uid || "", sub: v ? [`Par ${x.pilot || "un visiteur"}`, x.years, x.engine].filter(Boolean).join(" · ") : x.email || "", text: x.message }); });
    qz.forEach((x) => add("quiz", x, { tag: (G.QCATS && G.QCATS[x.cat]) || x.cat || "Quiz", title: x.q, uid: x.uid, sub: `Par ${x.username || "un pilote"}`, text: "Bonne réponse : " + ((x.o || [])[0] || "") }));
    pp.forEach((x) => add("pro", x, { tag: "Fiche PRO", title: x.title || "Fiche", uid: x.uid, sub: `Par ${x.authorName || x.author || "un abonné"}`, text: x.description }));
    return out.sort((a, b) => b.at - a.at);
  });
  const list = () => B.get("todo") || [];
  const btn = (a, l, cls, ic) => `<button type="button" class="cta-btn ${cls || "btn-ghost"}" data-t="${a}">${ic ? B.ico(ic) : ""}<span>${l}</span></button>`;
  function acts(i) {
    const x = i.x, out = [];
    if (i.k === "report") { const src = i.src; out.push(btn("del", src === "l" ? "Retirer l'annonce" : src === "c" ? "Retirer la photo" : "Supprimer", "bo-danger", "trash"), btn("keep", "Laisser")); if (!src && String(x.msgPath).startsWith("posts/")) out.push(`<a class="cta-btn btn-ghost" href="#/post/${encodeURIComponent(x.msgId)}">Voir</a>`); if (!src && String(x.msgPath).startsWith("stories/")) out.push(`<button type="button" class="cta-btn btn-ghost" data-ps-open="${esc(x.msgId)}">Voir</button>`); }
    else if (i.k === "sugg") { out.push(btn("yes", "Accepter", "fill-btn", "check")); if (x.kind !== "photo") out.push(btn("edit", "Ouvrir la fiche", "", "pen")); out.push(btn("no", "Refuser")); }
    else if (i.k === "fix") out.push(btn("edit", "Corriger la fiche", "fill-btn", "pen"), btn("done", "Corrigé", "", "check"), btn("no", "Rejeter"));
    else if (i.k === "ask") out.push(btn("add", "Créer la fiche", "fill-btn", "plus"), btn("reply", "Répondre", "", "reply"), btn("done", "Terminé", "", "check"));
    else if (i.k === "msg") out.push(btn("reply", "Répondre", "fill-btn", "reply"), btn("done", "Terminé", "", "check"), btn("del", "Supprimer"));
    else if (i.k === "quiz") out.push(btn("open", "Relire et publier", "fill-btn", "check"), btn("no", "Refuser"));
    else if (i.k === "pro") out.push(btn("pro", "Relire la fiche", "fill-btn", "pro"));
    return out.join("");
  }
  const card = (i, short) => `<article class="bo-todo k-${i.k}" data-i="${esc(i.id)}"><header><i class="bo-ic">${B.ico(KINDS[i.k][1])}</i><div><b>${esc(i.title)}</b><small>${esc(i.sub || "")}</small></div><time>${B.when(i.at)}</time></header>
    ${i.img && C().safeUrl(i.img) ? `<img class="bo-shot" src="${esc(C().safeUrl(i.img))}" alt="Photo proposée" loading="lazy" data-fallback="car">` : ""}<p><em class="bo-tag">${esc(i.tag || "")}</em>${esc(String(i.text || "").slice(0, short ? 140 : 2000))}</p>${i.note && !short ? `<p class="bo-note">${esc(i.note)}</p>` : ""}${i.src2 && !short ? `<p class="bo-note">Source : ${C().safeUrl(i.src2) ? `<a href="${esc(C().safeUrl(i.src2))}" target="_blank" rel="noopener noreferrer">${esc(i.src2)}</a>` : esc(i.src2)}</p>` : ""}
    <footer>${acts(i)}${i.uid && !short ? `<button type="button" class="bo-who" data-t="who" aria-label="Fiche du pilote">${B.ico("pilots")}<span>Pilote</span></button>` : ""}</footer></article>`;

  function render(host) { B.use(host, ["todo"], () => paint(host)); }
  function paint(host) {
    const l = list(), n = (k) => l.filter((i) => i.k === k).length, ks = Object.keys(KINDS).filter((k) => n(k)); if (st.kind !== "all" && !n(st.kind)) st.kind = "all";
    const shown = l.filter((i) => st.kind === "all" || i.k === st.kind);
    host.innerHTML = l.length ? `<div class="bo-chips" role="group" aria-label="Type">${[["all", "Tout", l.length]].concat(ks.map((k) => [k, KINDS[k][0], n(k)])).map(([k, t, c]) => `<button type="button" class="fx-chip${st.kind === k ? " on" : ""}" data-kind="${k}" aria-pressed="${st.kind === k}">${t} <i>${c}</i></button>`).join("")}</div><div class="bo-todos">${shown.slice(0, st.n).map((i) => card(i)).join("")}</div>${shown.length > st.n ? `<button type="button" class="cta-btn btn-ghost bo-more" data-more>Afficher les ${shown.length - st.n} suivants</button>` : ""}`
      : B.empty("Tout est traité", "Aucun signalement, aucune proposition, aucun message en attente.");
    B.setTodo(l.filter((i) => !i.soft).length, n("pro"));
  }
  /** l'élément quitte la liste tout de suite ; il revient si le serveur refuse */
  async function settle(i, el, fn, msg) {
    const before = list(); if (el) { el.classList.add("out"); await new Promise((r) => setTimeout(r, 180)); } B.put("todo", before.filter((x) => x.id !== i.id));
    const h = document.querySelector("#bo-view .bo-body"), redraw = () => { if (h && h.isConnected && B.at() === "traiter") paint(h); else if (h && h.isConnected && B.at() === "tableau") B.again(); };
    redraw(); const r = await B.run(null, fn, msg); if (!r) { B.put("todo", before); redraw(); }
    return r;
  }
  const upd = (c, id, d) => db().collection(c).doc(id).update(d), stamp = () => C().FieldValue.serverTimestamp(), tell = (uid, text) => { if (uid) C().MA.notif.send(uid, { type: "suggestion", from: "MOTORAUTO", link: "index.html", text }); };
  async function removeReported(x) {
    const p = String(x.msgPath || ""); if (!p) return;
    try { if (p.startsWith("post_comments/") && window.MAPosts) await window.MAPosts.delComment(p.split("/")[1]); else if (p.startsWith("stories/") && window.MAPilotStories) await window.MAPilotStories.removeById(p.split("/")[1]); else await db().doc(p).delete(); }
    catch (e) { if (e.code === "permission-denied") throw e; /* déjà supprimé */ }
  }
  /** motif d'un refus : une phrase toute prête ou la sienne */
  function refuse(i, el) {
    const R = ["La photo est trop floue.", "La photo n'est pas libre de droits.", "L'information n'a pas pu être vérifiée.", "C'est déjà sur la fiche."];
    B.pop("Refuser la proposition", `<p>Le pilote reçoit une notification. Tu peux ajouter un motif.</p><div class="bo-chips wrap">${R.map((r) => `<button type="button" class="fx-chip" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div><form id="bo-no"><label class="bo-f"><span>Motif (facultatif)</span><input name="n" maxlength="80" autocomplete="off"></label></form>`, { foot: `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-no" class="cta-btn bo-danger">Refuser</button>`,
      click: (e, w) => { const r = e.target.closest("[data-r]"); if (r) { const f = w.querySelector("[name=n]"); f.value = r.dataset.r; f.focus(); } },
      submit: (e) => { const n = e.target.elements.n.value.trim(); B.closePop(); settle(i, el, async () => { await upd("suggestions", i.x.id, { status: "rejected" }); B.log("suggestion-reject", { target: i.x.id, targetName: i.title, detail: n }); tell(i.uid, `Ta proposition pour « ${i.title} » n'a pas été retenue${n ? " : " + n : "."}`); }, "Proposition refusée."); } });
  }
  /** réponse en message privé (réponses toutes prêtes comprises), ou par e-mail si la personne n'a pas de compte */
  async function reply(i, el) {
    const x = i.x; let ready = []; try { ready = await B.load("canned"); } catch (_) { ready = []; }
    const car = i.k === "ask" ? i.title : "", mail = `mailto:${encodeURIComponent(x.email || "")}?subject=${encodeURIComponent("Re: [MOTORAUTO] " + (i.tag || "Demande"))}`;
    B.pop("Répondre à " + (x.pilot || "ce visiteur"), `<blockquote class="bo-q">${esc(String(x.message || "").slice(0, 600))}</blockquote>${ready.length ? `<div class="bo-chips wrap">${ready.map((r, k) => `<button type="button" class="fx-chip" data-c="${k}">${esc(r.title)}</button>`).join("")}</div>` : ""}
      <form id="bo-re"><label class="bo-f"><span>${i.uid ? "Message privé" : "Réponse"}</span><textarea name="t" rows="6" maxlength="900" required>${car ? esc(`Bonjour ! Merci pour ta demande concernant la ${car}. `) : ""}</textarea></label><label class="bo-ck"><input type="checkbox" name="d" checked><span>Marquer la demande comme terminée</span></label></form>`, { focus: "[name=t]", foot: i.uid ? `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-re" class="cta-btn fill-btn">Envoyer</button>` : `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-re" class="cta-btn fill-btn">Ouvrir ma messagerie</button>`,
      click: (e, w) => { const c = e.target.closest("[data-c]"); if (c) { const t = w.querySelector("textarea"); t.value = ready[Number(c.dataset.c)].text; t.focus(); } },
      submit: async (e, w) => {
        const f = e.target.elements, t = f.t.value.trim(), done = f.d.checked; if (!t) return;
        if (!i.uid) { location.href = mail + "&body=" + encodeURIComponent(t); B.closePop(); if (done) settle(i, el, () => upd("contact_messages", x.id, { done: true })); return; }
        const r = await B.run(w.querySelector("[type=submit]"), () => sendDm(i.uid, t), "Message envoyé."); if (!r) return; B.closePop(); B.log("contact-reply", { target: i.uid, targetName: x.pilot }); if (done) settle(i, el, () => upd("contact_messages", x.id, { done: true }));
      } });
  }
  async function sendDm(uid, text) {
    const c = C(), me = c.user.uid, ids = [me, uid].sort(), ref = db().collection("private_chats").doc(ids.join("_")), name = String(c.pilotName()).slice(0, 40);
    await ref.collection("messages").add({ uid: me, pilot: name, avatar: (c.profile && c.profile.avatar) || "", text: text.slice(0, 1000), mediaUrl: "", replyTo: null, reactions: {}, timestamp: stamp() });
    ref.set({ uids: ids, lastUid: me, lastName: name, lastText: text.replace(/\s+/g, " ").slice(0, 120), lastAt: stamp() }, { merge: true }).catch(() => {});
    c.MA.notif.send(uid, { type: "dm", from: name, text: text.slice(0, 100), link: "chat.html#dm/" + encodeURIComponent(me) }, "dm_" + me);
  }
  /** question de quiz : tout se relit et se corrige avant publication ; les traductions sont facultatives */
  function quiz(i, el) {
    const d = i.x, f = (n, l, v, m) => `<label class="bo-f"><span>${l}</span><input name="${n}" value="${esc(v || "")}" maxlength="${m || 120}"></label>`, four = (p, v) => [0, 1, 2, 3].map((k) => f(p + k, k ? "Mauvaise réponse " + k : "Bonne réponse", v[k])).join("");
    B.pop("Relire la question", `<form id="bo-qz">${f("q", "Question", d.q, 200)}${four("o", d.o || [])}${d.note ? `<p class="bo-note">Explication du pilote : ${esc(d.note)}</p>` : ""}${Object.keys(LANGS).map((k) => `<details class="bo-det"><summary>${LANGS[k]} (facultatif)</summary>${f(k + "-q", "Question", "", 200)}${four(k + "-o", [])}</details>`).join("")}</form>`, { wide: true, foot: `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-qz" class="cta-btn fill-btn">Publier la question</button>`,
      submit: (e) => {
        const v = (n) => e.target.elements[n].value.trim(), q = v("q"), o = [0, 1, 2, 3].map((k) => v("o" + k)), tr = {};
        if (q.length < 10 || o.some((x) => !x)) { C().toast("Il faut une question et quatre réponses.", "err"); return; } if (new Set(o.map((x) => x.toLowerCase())).size < 4) { C().toast("Les quatre réponses doivent être différentes.", "err"); return; }
        Object.keys(LANGS).forEach((k) => { const a = v(k + "-q"), b = [0, 1, 2, 3].map((n) => v(k + "-o" + n)); if (a && b.every(Boolean)) tr[k] = { q: a, o: b }; });
        B.closePop(); settle(i, el, async () => { await upd("quiz_proposals", d.id, { q, o, status: "approved", tr, by: C().user.uid, reviewedAt: stamp() }); B.log("quiz-approve", { target: d.id, targetName: d.username, detail: q.slice(0, 120) }); }, "Question publiée.");
      } });
  }
  const DO = {
    async report(a, i, el) {
      const x = i.x, col = i.src === "l" ? "listing_reports" : i.src === "c" ? "contest_reports" : "reports";
      if (a === "del" && !await B.ask(i.src === "l" ? "Retirer cette annonce ?" : i.src === "c" ? "Retirer cette photo du concours ?" : "Supprimer ce contenu pour tout le monde ?", "Supprimer")) return;
      settle(i, el, async () => {
        if (a === "del") { if (i.src === "l") await db().collection("listings").doc(x.listingId).delete().catch((e) => { if (e.code === "permission-denied") throw e; }); else if (i.src === "c") await upd("contest_entries", x.entryId, { status: "rejected" }); else await removeReported(x); }
        await upd(col, x.id, { status: i.src ? "done" : a === "del" ? "deleted" : "dismissed" }); B.log(a === "del" ? "report-delete" : "report-dismiss", { target: x.id, targetName: i.title, detail: i.sub });
      }, a === "del" ? "Contenu supprimé." : "Signalement classé.");
    },
    sugg(a, i, el) {
      if (a === "edit") return window.MABO.edit(i.x.carId); if (a === "no") return refuse(i, el);
      settle(i, el, async () => { await upd("suggestions", i.x.id, { status: "approved" }); B.log("suggestion-approve", { target: i.x.id, targetName: i.title, detail: i.x.kind === "photo" ? "photo" : "correction" }); tell(i.uid, i.x.kind === "photo" ? `Ta photo pour « ${i.title} » est publiée. Merci !` : `Ta correction pour « ${i.title} » a été acceptée. Merci !`); }, "Proposition acceptée.");
    },
    fix(a, i, el) { if (a === "edit") return window.MABO.edit(i.x.carId); settle(i, el, async () => { await upd("car_reports", i.x.id, { status: a === "done" ? "done" : "rejected", doneAt: stamp() }); B.log(a === "done" ? "fix-done" : "fix-reject", { target: i.x.carId, targetName: i.title }); }, a === "done" ? "Marquée comme corrigée." : "Signalement rejeté."); },
    ask(a, i, el) { if (a === "reply") return reply(i, el); if (a === "add") return window.MABO.newCar({ brand: i.x.brand || "", model: i.x.model || "", years: i.x.years || "" }); settle(i, el, () => upd("contact_messages", i.x.id, { done: true }), "Demande terminée."); },
    async msg(a, i, el) { if (a === "reply") return reply(i, el); if (a === "del" && !await B.ask("Supprimer ce message ?", "Supprimer")) return; settle(i, el, async () => { if (a === "del") { await db().collection("contact_messages").doc(i.x.id).delete(); B.log("contact-delete", { target: i.x.id, targetName: i.title }); } else await upd("contact_messages", i.x.id, { done: true }); }, a === "del" ? "Message supprimé." : "Message terminé."); },
    quiz(a, i, el) { if (a === "open") return quiz(i, el); settle(i, el, async () => { await upd("quiz_proposals", i.x.id, { status: "rejected", by: C().user.uid, reviewedAt: stamp() }); B.log("quiz-reject", { target: i.x.id, targetName: i.x.username }); }, "Question refusée."); },
    pro() { location.hash = "#/admin/pro"; if (window.MAPro && window.MAPro.admin && window.MAPro.admin.section) window.MAPro.admin.section("props"); }
  };
  document.addEventListener("click", (e) => {
    const t = e.target; if (!t.closest || !t.closest("#bo-view")) return;
    const k = t.closest("[data-kind]"); if (k && B.at() === "traiter") { st.kind = k.dataset.kind; st.n = 20; B.again(); return; }
    if (t.closest("[data-more]") && B.at() === "traiter") { st.n += 20; B.again(); return; }
    const a = t.closest("[data-t]"); if (!a) return; const el = a.closest("[data-i]"), i = el && list().find((x) => x.id === el.dataset.i); if (!i) return;
    if (a.dataset.t === "who") { window.MABO.pilot(i.uid); return; } DO[i.k](a.dataset.t, i, el);
  });
  B.sendDm = sendDm; B.todoCard = card;
  B.view("traiter", { group: "Au quotidien", order: 1, icon: "inbox", title: "À traiter", desc: "Signalements, propositions, messages", lead: "Tout ce qui attend une décision. Chaque élément se règle ici, sans changer de page.", words: "moderation signalement message contact proposition correction quiz inbox", badge: () => list().filter((i) => !i.soft).length, sub: () => { const n = list().length; return B.get("todo") ? (n ? B.pl(n, "élément") + " en attente" : "Tout est traité") : ""; }, render });
})();
