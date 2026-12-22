/**
 * MOTORAUTO — cadres et titres à PALIERS : série de connexion, jours sur le site, packs ouverts, campagne,
 * défis relevés, échanges. Chaque famille a plusieurs niveaux (I, II, III…), un cadre et un titre par niveau.
 * Purement décoratif et calculé dans le navigateur d'après tes compteurs (comme les cadres de niveau) : aucune donnée
 * serveur en plus. Les cadres/titres sont ajoutés à MAGameCore.FRAMES / TITLES pour être dessinés partout.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  if (!G || !G.FRAMES || !G.TITLES) return;
  const num = (x) => Number(x) || 0;
  const mineDoc = () => (window.MACards && window.MACards.mine && window.MACards.mine()) || null;
  const stats = (uid) => { try { return window.MAGame.statsOf(uid); } catch (_) { return {}; } };

  /** épreuves de campagne réussies (au moins 1 étoile) : la progression est gardée dans le navigateur et synchronisée */
  function campaignDone() {
    try { const o = JSON.parse(localStorage.getItem("ma.campaign.v1") || "{}"); return Object.keys(o).filter((k) => num(o[k]) > 0).length; } catch (_) { return 0; }
  }
  function siteDays() {
    try {
      const u = window.firebase && window.firebase.auth && window.firebase.auth().currentUser, t = u && u.metadata && Date.parse(u.metadata.creationTime);
      return t ? Math.max(0, Math.floor((Date.now() - t) / 86400000)) : 0;
    } catch (_) { return 0; }
  }
  const FAMS = {
    streak: { cat: "Série de connexion", unit: "jours d'affilée", ask: (n) => `Visiter le site ${n} jours d'affilée (ton record compte ; un gel de série protège ta série)`, val: (uid) => num(stats(uid).best),
      lv: [[14, "Deux semaines", "Fidèle de quinzaine"], [60, "Deux mois", "Pilier du site"], [200, "Marathonien", "Marathonien du site"], [365, "Une année entière", "Abonné à l'année"]] },
    days: { cat: "Jours sur le site", unit: "jours", ask: (n) => `Avoir un compte depuis ${n} jours`, val: () => siteDays(),
      lv: [[7, "Première semaine", "Nouveau venu"], [30, "Premier mois", "Habitué du garage"], [90, "Trois mois", "Pilote de la maison"], [180, "Six mois", "Vieux routier"], [365, "Un an", "Pionnier"]] },
    open: { cat: "Packs ouverts", unit: "packs ouverts", ask: (n) => `Ouvrir ${n} packs`, val: (uid, d) => num(d && d.opened) || num(stats(uid).opened),
      lv: [[50, "Déballeur", "Déballeur de packs"], [250, "Paquet cadeau", "Chasseur de boosters"], [750, "Pluie de packs", "Maître des boosters"], [1500, "Montagne de packs", "Roi du booster"]] },
    camp: { cat: "Campagne", unit: "épreuves réussies", ask: (n) => `Réussir ${n} épreuves de l'Histoire (1 étoile ou plus)`, val: () => campaignDone(),
      lv: [[10, "Premiers pas", "Aventurier"], [40, "Voyageur", "Voyageur de l'Histoire"], [100, "Explorateur", "Explorateur"], [200, "Conquérant", "Conquérant"], [400, "Légende de l'Histoire", "Légende de l'Histoire"]] },
    chal: { cat: "Défis", unit: "défis relevés", ask: (n) => `Relever ${n} défis (jour, semaine ou saison)`, val: (uid, d) => num(d && d.chal) || num(stats(uid).chal),
      lv: [[5, "Relève-défi", "Relève-défi"], [25, "Habitué des défis", "Chasseur de défis"], [75, "Collectionneur de défis", "Champion des défis"], [200, "Sans limites", "Légende des défis"]] },
    trade: { cat: "Échanges", unit: "échanges", ask: (n) => `Réaliser ${n} échanges de cartes`, val: (uid, d) => num(d && d.trades) || num(stats(uid).trades),
      lv: [[5, "Troqueur", "Troqueur"], [25, "Négociateur", "Négociateur"], [100, "Grand marchand", "Grand marchand"]] }
  };
  const PAL = [["#c58a4a", "#fde6c3"], ["#cfd6df", "#8794a6"], ["#f4c542", "#fff2b0"], ["#7dd3fc", "#e0f2fe"], ["#c084fc", "#f0abfc"]];
  const FX = ["dot", "dash", "duo", "tri", "swap"], ROM = ["I", "II", "III", "IV", "V"];
  const FCOL = { streak: 1, days: 0, open: 2, camp: 3, chal: 4, trade: 1 };

  Object.keys(FAMS).forEach((fam) => {
    const F = FAMS[fam], n = F.lv.length;
    F.lv.forEach((l, i) => {
      const k = n > 1 ? Math.round((i * 4) / (n - 1)) : 2, p = PAL[(k + (FCOL[fam] || 0)) % 5];
      const id = "m_" + fam + l[0];
      G.FRAMES[id] = { name: l[1], src: "mile", fam, v: l[0], color: p[0], c2: p[1], fx: FX[k], lvl: i + 1 };
      G.TITLES["m_" + fam + l[0]] = { name: l[2], src: "mile", fam, v: l[0], lvl: i + 1 };
    });
  });

  window.MAMiles = {
    fams: FAMS, roman: (i) => ROM[i - 1] || String(i),
    val: (fam, uid, doc) => { const F = FAMS[fam]; return F ? F.val(uid, doc || mineDoc()) : 0; },
    ask: (fam, n) => FAMS[fam].ask(n), unit: (fam) => FAMS[fam].unit, cat: (fam) => FAMS[fam].cat
  };
})();
