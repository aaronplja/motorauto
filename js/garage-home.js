/**
 * MOTORAUTO — tableau de bord du pilote connecté, affiché sur SON profil (page « Pilote », #pilot-garage) :
 * bouton dynamique (pack du jour, roue, défis, succès…), cristaux, série, collection, défi du jour, raccourcis et amis en ligne.
 * L'accueil n'a plus ce résumé ; les visiteurs d'un profil ne le voient pas. Rien n'est écrit : on lit seulement la collection et les stats.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, last = "";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  /** petites illustrations du bouton dynamique de l'accueil (une par état) ; les couleurs viennent du thème (css/components/home-hero.css) */
  /** illustrations des tuiles et des micro-boutons de l'accueil (couleurs : thème) */
  const TILE_ART = {"fire": "<g transform=\"translate(52 54) scale(.82)\"><path class=\"b\" d=\"M2 -56C14 -40 6 -30 14 -22C22 -30 24 -38 22 -46C38 -32 44 -14 44 6C44 30 26 48 0 48C-26 48 -44 30 -44 6C-44 -8 -38 -20 -30 -28C-28 -20 -24 -14 -18 -12C-24 -32 -14 -44 2 -56Z\"/><path class=\"a\" transform=\"translate(1 19) scale(.56)\" d=\"M2 -56C14 -40 6 -30 14 -22C22 -30 24 -38 22 -46C38 -32 44 -14 44 6C44 30 26 48 0 48C-26 48 -44 30 -44 6C-44 -8 -38 -20 -30 -28C-28 -20 -24 -14 -18 -12C-24 -32 -14 -44 2 -56Z\"/></g>", "gem": "<g><path class=\"c\" d=\"M8 52 L18 40 H38 L46 52 L27 86Z\"/><path class=\"a2\" d=\"M18 40 H38 L27 86 L8 52Z\" opacity=\".5\"/><path class=\"b\" d=\"M30 40 L44 20 H72 L86 40 L58 90Z\"/><path class=\"a\" d=\"M44 20 H72 L66 40 H50Z\"/><path class=\"a2\" d=\"M30 40 H50 L58 90Z\"/><path class=\"a\" d=\"M86 40 H66 L58 90Z\" opacity=\".85\"/><path class=\"ln\" d=\"M44 20 L50 40 M72 20 L66 40\"/></g><path class=\"a\" d=\"M82 8 L85 16 L93 19 L85 22 L82 30 L79 22 L71 19 L79 16Z\"/><path class=\"a\" opacity=\".6\" d=\"M14 18 L16 23 L21 25 L16 27 L14 32 L12 27 L7 25 L12 23Z\"/>", "lvl": "<path class=\"b\" d=\"M50 8 L84 21 V48 C84 70 68 84 50 93 C32 84 16 70 16 48 V21Z\"/><path class=\"c\" d=\"M50 18 L74 27 V48 C74 63 63 74 50 81 C37 74 26 63 26 48 V27Z\"/><path class=\"ln2\" d=\"M36 58 L50 46 L64 58 M36 70 L50 58 L64 70\" /><path class=\"a\" d=\"M50 22 L54 31 L64 32 L56.5 38.5 L59 48 L50 43 L41 48 L43.5 38.5 L36 32 L46 31Z\"/>", "cards": "<g transform=\"translate(52 82) scale(1.1)\"><g transform=\"rotate(-24) translate(-20 -56)\"><path d=\"M0 0H36.4L40 3.1V56H3.6L0 52.9Z\" fill=\"#0a0d16\"/><path d=\"M0 0H36.4L40 3.1V56H3.6L0 52.9Z\" fill=\"none\" stroke-linejoin=\"miter\" stroke=\"var(--accent)\" stroke-width=\"2.600\" opacity=\".35\"/><rect x=\"2\" y=\"2\" width=\"36\" height=\"32.500\" fill=\"var(--accent)\" opacity=\".18\"/></g><g transform=\"rotate(-9) translate(-20 -56)\"><path d=\"M0 0H36.4L40 3.1V56H3.6L0 52.9Z\" fill=\"#0a0d16\"/><path d=\"M0 0H36.4L40 3.1V56H3.6L0 52.9Z\" fill=\"none\" stroke-linejoin=\"miter\" stroke=\"var(--accent)\" stroke-width=\"2.600\" opacity=\".6\"/><rect x=\"2\" y=\"2\" width=\"36\" height=\"32.500\" fill=\"var(--accent)\" opacity=\".3\"/></g><g transform=\"rotate(8) translate(-20 -56)\"><path d=\"M0 0H36.4L40 3.1V56H3.6L0 52.9Z\" fill=\"#0a0d16\"/><rect x=\"2\" y=\"2\" width=\"36\" height=\"32.500\" fill=\"#141b2b\"/><path d=\"M2 28 L12 17 L19 24 L25 19 L38 30 V34.500 H2Z\" fill=\"var(--accent)\" opacity=\".75\"/><circle cx=\"29\" cy=\"11\" r=\"3.600\" fill=\"var(--accent)\"/><rect x=\"5\" y=\"38\" width=\"12\" height=\"2\" rx=\"1\" fill=\"#fff\" opacity=\".4\"/><rect x=\"5\" y=\"42\" width=\"24\" height=\"3.200\" rx=\"1.600\" fill=\"#fff\"/><rect x=\"5\" y=\"48.500\" width=\"8\" height=\"3\" rx=\"1\" fill=\"var(--accent)\"/><rect x=\"16\" y=\"48.500\" width=\"8\" height=\"3\" rx=\"1\" fill=\"#fff\" opacity=\".4\"/><rect x=\"27\" y=\"48.500\" width=\"8\" height=\"3\" rx=\"1\" fill=\"#fff\" opacity=\".4\"/><path d=\"M0 0H36.4L40 3.1V56H3.6L0 52.9Z\" fill=\"none\" stroke-linejoin=\"miter\" stroke=\"var(--accent)\" stroke-width=\"2.600\"/></g></g>", "goal": "<path class=\"c\" d=\"M2 86 L30 44 L48 68 L64 48 L98 86Z\"/><path class=\"b\" d=\"M16 86 L40 50 L58 86Z\" opacity=\".9\"/><path class=\"a2\" d=\"M40 50 L58 86 H32Z\" opacity=\".35\"/><path class=\"dash\" d=\"M12 90 C28 78 18 64 36 60 C50 56 44 44 40 36\"/><path class=\"ln3\" d=\"M40 36 V8\"/><path class=\"a\" d=\"M40 8 L66 16 L40 25Z\"/><circle class=\"a\" cx=\"40\" cy=\"36\" r=\"3.5\"/>", "flag": "<path class=\"ln3\" d=\"M22 92 V10\"/><g transform=\"skewY(-6)\"><g class=\"a\"><rect x=\"26\" y=\"18\" width=\"14\" height=\"13\" opacity=\"1\"/><rect x=\"26\" y=\"31\" width=\"14\" height=\"13\" opacity=\"0.18\"/><rect x=\"26\" y=\"44\" width=\"14\" height=\"13\" opacity=\"1\"/><rect x=\"40\" y=\"18\" width=\"14\" height=\"13\" opacity=\"0.18\"/><rect x=\"40\" y=\"31\" width=\"14\" height=\"13\" opacity=\"1\"/><rect x=\"40\" y=\"44\" width=\"14\" height=\"13\" opacity=\"0.18\"/><rect x=\"54\" y=\"18\" width=\"14\" height=\"13\" opacity=\"1\"/><rect x=\"54\" y=\"31\" width=\"14\" height=\"13\" opacity=\"0.18\"/><rect x=\"54\" y=\"44\" width=\"14\" height=\"13\" opacity=\"1\"/><rect x=\"68\" y=\"18\" width=\"14\" height=\"13\" opacity=\"0.18\"/><rect x=\"68\" y=\"31\" width=\"14\" height=\"13\" opacity=\"1\"/><rect x=\"68\" y=\"44\" width=\"14\" height=\"13\" opacity=\"0.18\"/></g></g><circle class=\"b\" cx=\"22\" cy=\"92\" r=\"6\"/><path class=\"a\" opacity=\".55\" d=\"M78 62 L82 70 L90 72 L82 75 L78 83 L74 75 L66 72 L74 70Z\"/>"};
  const LINK_ART = {"camp": "<circle cx=\"12\" cy=\"12\" r=\"9\" class=\"t\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4\" ry=\"9\" class=\"s\"/><path class=\"s\" d=\"M3 12h18M5 7h14M5 17h14\"/><path class=\"p\" d=\"M19 2c2.5 0 4 1.7 4 3.8 0 2.7-4 6.2-4 6.2s-4-3.500-4-6.200C15 3.700 16.500 2 19 2Z\" /><circle class=\"k\" cx=\"19\" cy=\"5.8\" r=\"1.3\"/>", "bat": "<path class=\"s\" d=\"M4 4l13 13M20 4 7 17M14.5 19.5l5-5M4.5 14.5l5 5\"/><path class=\"p\" d=\"M3 3h4.500L5 5.500 3 7.500ZM21 3h-4.500L19 5.500 21 7.500Z\"/>", "def": "<path class=\"t\" d=\"M7 3h10v7a5 5 0 0 1-10 0Z\"/><path class=\"s\" d=\"M7 5H3c0 4 1.500 6 4 6M17 5h4c0 4-1.500 6-4 6M12 15v4M8 21h8M10 19h4\"/><path class=\"p\" d=\"M12 5.500l1 2 2.200.3-1.600 1.500.4 2.200-2-1-2 1 .4-2.200L8.800 7.800 11 7.500Z\"/>", "com": "<circle cx=\"9\" cy=\"8\" r=\"3.500\" class=\"t\"/><path class=\"t\" d=\"M2 20c0-4 3-6.500 7-6.500s7 2.500 7 6.500Z\"/><circle cx=\"17\" cy=\"9\" r=\"2.800\" class=\"p\"/><path class=\"p\" d=\"M14.500 14.500c4-.5 7 1.500 7.500 5.500h-5.500c0-2-.7-4-2-5.500Z\"/>", "ech": "<path class=\"t\" d=\"M3 8h14V4l5 5-5 5v-4H3Z\"/><path class=\"p\" d=\"M21 16H7v-4l-5 5 5 5v-4h14Z\"/>"};
  const artOf = (k) => `<svg class="gh-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">${TILE_ART[k]}</svg>`;
  const chipOf = (k) => `<span class="gh-chip" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">${LINK_ART[k]}</svg></span>`;
  const CTA_ART = {
    pack: '<g class="f3"><rect x="-44" y="-70" width="60" height="84" rx="7" transform="rotate(-18 -14 -28)"/></g><g class="f2"><rect x="-8" y="-72" width="60" height="84" rx="7" transform="rotate(16 22 -30)"/></g><g transform="translate(0 0) rotate(0) scale(1)"><polygon class="f1" points="-36,-80 -30,-73 -24,-80 -18,-73 -12,-80 -6,-73 0,-80 6,-73 12,-80 18,-73 24,-80 30,-73 36,-80 36,80 30,73 24,80 18,73 12,80 6,73 0,80 -6,73 -12,80 -18,73 -24,80 -30,73 -36,80 "/><rect class="f2" x="-30" y="-60" width="60" height="120" rx="6"/><circle class="f3" cx="0" cy="-8" r="20"/><circle class="f1" cx="0" cy="-8" r="12"/><circle class="f3" cx="0" cy="-8" r="5"/><rect class="f3" x="-22" y="26" width="44" height="6" rx="3"/><rect class="f3" x="-14" y="38" width="28" height="5" rx="2.5"/></g><g class="f1"><polygon points="52.0,-73.0 54.2,-64.2 63.0,-62.0 54.2,-59.8 52.0,-51.0 49.8,-59.8 41.0,-62.0 49.8,-64.2"/><polygon points="-50.0,42.0 -48.4,48.4 -42.0,50.0 -48.4,51.6 -50.0,58.0 -51.6,51.6 -58.0,50.0 -51.6,48.4"/><polygon points="58.0,30.0 59.2,34.8 64.0,36.0 59.2,37.2 58.0,42.0 56.8,37.2 52.0,36.0 56.8,34.8"/></g>',
    wheel: '<path class="f1" d="M0 0L0.0 -72.0A72 72 0 0 1 50.9 -50.9Z"/><path class="f2" d="M0 0L50.9 -50.9A72 72 0 0 1 72.0 0.0Z"/><path class="f1" d="M0 0L72.0 0.0A72 72 0 0 1 50.9 50.9Z"/><path class="f2" d="M0 0L50.9 50.9A72 72 0 0 1 0.0 72.0Z"/><path class="f1" d="M0 0L0.0 72.0A72 72 0 0 1 -50.9 50.9Z"/><path class="f2" d="M0 0L-50.9 50.9A72 72 0 0 1 -72.0 0.0Z"/><path class="f1" d="M0 0L-72.0 0.0A72 72 0 0 1 -50.9 -50.9Z"/><path class="f2" d="M0 0L-50.9 -50.9A72 72 0 0 1 -0.0 -72.0Z"/><circle class="st" r="72" fill="none" stroke-width="6"/><circle class="f3" cx="66.5" cy="27.6" r="3.2"/><circle class="f3" cx="27.6" cy="66.5" r="3.2"/><circle class="f3" cx="-27.6" cy="66.5" r="3.2"/><circle class="f3" cx="-66.5" cy="27.6" r="3.2"/><circle class="f3" cx="-66.5" cy="-27.6" r="3.2"/><circle class="f3" cx="-27.6" cy="-66.5" r="3.2"/><circle class="f3" cx="27.6" cy="-66.5" r="3.2"/><circle class="f3" cx="66.5" cy="-27.6" r="3.2"/><circle class="f3" r="15"/><circle class="f1" r="7"/><path class="f3" d="M-11 -84H11L0 -58Z"/>',
    flag: '<rect class="f2" x="-42" y="-78" width="7" height="150" rx="3.5"/><g transform="skewY(-5)"><rect class="f1" x="-30" y="-72" width="20" height="20"/><rect class="f3" x="-10" y="-72" width="20" height="20"/><rect class="f1" x="10" y="-72" width="20" height="20"/><rect class="f3" x="30" y="-72" width="20" height="20"/><rect class="f3" x="-30" y="-52" width="20" height="20"/><rect class="f1" x="-10" y="-52" width="20" height="20"/><rect class="f3" x="10" y="-52" width="20" height="20"/><rect class="f1" x="30" y="-52" width="20" height="20"/><rect class="f1" x="-30" y="-32" width="20" height="20"/><rect class="f3" x="-10" y="-32" width="20" height="20"/><rect class="f1" x="10" y="-32" width="20" height="20"/><rect class="f3" x="30" y="-32" width="20" height="20"/></g><ellipse class="f2" cx="-38" cy="74" rx="20" ry="6"/><g class="f1"><polygon points="52.0,-68.0 54.0,-60.0 62.0,-58.0 54.0,-56.0 52.0,-48.0 50.0,-56.0 42.0,-58.0 50.0,-60.0"/><polygon points="60.0,-1.0 61.4,4.6 67.0,6.0 61.4,7.4 60.0,13.0 58.6,7.4 53.0,6.0 58.6,4.6"/><polygon points="48.0,41.0 49.8,48.2 57.0,50.0 49.8,51.8 48.0,59.0 46.2,51.8 39.0,50.0 46.2,48.2"/></g>',
    trophy: '<path class="f1" d="M-34 -60H34V-20C34 10 16 30 0 30C-16 30-34 10-34-20Z"/><path class="sk" d="M-34 -48C-62 -48 -60 -8 -30 -2M34 -48C62 -48 60 -8 30 -2" fill="none" stroke-width="7" stroke-linecap="round"/><rect class="f2" x="-6" y="28" width="12" height="24"/><rect class="f1" x="-28" y="50" width="56" height="15" rx="4"/><g class="f3"><polygon points="0.0,-43.0 3.4,-29.4 17.0,-26.0 3.4,-22.6 0.0,-9.0 -3.4,-22.6 -17.0,-26.0 -3.4,-29.4"/></g><g class="f1"><polygon points="52.0,-71.0 53.8,-63.8 61.0,-62.0 53.8,-60.2 52.0,-53.0 50.2,-60.2 43.0,-62.0 50.2,-63.8"/><polygon points="-54.0,-73.0 -52.6,-67.4 -47.0,-66.0 -52.6,-64.6 -54.0,-59.0 -55.4,-64.6 -61.0,-66.0 -55.4,-67.4"/></g>',
    bonus: '<g transform="translate(-22 -4) rotate(-10) scale(0.92)"><polygon class="f1" points="-36,-80 -30,-73 -24,-80 -18,-73 -12,-80 -6,-73 0,-80 6,-73 12,-80 18,-73 24,-80 30,-73 36,-80 36,80 30,73 24,80 18,73 12,80 6,73 0,80 -6,73 -12,80 -18,73 -24,80 -30,73 -36,80 "/><rect class="f2" x="-30" y="-60" width="60" height="120" rx="6"/><circle class="f3" cx="0" cy="-8" r="20"/><circle class="f1" cx="0" cy="-8" r="12"/><circle class="f3" cx="0" cy="-8" r="5"/><rect class="f3" x="-22" y="26" width="44" height="6" rx="3"/><rect class="f3" x="-14" y="38" width="28" height="5" rx="2.5"/></g><g transform="translate(24 6) rotate(12) scale(0.92)"><polygon class="f1" points="-36,-80 -30,-73 -24,-80 -18,-73 -12,-80 -6,-73 0,-80 6,-73 12,-80 18,-73 24,-80 30,-73 36,-80 36,80 30,73 24,80 18,73 12,80 6,73 0,80 -6,73 -12,80 -18,73 -24,80 -30,73 -36,80 "/><rect class="f2" x="-30" y="-60" width="60" height="120" rx="6"/><circle class="f3" cx="0" cy="-8" r="20"/><circle class="f1" cx="0" cy="-8" r="12"/><circle class="f3" cx="0" cy="-8" r="5"/><rect class="f3" x="-22" y="26" width="44" height="6" rx="3"/><rect class="f3" x="-14" y="38" width="28" height="5" rx="2.5"/></g><circle class="f3" cx="-40" cy="40" r="19"/><path class="sk" d="M-40 31v18M-49 40h18" stroke-width="5" stroke-linecap="round"/><g class="f1"><polygon points="58.0,-71.0 59.8,-63.8 67.0,-62.0 59.8,-60.2 58.0,-53.0 56.2,-60.2 49.0,-62.0 56.2,-63.8"/></g>',
    calm: '<rect class="f3" x="-30" y="-66" width="60" height="84" rx="7" transform="rotate(-26 0 20)"/><rect class="f2" x="-30" y="-66" width="60" height="84" rx="7" transform="rotate(-6 0 20)"/><rect class="f1" x="-30" y="-66" width="60" height="84" rx="7" transform="rotate(16 0 20)"/><circle class="f3" cx="34" cy="46" r="26"/><circle class="sk" cx="34" cy="46" r="26" fill="none" stroke-width="5"/><path class="sk" d="M34 30v16l11 7" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  /** vrai seulement sur son propre profil */
  function onOwn() {
    const r = C && C.Router && C.Router.current(), u = C && C.user; return !!(r && r.name === "pilot" && u && r.params.uid === u.uid);
  }
  /** profil d'un autre pilote, ou déconnexion : le tableau de bord disparaît et le profil reprend sa présentation publique */
  function dress() {
    const own = onOwn(), pg = document.getElementById("public-profile-modal"), box = document.getElementById("pilot-garage"), k = document.getElementById("pilot-kicker");
    if (pg) pg.classList.toggle("is-own", own);
    if (k) { const t = T(own ? "Mon espace" : "Communauté"); if (k.textContent !== t) k.textContent = t; }
    if (box && !own) { box.hidden = true; box.innerHTML = ""; last = ""; }
    return own;
  }
  /** menus de l'accueil : fermés par défaut pour le pilote connecté (sauf choix déjà fait), toujours ouverts pour un visiteur */
  function homeAcc(garage) {
    const A = window.MAAcc; if (!A) return;
    document.querySelectorAll("#page-home details.home-acc[data-acc]").forEach((d) => {
      if (!garage) { A.quiet(d, true); return; }
      let saved = null; try { saved = localStorage.getItem("ma_acc_" + d.dataset.acc); } catch (_) { /* ignoré */ }
      if (saved === null) A.quiet(d, false);
    });
  }
  /** visiteur : deux boutons d'action sous les chiffres du hero (créer un compte, parcourir le catalogue) */
  function visitorCta() {
    const st = document.querySelector("#page-home .hero-stats"); if (!st || document.getElementById("hero-cta")) return;
    const d = document.createElement("div"); d.id = "hero-cta"; d.className = "hero-cta";
    d.innerHTML = `<button type="button" class="cta-btn fill-btn" data-action="open-auth">${T("Créer un compte")}</button><a class="cta-btn btn-ghost" href="#/catalogue">${T("Parcourir le catalogue")}</a>`;
    st.insertAdjacentElement("afterend", d);
  }
  /** compte à rebours jusqu'au prochain pack du jour (minuit, heure de Paris) */
  let cdT = null;
  function nextMidnight() {
    const now = Date.now(), k = G.dayKey(now);
    for (let h = 1; h <= 30; h++) { const t = now + h * 3600000; if (G.dayKey(t) !== k) return G.parisMidnight(G.dayKey(t)); }
    return now + 86400000;
  }
  function countdown(on) {
    if (cdT) { clearInterval(cdT); cdT = null; }
    if (!on) return;
    const end = nextMidnight(), pad = (n) => String(n).padStart(2, "0");
    const tick = () => {
      const el = document.querySelector("[data-gh-cd]"); if (!el) return;
      const d = Math.max(0, end - Date.now()), h = Math.floor(d / 3600000), m = Math.floor(d % 3600000 / 60000), s = Math.floor(d % 60000 / 1000);
      el.textContent = pad(h) + ":" + pad(m) + ":" + pad(s);
      if (d <= 0) { clearInterval(cdT); cdT = null; last = ""; paint(); }
    };
    tick(); cdT = setInterval(tick, 1000);
  }
  /** pilotes suivis : pastilles « en ligne » (présence réciproque, voir js/social/presence.js) */
  let frFor = "";
  async function friends() {
    const box = document.getElementById("gh-friends"); if (!box || !C.user || !C.db) return;
    const me = C.user.uid;
    if (frFor === me && box.dataset.done === "1") return;
    try {
      const f = await C.db.collection("users").doc(me).collection("following").limit(40).get();
      const ids = f.docs.map((d) => d.id).slice(0, 24); if (!ids.length) { frFor = me; box.dataset.done = "1"; return; }
      const rows = await Promise.all(ids.map(async (uid) => {
        let u = {}, pr = null;
        try { const d = await C.db.collection("users").doc(uid).get(); u = d.exists ? d.data() : {}; } catch (_) { /* ignoré */ }
        try { pr = window.MAPresence ? await window.MAPresence.get(uid) : null; } catch (_) { /* ignoré */ }
        return { uid, name: u.username || u.pseudo || "", photo: u.photoURL || u.avatar || "", on: !!(pr && pr.online) };
      }));
      const on = rows.filter((r) => r.on && r.name).slice(0, 8);
      frFor = me; box.dataset.done = "1";
      if (!on.length) return;
      box.innerHTML = `<span class="gh-lab">${T("Amis en ligne")}</span><div class="gh-fr">${on.map((r) => `<a class="gh-av" href="#/pilote/${encodeURIComponent(r.uid)}" title="${C.esc(r.name)}">${r.photo ? `<img src="${C.esc(C.safeUrl(r.photo) || "")}" alt="" data-fallback="avatar">` : `<span>${C.esc(r.name.slice(0, 1).toUpperCase())}</span>`}<i class="gh-dot"></i></a>`).join("")}</div>`;
      box.hidden = false;
    } catch (_) { /* règles non publiées ou hors ligne : on n'affiche rien */ }
  }
  // un seul dessin à la fois : plusieurs paint() qui se chevauchaient (entrée de page, minuterie, intervalle) créaient chacun leur bandeau → doublons
  let painting = false, again = false;
  async function paint() {
    if (painting) { again = true; return; }
    painting = true;
    try { await paint1(); } finally { painting = false; if (again) { again = false; setTimeout(paint, 80); } }
  }
  async function paint1() {
    if (!C) return;
    try { await C.authReady; } catch (_) { /* ignoré */ }
    const own = dress(), root = document.documentElement;
    if (!C.user) { visitorCta(); homeAcc(false); root.classList.remove("ma-garage"); try { localStorage.removeItem("ma_in"); } catch (_) { /* ignoré */ } last = ""; return; }
    try { localStorage.setItem("ma_in", "1"); } catch (_) { /* ignoré */ }
    root.classList.add("ma-garage"); homeAcc(true);
    if (!own) { countdown(false); return; }
    if (!window.MACards || !window.MAGame) return;
    let doc = window.MACards.mine();
    if (!doc) { try { doc = await window.MACards.load(false); } catch (_) { doc = null; } }
    if (!doc) doc = { dust: 0, count: 0, lastPack: "", bonus: 0 };
    if (!C.user) return;   // déconnexion pendant le chargement : on ne dessine rien (sinon « n.user.uid » sur null)
    const me = C.user.uid;
    let st = { xp: 0, days: 0 };
    try { await window.MAGame.loadAll(); st = window.MAGame.statsOf(me); } catch (_) { /* stats indisponibles */ }
    if (!C.user) return;
    const total = (C.cars ? C.cars.length : 0) + (G.CIRCUIT_CARDS ? G.CIRCUIT_CARDS.length : 0) + (G.LIVERIES ? G.LIVERIES.length : 0);
    const day = window.MAGame.day(), canDaily = doc.lastPack !== day, bonus = Number(doc.bonus) || 0;
    const rootEl = document.documentElement, wheelReady = doc.wheelDay !== day, chalReady = rootEl.hasAttribute("data-chal-ready"), badgeReady = rootEl.hasAttribute("data-badge-ready");
    const sig = [me, wheelReady ? 1 : 0, chalReady ? 1 : 0, badgeReady ? 1 : 0, st.xp, st.days, doc.dust, doc.count, doc.lastPack, bonus, total, Math.floor((nextMidnight() - Date.now()) / 60000 / 15)].join("|");
    const box = document.getElementById("pilot-garage"); if (!box || !onOwn()) return;   // page quittée pendant le chargement
    if (sig === last && box.innerHTML) return; last = sig;
    const cta = canDaily ? { k: "pack", ready: 1, lab: T("Pack du jour"), t: T("Ouvrir mon pack du jour"), href: "#/jouer/boutique" }
      : wheelReady ? { k: "wheel", ready: 1, lab: T("Roue du jour"), t: T("Lancer la roue du jour"), href: "#/jouer/cartes" }
      : chalReady ? { k: "flag", ready: 1, lab: T("Défis prêts"), t: T("Récupérer mes défis"), href: "#/jouer/defis" }
      : badgeReady ? { k: "trophy", ready: 1, lab: T("Succès prêts"), t: T("Récupérer mes succès"), href: "#/succes" }
      : bonus > 0 ? { k: "bonus", ready: 1, lab: T("Pack bonus"), t: T("Ouvrir un pack bonus") + " (" + bonus + ")", href: "#/jouer/boutique" }
      : { k: "calm", ready: 0, lab: T("Prochain pack dans") + ' <span data-gh-cd>--:--:--</span>', t: T("Voir ma collection"), href: "#/jouer/collection" };
    const nd = st.days || 0, pct = total ? Math.min(100, Math.round((doc.count / total) * 100)) : 0;
    const left = nextMidnight() - Date.now(), alertTxt = canDaily && left > 0 && left <= 6 * 3600000
      ? T("Plus que") + " " + (left < 3600000 ? Math.max(1, Math.ceil(left / 60000)) + " min" : Math.ceil(left / 3600000) + " h") + " " + T("pour ouvrir ton pack du jour") : "";
    box.innerHTML = `${alertTxt ? `<a class="gh-alert" href="#/jouer/boutique">${alertTxt}</a>` : ""}
      <a class="gh-cta gh-cta2 st-${cta.k}${cta.ready ? " ready" : ""}" href="${cta.href}"><span class="gh-cta-art" aria-hidden="true"><svg viewBox="-105 -105 210 210" focusable="false"><g transform="rotate(-12)">${CTA_ART[cta.k]}</g></svg></span><span class="gh-cta-t"><small>${cta.lab}</small><b>${cta.t}</b></span></a>
      <div class="gh-grid">
        <a class="gh-tile" href="#/jouer/boutique">${artOf("gem")}<span class="gh-lab">${T("Cristaux")}</span><b class="gh-num">${nf(doc.dust)}</b></a>
        <a class="gh-tile" href="#/jouer/cadres">${artOf("fire")}<span class="gh-lab">${T("Série")}</span><b class="gh-num">${nf(nd)}<i>${T(nd > 1 ? "jours" : "jour")}</i></b></a>
        <a class="gh-tile" href="#/jouer/collection">${artOf("cards")}<span class="gh-lab">${T("Collection")}</span><b class="gh-num">${pct}<i>%</i></b><small>${nf(doc.count)} / ${nf(total)}</small></a>
        <a class="gh-tile gh-chal-link" href="#/jouer/defis">${artOf("flag")}<span class="gh-lab">${T("Défi du jour")}</span><b class="gh-num gh-txt">${T("Relève le défi")}</b></a>
      </div>
      <div class="gh-links"><a href="#/campagne">${chipOf("camp")}<span>${T("Histoire")}</span></a><a href="#/jouer/minijeux">${chipOf("bat")}<span>${T("Bataille")}</span></a><a class="gh-chal-link" href="#/jouer/defis">${chipOf("def")}<span>${T("Défis")}</span></a><a href="#/jouer/communautaires">${chipOf("com")}<span>${T("Membres")}</span></a><a href="#/jouer/echanges">${chipOf("ech")}<span>${T("Échanges")}</span></a></div>`;
    if (!document.getElementById("gh-friends")) box.insertAdjacentHTML("beforeend", '<div class="gh-friends" id="gh-friends" hidden></div>');
    box.hidden = false;
    countdown(cta.k === "calm");
    friends();
  }
  /** « À la une » : titre de la dernière nouveauté publiée */
  function latestNews() {
    const t = document.getElementById("hn-latest-t"); if (!t) return;
    try {
      const seed = (window.MA_NEWS_SEED || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      const ti = seed && seed.fr && seed.fr.title; if (ti) t.textContent = (T("Dernière nouveauté")) + " : " + ti;
    } catch (_) { /* libellé par défaut */ }
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("home", { enter: () => { setTimeout(paint, 50); latestNews(); } });
    ctx.Router.register("pilot", { enter: () => { last = ""; dress(); setTimeout(paint, 30); } });
    document.addEventListener("ma:auth", () => setTimeout(paint, 60));
    latestNews();
    // accueil visiteur : un clic sur une suggestion lance la recherche du catalogue
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-hsq]"), i = document.getElementById("global-search-input"); if (!b || !i) return;
      i.value = b.dataset.hsq; i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    setTimeout(paint, 1500);
    setInterval(() => { if (!document.hidden && onOwn()) paint(); }, 4000);
    // défis ou succès à récupérer : le bouton change tout de suite, sans attendre la minuterie
    try { new MutationObserver(() => { if (onOwn()) paint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-chal-ready", "data-badge-ready"] }); } catch (_) { /* ignoré */ }
  });
})();

/** écran de chargement : retiré dès que le catalogue et la connexion sont prêts (ou après 8 s au plus) */
(function () {
  "use strict";
  const el = () => document.getElementById("boot-splash");
  let gone = false, t0 = Date.now();
  function hide() {
    if (gone) return; gone = true; const e = el(); if (!e) return;
    const min = document.documentElement.classList.contains("splash-ran") ? 600 : 1700;   // le tracé du logo dure ~1,6 s
    const wait = Math.max(0, min - (Date.now() - t0));
    setTimeout(() => { e.classList.add("out"); setTimeout(() => e.remove(), 520); }, wait);
  }
  setTimeout(hide, 8000);
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    Promise.all([ctx.authReady, ctx.catReady]).then(() => setTimeout(hide, 250), hide);
  });
})();
