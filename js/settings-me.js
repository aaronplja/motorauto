/**
 * MOTORAUTO — Réglages : profil, ma voiture, compte et sécurité, confidentialité, données.
 *   users/{uid} (profil public) + users/{uid}/private/prefs (e-mails) : MAApp.updateProfile ; profile_extra/{uid} (passions) ; blocks/{uid} (pilotes bloqués) ; push_tokens (appareils)
 */
(function () {
  "use strict";
  const S = window.MA.settings, { H, T, esc, on, act, forms } = S, C = () => S.C, A = () => window.MAApp, me = () => C().profile || {};
  const NETS = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["snapchat", "Snapchat"]], extra = () => (window.MAProfileExtra ? window.MAProfileExtra.mine() : {});
  const carOf = (p) => (p.currentCar === "Projet Principal" || p.currentCar === "Non renseignée" ? "" : p.currentCar || "");
  const auth = () => C().auth.currentUser, isPw = () => ((auth() || {}).providerData || []).some((p) => p.providerId === "password");
  const day = (v) => new Date(v).toLocaleDateString(window.MAI18n ? window.MAI18n.locale() : "fr-FR", { day: "numeric", month: "long", year: "numeric" });
  /** étapes du profil : [page, ce qu'il manque, fait ?] */
  S.steps = () => { const p = me(), x = extra(); return [["profil", "Ajoute une photo", !!p.avatar], ["profil", "Écris une bio", !!p.bio], ["voiture", "Indique ta voiture", !!carOf(p)], ["voiture", "Choisis une bannière", !!p.carPhoto], ["profil", "Ajoute un réseau", NETS.some((n) => p[n[0]])], ["profil", "Raconte tes passions", !!(x.dreamCar || x.firstCar || x.city)], ["compte", "Vérifie ton e-mail", !isPw() || !!(auth() || {}).emailVerified]]; };

  // ------------------------------------------------------------------ profil
  const wait = () => { const u = me().usernameAt, last = u && u.toMillis ? u.toMillis() : 0; return Math.ceil((last + 30 * 864e5 - Date.now()) / 864e5); };
  const photo = () => `<div class="sr-ph"><span>${C().avatarImg(me().avatar, "")}</span><div><button type="button" class="cta-btn fill-btn" data-act="avatar">${T("Choisir une photo")}</button>${me().avatar ? `<button type="button" class="cta-btn btn-ghost" data-act="avatarDel">${T("Retirer")}</button>` : ""}<small>${T("Depuis ta galerie, jusqu'à 25 Mo.")}</small></div></div>`;
  forms.profil = {
    read: () => { const p = me(), x = extra(), v = { username: p.username || "", bio: p.bio || "", dreamCar: x.dreamCar || "", firstCar: x.firstCar || "", city: x.city || "" }; NETS.forEach((n) => { v[n[0]] = p[n[0]] ? "@" + p[n[0]] : ""; }); return v; },
    html: () => { const w = wait(); return H.card("Photo", photo()) + H.card("Présentation", H.field("username", "Pseudo", { max: 24, plain: true, off: w > 0, hint: w > 0 ? "" : "Unique, et modifiable une fois tous les 30 jours.", words: "nom identifiant" }) + H.field("bio", "Biographie", { max: 300, area: 3, count: true, at: true, ph: "Quelques mots sur toi…", words: "description présentation" }))
      + H.card("Réseaux sociaux", NETS.map((n) => H.field(n[0], n[1], { max: 120, plain: true, ph: "@pseudo ou lien", words: "réseau lien" })).join(""), "Ils s'affichent sur ton profil public.")
      + H.card("Mes passions", H.field("dreamCar", "Voiture de rêve", { max: 60, ph: "Porsche 911 GT3 RS" }) + H.field("firstCar", "Première voiture", { max: 60, ph: "Renault Clio 2" }) + H.field("city", "Ville", { max: 60, ph: "Lyon" })); },
    input: (root, v, k) => {
      const h = root.querySelector('[data-hint="username"]'), w = wait(); if (!h || (k && k !== "username")) return; clearTimeout(forms.profil.t);
      const say = (t, c) => { h.textContent = t; h.className = c || ""; }, base = () => say(w > 0 ? `${T("Modifiable dans")} ${w} ${T(w > 1 ? "jours" : "jour")}` : T("Unique, et modifiable une fois tous les 30 jours."));
      const n = v.username.trim(); if (n === (me().username || "")) return base(); const bad = A().validateUsername(n); if (bad) return say(T(bad), "ko");
      say(T("Vérification…")); forms.profil.t = setTimeout(async () => { try { const x = await A().isUsernameTaken(n, C().user.uid); say(T(x ? "Déjà pris par un autre pilote." : "Ce pseudo est libre."), x ? "ko" : "ok"); } catch (_) { base(); } }, 450);
    },
    save: async (v) => {
      const p = { bio: v.bio.trim(), username: v.username.trim() };
      for (const n of NETS) { const raw = v[n[0]].trim(), h = window.MANets.parse(n[0], raw); if (raw && !h) throw new Error(`${n[1]} : ${T("colle ton lien ou ton pseudo.")}`); p[n[0]] = h; }
      if (await A().updateProfile(p) === false) return false;
      const x = extra(), y = { dreamCar: v.dreamCar, firstCar: v.firstCar, city: v.city }; if (Object.keys(y).some((k) => (x[k] || "") !== y[k])) await window.MAProfileExtra.save(y);
    }
  };
  const file = (cb) => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.onchange = () => { if (i.files[0]) cb(i.files[0]); }; i.click(); };
  const send = (b, fn, ok) => async (f) => { window.MA.busy(b, true); try { await fn(f); C().toast(T(ok), "ok"); } catch (e) { C().toast(`${T("Envoi impossible")} : ${e.code === "storage/unauthorized" ? T("envoi refusé.") : e.message}`, "err"); } window.MA.busy(b, false); S.repaint(); const l = b.closest(".sr-host"); if (l) S.form("profil", l); };
  act.pageColor = () => window.MA.pageColor.open();
  act.avatar = (b) => file(send(b, (f) => A().setAvatar(f), "Photo de profil mise à jour."));
  act.avatarDel = (b) => send(b, () => A().setAvatar(""), "Photo retirée.")();
  S.page("profil", { group: "me", icon: "user", title: "Profil", sub: "Photo, pseudo, bio, réseaux", forms: ["profil"],
    html: () => forms.profil.html() + H.card("Style", `<button type="button" class="cta-btn btn-ghost w-100" data-act="pageColor">${T("Couleur de ma page")}</button>` + H.link("#/jouer/cadres", "Cadre et titre", "Autour de ta photo et sous ton nom", "", "avatar badge") + H.link("#/pilote/" + encodeURIComponent(C().user.uid), "Voir mon profil", "Comme les autres pilotes le voient")) });

  // ------------------------------------------------------------------ ma voiture
  const mine = () => (A().getMyCars() || []).filter((c) => c && c.name);
  forms.voiture = {
    read: () => ({ currentCar: carOf(me()), mods: me().mods || "" }),
    html: () => { const l = mine(); return H.card("Ma voiture du moment", H.field("currentCar", "Voiture actuelle", { max: 80, ph: "Ex. Peugeot 106 S16 phase 2", words: "modèle" }) + (l.length ? `<div class="sr-mine"><small>${T("Choisir parmi mes voitures")}</small><div class="sr-o">${l.slice(0, 12).map((c) => `<button type="button" class="fx-chip" data-act="useCar" data-n="${esc(c.name)}" data-no-i18n>${esc(c.name)}</button>`).join("")}</div></div>` : "")
      + H.field("mods", "Modifications", { max: 500, area: 4, count: true, at: true, ph: "Une par ligne : ligne inox, combinés filetés…", words: "préparation pièces" })); },
    save: (v) => A().updateProfile({ currentCar: v.currentCar.trim(), mods: v.mods.trim() })
  };
  act.useCar = (b) => { const i = document.getElementById("sf-currentCar"); if (i) { i.value = b.dataset.n; i.dispatchEvent(new Event("input", { bubbles: true })); } };
  act.banner = () => window.MA.openBanner();
  S.page("voiture", { group: "me", icon: "car", title: "Ma voiture", sub: "Voiture, bannière, modifications", forms: ["voiture"],
    html: () => { const u = C().safeUrl(me().carPhoto); return H.card("Bannière du profil", `<div class="sr-ban">${u ? `<img src="${esc(u)}" alt="" data-fallback="car">` : `<span>${T("Aucune bannière")}</span>`}<button type="button" class="cta-btn fill-btn" data-act="banner">${T(u ? "Changer" : "Choisir")}</button></div>`) + forms.voiture.html() + H.card("Garage", H.link("#/pilotes", "Mes voitures", "Ajouter, modifier, photos", String(mine().length)) + H.link("#/garage/suivi", "Suivi de ma voiture", "Entretien, budget, journal")); } });

  // ------------------------------------------------------------------ compte et sécurité
  const MSG = { "auth/wrong-password": "Mot de passe actuel incorrect.", "auth/invalid-credential": "Mot de passe actuel incorrect.", "auth/invalid-login-credentials": "Mot de passe actuel incorrect.", "auth/weak-password": "Nouveau mot de passe trop faible (8 caractères minimum).", "auth/too-many-requests": "Trop de tentatives. Réessaie dans quelques minutes.",
    "auth/email-already-in-use": "Cette adresse est déjà utilisée par un autre compte.", "auth/invalid-email": "Adresse e-mail invalide.", "auth/requires-recent-login": "Reconnecte-toi puis réessaie.", "auth/network-request-failed": "Connexion impossible. Vérifie ton réseau." };
  const why = (e) => T(MSG[e && e.code] || (e && e.own) || "Opération impossible pour le moment."), own = (t) => Object.assign(new Error(t), { own: t });
  const reauth = (pwd) => { const u = auth(); return u.reauthenticateWithCredential(window.MAFB.firebase.auth.EmailAuthProvider.credential(u.email, pwd)); };
  const pw = (id, l, ac) => `<label>${T(l)}<input type="password" name="${id}" autocomplete="${ac}" required></label>`;
  /** petite fenêtre avec un formulaire : run(valeurs) enregistre ou lève une erreur affichée sous les champs */
  function ask(title, id, fields, btn, run) {
    const o = S.pop(title, `<form id="${id}" class="sr-form" novalidate>${fields}<p class="form-error" role="alert"></p><button type="submit" class="cta-btn fill-btn">${T(btn)}</button></form>`), f = o.querySelector("form"), err = f.querySelector(".form-error"), b = f.querySelector("[type=submit]");
    const i = f.querySelector("input"); if (i) i.focus({ preventScroll: true });
    f.addEventListener("submit", async (e) => { e.preventDefault(); err.textContent = ""; window.MA.busy(b, true); try { const m = await run(Object.fromEntries(new FormData(f))); window.MAShop.close(); C().toast(T(m), "ok"); S.repaint(); } catch (x) { err.textContent = why(x); window.MA.busy(b, false); } });
  }
  act.password = () => ask("Changer le mot de passe", "security-pw", pw("cur", "Mot de passe actuel", "current-password") + pw("n1", "Nouveau mot de passe", "new-password") + pw("n2", "Confirmer le nouveau mot de passe", "new-password"), "Changer", async (v) => {
    if (!v.cur) throw own("Saisis ton mot de passe actuel."); if (v.n1.length < 8) throw own("Le nouveau mot de passe doit faire au moins 8 caractères."); if (v.n1 !== v.n2) throw own("Les deux nouveaux mots de passe ne correspondent pas."); if (v.n1 === v.cur) throw own("Le nouveau mot de passe doit être différent de l'actuel.");
    await reauth(v.cur); await auth().updatePassword(v.n1); return "Mot de passe modifié.";
  });
  act.email = () => ask("Changer d'adresse e-mail", "security-mail", `<label>${T("Nouvelle adresse e-mail")}<input type="email" name="mail" autocomplete="email" required></label>` + pw("cur", "Mot de passe actuel", "current-password"), "Envoyer le lien de confirmation", async (v) => {
    const m = String(v.mail).trim(); if (!/^\S+@\S+\.\S+$/.test(m)) throw own("Saisis une adresse e-mail valide."); if (m.toLowerCase() === String(auth().email || "").toLowerCase()) throw own("C'est déjà ton adresse actuelle."); if (!v.cur) throw own("Saisis ton mot de passe actuel.");
    await reauth(v.cur); await auth().verifyBeforeUpdateEmail(m); return "Lien envoyé : l'adresse change quand tu l'ouvres.";
  });
  act.verify = async (b) => { b.disabled = true; try { await auth().sendEmailVerification(); C().toast(T("E-mail de vérification envoyé."), "ok"); } catch (e) { C().toast(why(e), "err"); } setTimeout(() => { b.disabled = false; }, 30000); };
  act.verified = async () => { await auth().reload(); const ok = auth().emailVerified; C().toast(T(ok ? "Adresse vérifiée, merci !" : "Adresse pas encore vérifiée."), ok ? "ok" : "err"); S.repaint(); };
  let devs = null; const devName = (ua) => { const o = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : T("Appareil"), n = /Edg\//.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : ""; return o + (n ? " · " + n : ""); };
  const loadDevs = async () => { try { const s = await C().db.collection("push_tokens").where("uid", "==", C().user.uid).limit(20).get(); devs = s.docs.map((d) => Object.assign({ id: d.id }, d.data())); } catch (_) { devs = []; } };
  act.device = async (b) => { await C().db.collection("push_tokens").doc(b.dataset.id).delete(); devs = (devs || []).filter((d) => d.id !== b.dataset.id); C().toast(T("Appareil retiré : il ne reçoit plus de notifications."), "ok"); S.repaint(); };
  S.page("compte", { group: "me", icon: "lock", title: "Compte et sécurité", sub: "E-mail, mot de passe, appareils", load: loadDevs,
    html: () => { const u = auth() || C().user || {}, p = isPw(), made = u.metadata && u.metadata.creationTime;
      return H.card("Connexion", `<div class="sr-r" data-row="mail">${`<span class="sr-l"><b data-no-i18n>${esc(u.email || "")}</b><small>${T(!p ? "Connecté avec Google" : u.emailVerified ? "Adresse vérifiée" : "Adresse pas encore vérifiée")}</small></span>`}${p ? `<button type="button" class="sr-btn" data-act="email">${T("Changer")}</button>` : ""}</div>`
        + (p && !u.emailVerified ? `<div class="sr-r sr-warn"><span class="sr-l"><b>${T("Vérifie ton adresse")}</b><small>${T("Ouvre le lien reçu par e-mail.")}</small></span><button type="button" class="sr-btn" data-act="verify">${T("Renvoyer")}</button><button type="button" class="sr-btn" data-act="verified">${T("C'est fait")}</button></div>` : "")
        + (p ? H.act("password", "Mot de passe", "8 caractères minimum", "Changer", { words: "sécurité code" }) : ""), p ? "" : "Le mot de passe et l'adresse se gèrent depuis ton compte Google.")
        + H.card("Appareils prévenus", devs === null ? `<div class="sr-r"><i class="skel"></i></div>` : devs.length ? devs.map((d) => `<div class="sr-r"><span class="sr-l"><b data-no-i18n>${esc(devName(String(d.ua || "")))}</b><small>${T("Reçoit tes notifications")}</small></span><button type="button" class="sr-btn" data-act="device" data-id="${esc(d.id)}">${T("Retirer")}</button></div>`).join("") : `<div class="sr-r"><span class="sr-l"><small>${T("Aucun appareil ne reçoit tes notifications.")}</small></span><a class="sr-btn" href="#/reglages/notifications">${T("Activer")}</a></div>`)
        + (made ? `<p class="sr-n">${T("Pilote depuis le")} ${esc(day(made))}</p>` : "") + H.card("Quitter", H.act("logout", "Se déconnecter", "Sur cet appareil", "Se déconnecter") + H.act("delete", "Supprimer mon compte", "Profil, voitures, cartes et photos, définitivement", "Supprimer", { danger: true, id: "open-delete-account", words: "effacer fermer" })); } });

  // ------------------------------------------------------------------ confidentialité
  ["isPublicGarage", "hideFollowing", "hideFollowers"].forEach((k) => { on[k] = (v) => A().updateProfile({ [k]: k === "isPublicGarage" ? v : !v }); });
  on.presence = (v) => window.MAPresence.setHidden(!v);
  let blk = null; const loadBlk = async () => { const ids = window.MABlocks ? window.MABlocks.list().slice(0, 50) : []; blk = await Promise.all(ids.map(async (id) => { try { const s = await C().db.collection("users").doc(id).get(); return [id, s.exists ? s.data() : {}]; } catch (_) { return [id, {}]; } })); };
  act.unblock = async (b) => { if (window.MABlocks.has(b.dataset.id)) await window.MABlocks.toggle(b.dataset.id); await loadBlk(); C().toast(T("Pilote débloqué."), "ok"); S.repaint(); };
  S.page("confidentialite", { group: "site", icon: "eye", title: "Confidentialité", sub: "Ce que les autres voient, blocages", load: loadBlk,
    html: () => { const p = me(); return H.card("Ce que les autres voient", H.toggle("isPublicGarage", "Garage public", "Mes favoris et mes chronos", p.isPublicGarage !== false, "favoris chronos privé") + H.toggle("hideFollowing", "Mes abonnements", "Les pilotes que je suis", p.hideFollowing !== true, "suivis masquer") + H.toggle("hideFollowers", "Mes abonnés", "Les pilotes qui me suivent", p.hideFollowers !== true, "masquer") + H.toggle("presence", "En ligne", "Ma présence et ma dernière connexion", !(window.MAPresence && window.MAPresence.isHidden()), "vu statut connexion"), "Un interrupteur éteint cache l'information aux autres pilotes.")
      + H.card("Pilotes bloqués", blk === null ? `<div class="sr-r"><i class="skel"></i></div>` : blk.length ? blk.map(([id, d]) => `<div class="sr-r"><span class="sr-u">${C().avatarImg(d.avatar, "")}</span><span class="sr-l"><b data-no-i18n>${esc(d.username || "Pilote")}</b></span><button type="button" class="sr-btn" data-act="unblock" data-id="${esc(id)}">${T("Débloquer")}</button></div>`).join("") : `<div class="sr-r"><span class="sr-l"><small>${T("Personne. Pour bloquer un pilote, ouvre le menu de son profil.")}</small></span></div>`)
      + H.card("", H.link("#/legal/confidentialite", "Politique de confidentialité", "Ce que le site enregistre, et pourquoi", "", "rgpd données")); } });

  // ------------------------------------------------------------------ données
  const SUBS = ["private", "garage", "maintenance", "costs", "journal", "following", "followers", "notifications"];
  act.export = async (b) => {
    const u = auth(); window.MA.busy(b, true);
    try {
      const ref = C().db.collection("users").doc(u.uid), s = await ref.get(), out = { exporte_le: new Date().toISOString(), uid: u.uid, email: u.email || null, profil: s.exists ? s.data() : null };
      for (const n of SUBS) { try { const q = await ref.collection(n).get(); out[n] = q.docs.map((d) => Object.assign({ _id: d.id }, d.data())); } catch (_) { out[n] = null; } }
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, (k, v) => (v && typeof v.toDate === "function" ? v.toDate().toISOString() : v), 2)], { type: "application/json" })); a.download = "motorauto-mes-donnees.json";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); C().toast(T("Ton export est prêt."), "ok");
    } finally { window.MA.busy(b, false); }
  };
  /** efface les préférences gardées dans ce navigateur (thème, tailles, filtres, brouillons) ; le compte et la connexion ne bougent pas */
  act.reset = async () => {
    if (!await window.MA.confirm(T("Remettre les réglages de cet appareil à zéro ?\nTon compte et tes cartes ne changent pas."), { ok: T("Remettre à zéro") })) return;
    try { Object.keys(localStorage).filter((k) => /^(ma_|ma\.|motorauto_)/.test(k) && !/push_token|^ma_in$|_welcome_|maint/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (_) { /* stockage indisponible */ } location.reload();
  };
  act.install = async () => { await window.MAPush.install(); S.repaint(); };
  S.page("donnees", { group: "data", icon: "data", title: "Données et application", sub: "Export, installation, remise à zéro",
    html: () => { const P = window.MAPush; return H.card("Mes données", H.act("year", "Mon année", "Chronos, records, voitures et cartes, en image", "Voir", { id: "my-year-btn", words: "récapitulatif" }) + H.act("export", "Télécharger mes données", "Une copie complète, dans un fichier JSON", "Télécharger", { id: "export-data-btn", words: "rgpd copie sauvegarde" }))
      + H.card("Cet appareil", (P && !P.standalone() && P.canInstall() ? H.act("install", "Installer MOTORAUTO", "Une icône sur ton écran d'accueil", "Installer", { words: "application" }) : "") + H.act("guides", "Messages d'aide", "Réafficher les explications des pages", "Réafficher", { attr: " data-guide-reset", words: "tutoriel" }) + H.act("reset", "Remettre à zéro", "Thème, tailles, filtres et brouillons de cet appareil", "Remettre à zéro", { words: "réinitialiser cache" })); } });
})();
