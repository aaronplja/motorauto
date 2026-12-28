/**
 * MOTORAUTO — Réglages : apparence, confort et langue, notifications.
 * Gardé dans le navigateur : thème (motorauto_theme, ma_theme_auto), néon, bulles, fin de pack, animations, texte, contraste. Notifications : notif_prefs/{uid} (js/push.js).
 */
(function () {
  "use strict";
  const S = window.MA.settings, { H, T, esc, on, act, svg, I } = S, C = () => S.C, st = window.MA.store;
  const theme = () => document.documentElement.dataset.theme, isAuto = () => st.get("ma_theme_auto") === "1", ls = (k, d) => st.get(k) || d;

  // ------------------------------------------------------------------ apparence
  const TH = [["studio-creme", "Clair", "Crème et bleu pétrole", "#f6f3ec;#fffdf8;#0b6477;#16231c"], ["studio-nuit", "Sombre", "Nuit et bleu pétrole", "#0c1316;#172227;#3fa9bd;#eef4f4"], ["neutre-clair", "Neutre clair", "Noir et blanc", "#f4f4f5;#ffffff;#18181b;#18181b"], ["neutre-sombre", "Neutre sombre", "Noir et blanc, de nuit", "#0b0b0c;#1c1c1f;#ededf0;#ededf0"], ["neon-noir", "Néon noir", "Noir pur, couleur au choix", "#000000;#171122;#a855ff;#fcf8ff"], ["neon-blanc", "Néon blanc", "Fond blanc, couleur au choix", "#ffffff;#f5edff;#8a2ee8;#120e20"]];
  const NEON = [["violet", "Violet"], ["bleu", "Bleu"], ["vert", "Vert"], ["rouge", "Rouge"]], HALO = [["doux", "Douce"], ["fort", "Forte"], ["vivant", "Animée"]];
  const prev = (c) => { const [a, b, d, e] = c.split(";"); return `--a:${a};--b:${b};--d:${d};--e:${e}`; };   // vignette : fond, carte, couleur vive, texte
  const tiles = () => `<div class="th-g">${TH.map(([k, l, s, c]) => `<button type="button" class="th-c${theme() === k ? " on" : ""}" data-set-theme="${k}" aria-pressed="${theme() === k}"><span class="th-p" style="${prev(c)}" aria-hidden="true"><i></i><b></b><b></b><u></u></span><span><b>${T(l)}</b><small>${T(s)}</small></span></button>`).join("")}</div>`;
  const neon = () => (theme().indexOf("neon") === 0 ? H.card("Néon", H.seg("neon", "Couleur", "", NEON, ls("ma_neon", "violet")) + H.seg("halo", "Lumière", "", HALO, ls("ma_halo", "fort"))) : "");
  const look = () => H.card("Thème", tiles() + H.toggle("themeAuto", "Suivre mon appareil", "Clair le jour, sombre la nuit, selon ton téléphone", isAuto(), "automatique nuit"));
  on.themeAuto = (v) => { st.set("ma_theme_auto", v ? "1" : "0"); window.MA.applyTheme(st.get("motorauto_theme") || "studio-creme"); S.repaint("ambiance"); };
  on.neon = (v) => { st.set("ma_neon", v); window.MA.applyTheme(theme()); }; on.halo = (v) => { st.set("ma_halo", v); window.MA.applyTheme(theme()); };
  on.season = (v) => window.MA.season.show(v);
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("button[data-set-theme]"); if (!b) return;
    st.set("ma_theme_auto", "0"); st.set("motorauto_theme", b.dataset.setTheme); window.MA.applyTheme(b.dataset.setTheme);
    if (b.closest(".sr-pop")) document.querySelectorAll(".sr-pop [data-set-theme]").forEach((x) => x.classList.toggle("on", x === b && x.tagName === "BUTTON")); else S.repaint("ambiance");
  });
  /** visiteur sans compte : le choix du thème dans une fenêtre */
  S.quick = () => { S.pop("Apparence", tiles()); };
  const mini = (k) => `<span class="hs-r hs-mini" data-forme="${k}" aria-hidden="true"><span class="hs-i"></span></span>`, pk = (f) => `<span class="pe-ic${f ? " fan" : ""}" aria-hidden="true"><i></i><i></i><i></i></span>`;
  const duo = (attr, cur, l) => `<div class="th-2">${l.map(([k, t, s, ic]) => `<button type="button" class="th-c${cur === k ? " on active" : ""}" data-set-${attr}="${k}" aria-pressed="${cur === k}">${ic}<span><b>${T(t)}</b><small>${T(s)}</small></span></button>`).join("")}</div>`;
  S.page("ambiance", { group: "site", icon: "sun", title: "Apparence", sub: "Thème, bulles, packs", value: () => (isAuto() ? T("Automatique") : T((TH.find((x) => x[0] === theme()) || TH[0])[1])),
    html: () => look() + neon() + H.card("Bulles de l'accueil", duo("bulles", ls("ma_bulles", "rond"), [["rond", "Ronde", "La forme de base", mini("rond")], ["rotor", "Rotor", "Comme le logo", mini("rotor")]]))
      + H.card("Fin d'ouverture d'un pack", duo("packend", ls("ma_pack_end", "fan"), [["fan", "Éventail", "Les cartes se recouvrent", pk(1)], ["row", "Côte à côte", "Toutes sur une ligne", pk(0)]]))
      + H.card("Saison", H.toggle("season", "Ambiances de saison", "Un liseré et de petites particules, aux fêtes et l'été", window.MA.season ? window.MA.season.on() : true, "noël halloween neige")) });

  // ------------------------------------------------------------------ confort et langue
  const A11 = () => window.MAA11y, L = () => window.MAI18n || {};
  on.anim = (v) => A11().set("anim", v); on.text = (v) => A11().set("text", v); on.contrast = (v) => A11().set("contrast", v); on.eco = (v) => window.MA.season.eco(v);
  on.lang = (v) => { L().pick(v); };
  S.page("confort", { group: "site", icon: "text", title: "Langue et confort", sub: "Langue, taille du texte, animations", value: () => (L().names ? L().names[L().lang()] : ""),
    html: () => { const a = A11().get(), n = L().names || {}; return H.card("Langue", H.seg("lang", "Langue du site", "", [["auto", "Automatique"]].concat(Object.keys(n).map((k) => [k, n[k]])), L().pref ? L().pref() : "auto", "language idioma sprache lingua"), "Les messages des pilotes restent dans leur langue d'origine.")
      + H.card("Texte", H.seg("text", "Taille du texte", "", [["normal", "Normal"], ["grand", "Grand"], ["tres-grand", "Très grand"]], a.text || "normal", "zoom police") + H.toggle("contrast", "Contraste renforcé", "Bordures et textes plus marqués", !!a.contrast, "visibilité"))
      + H.card("Mouvement", H.seg("anim", "Animations", "« Fluide » est conseillé sur téléphone.", [["auto", "Automatique"], ["full", "Complet"], ["smooth", "Fluide"], ["reduced", "Réduit"]], a.anim || "auto", "fluidité lent") + H.toggle("eco", "Mode économie", "Aucune animation de fond", window.MA.season ? window.MA.season.isEco() : false, "batterie")); } });

  // ------------------------------------------------------------------ notifications
  const P = () => window.MAPush, GR = [["Messages", ["dm", "mention", "reply"]], ["Mon profil et ma voiture", ["follow", "like", "comment", "maint"]], ["Jeu", ["game", "trade", "contest", "season", "daily"]]];
  const DEV = { noconfig: ["Notifications pas encore disponibles", "Tu les retrouves dans la cloche du site."], "ios-install": ["Installe d'abord MOTORAUTO", "Safari, bouton Partager, « Sur l'écran d'accueil ». Ouvre ensuite le site depuis son icône."], unsupported: ["Navigateur non compatible", "Essaie Chrome, ou Safari avec le site installé."], denied: ["Notifications bloquées", "Réactive-les dans les réglages de ton navigateur, puis reviens ici."], off: ["Désactivées sur cet appareil", "Active-les pour être prévenu même quand le site est fermé."], on: ["Activées sur cet appareil", "Tu es prévenu même quand le site est fermé."] };
  const wants = () => { const p = P().prefs() || {}; return P().KINDS.filter((k) => p[k[0]] !== false); };
  act.pushOn = async (b) => { window.MA.busy(b, true); try { await P().enable(C().user); C().toast(T("Notifications activées sur cet appareil."), "ok"); } finally { window.MA.busy(b, false); S.repaint(); } };
  act.pushOff = async () => { await P().disable(); C().toast(T("Notifications désactivées sur cet appareil."), "ok"); S.repaint(); };
  act.pushTest = async () => { const r = await navigator.serviceWorker.ready; await r.showNotification("MOTORAUTO", { body: T("Tout fonctionne : tes notifications ressembleront à ça."), icon: "/assets/icon-petrole-192.png", tag: "ma-test" }); };
  on["pref:*"] = async (v, k) => { await P().setPref(C().user.uid, k, v); const n = document.querySelector('[data-row="allPrefs"] input'); if (n) n.checked = wants().length > 0; };
  on.allPrefs = async (v) => { const m = {}; P().KINDS.forEach((k) => { m[k[0]] = v && (k[0] !== "daily"); }); await P().setPrefs(C().user.uid, m); S.repaint("notifications"); };
  on.dndOn = async (v) => { await P().setDnd(C().user.uid, { on: v }); S.repaint("notifications"); };
  on.dndFrom = (v) => P().setDnd(C().user.uid, { from: v || "22:00" }); on.dndTo = (v) => P().setDnd(C().user.uid, { to: v || "08:00" });
  on.battle = (v) => { if (window.MABattleLive) window.MABattleLive.setAlert(v); };
  ["emailNotifs", "emailBack", "emailEvent"].forEach((k) => { on[k] = async (v) => { await window.MAApp.updateProfile({ [k]: v }); if (k === "emailNotifs") S.repaint("notifications"); }; });
  S.page("notifications", { group: "site", icon: "bell", title: "Notifications", sub: "Ce que tu veux recevoir", value: () => (P() && P().prefs() ? `${wants().length} / ${P().KINDS.length}` : ""), load: async () => { await P().loadPrefs(C().user.uid); },
    html: () => { const s = P().state(), d = DEV[s] || DEV.off, p = P().prefs() || {}, q = P().dnd(), m = C().profile || {}, kind = (k) => P().KINDS.find((x) => x[0] === k), mail = m.emailNotifs !== false;
      const btn = s === "off" ? `<button type="button" class="cta-btn fill-btn" data-act="pushOn">${T("Activer")}</button>` : s === "on" ? `<button type="button" class="sr-btn" data-act="pushTest">${T("Tester")}</button><button type="button" class="sr-btn" data-act="pushOff">${T("Désactiver")}</button>` : "";
      return `<section class="sr-dev${s === "on" ? " on" : ""}" data-row="push" data-kw="push appareil téléphone"><i class="sr-i">${svg(I[s === "on" ? "check" : "bell"])}</i><div><b>${T(d[0])}</b><small>${T(d[1])}</small>${btn ? `<p>${btn}</p>` : ""}</div></section>`
        + H.card("", H.toggle("allPrefs", "Toutes les notifications", "Coupe ou rallume tout d'un coup", wants().length > 0, "couper silence"))
        + GR.map(([t, l]) => H.card(t, l.map(kind).filter(Boolean).map((k) => H.toggle("pref:" + k[0], k[1], k[2], p[k[0]] !== false)).join(""))).join("")
        + H.card("Ne pas déranger", H.toggle("dndOn", "Heures silencieuses", "Ton appareil reste muet, la cloche du site continue", q.on, "nuit plage") + (q.on ? `<div class="sr-r sr-time" data-row="dnd"><label>${T("De")} <input type="time" data-set="dndFrom" value="${esc(q.from)}"></label><label>${T("à")} <input type="time" data-set="dndTo" value="${esc(q.to)}"></label></div>` : ""), "Heure de Paris.")
        + H.card("Bataille", H.toggle("battle", "Invitations de bataille", "Une bulle pendant 2 minutes quand un pilote te défie", !(window.MABattleLive && !window.MABattleLive.alertOn()), "défi"))
        + H.card("E-mails", H.toggle("emailNotifs", "Recevoir des e-mails", "Jamais de publicité", mail, "mail courrier") + (mail ? H.toggle("emailBack", "Bon retour", "Après une longue absence", m.emailBack === true, "mail") + H.toggle("emailEvent", "Mes événements", "Quand un pilote s'inscrit", m.emailEvent !== false, "mail") : ""), "Les messages de modération sont toujours envoyés."); } });
})();
