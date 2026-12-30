/**
 * MOTORAUTO PRO — éditeur de fiches, chargé à la demande (groupe « proed ») : onglet Administration › PRO, et dans la page PRO.
 * Un abonné PRO ouvre le même éditeur, réduit à l'écriture : ses fiches partent dans pro_proposals (en attente) et ne sont jamais publiées toutes seules.
 * Cinq sections, de la plus utilisée à la moins utilisée :
 *   Fiches          choisir une voiture → « Nouvelle fiche » (toucher la pièce, remplir, publier) ou « Coller plusieurs fiches » (texte → fiches)
 *   Propositions    fiches envoyées par les abonnés : publier telles quelles, modifier puis publier, ou refuser avec un mot
 *   À publier       tous les brouillons (toutes voitures confondues), à publier en un clic
 *   Accès offerts   offrir, prolonger ou retirer l'accès PRO d'un pilote, autant de fois que voulu (collection pro_grants)
 *   Catégories      ajouter / renommer / supprimer / réordonner les catégories et sous-catégories, sans toucher au code
 *   Réglages        inscriptions ouvertes, paiement réel, prix, durée de l'essai
 * Chaque fiche est un brouillon ou publiée (l'ancien statut « relu » reste lu et se publie comme un brouillon) ; seules les « publiées » sont visibles des abonnés.
 * L'écriture est réservée aux administrateurs par les règles Firestore (pro_config, pro_mods, pro_grants) : cette interface n'est qu'une commodité.
 * Aucun contenu technique n'est fourni par le code : tout est saisi ici par l'équipe.
 */
(function () {
  "use strict";
  let C = null, view = "fiches", all = [], carId = "", form = null, prev = new Set(), copyFor = "", catsDraft = null, busy = false;
  let users = null, grants = [], subs = [], pickUid = "", pickName = "", accessLoaded = false, accessErr = false;
  let paste = null;   // texte collé à transformer en fiches ({ txt }), null = fermé
  let props = [], propsErr = false, refFor = "", allFor = "";   // propositions en attente (administrateurs) ; compte pour lequel « all » a été lu
  const member = () => !C.isAdmin, modsCol = () => C.db.collection(member() ? "pro_proposals" : "pro_mods");
  const FKEY = "ma_pro_form_v1", CKEY = "ma_pro_chain", FOREVER = Date.UTC(2100, 0, 1);
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const $ = (id) => document.getElementById(id);
  /** zone d'affichage : l'éditeur intégré à la page PRO quand il est ouvert depuis elle, sinon l'onglet Administration › PRO */
  const rootEl = () => { const e = $("pro-editor"); return e && e.dataset.on === "1" ? e : $("admin-pro"); };
  const esc = (s) => C.esc(String(s == null ? "" : s));
  const LEVELS = window.MA_PRO_LEVELS || [];
  const cats = () => (window.MAPro ? window.MAPro.cats() : window.MA_PRO_DEFAULT_CATS || []);
  const carName = (c) => (c.brand + " " + c.model).trim();
  const who = () => (C.profile && C.profile.username) || ((C.user && C.user.email) || "admin").split("@")[0];
  const slug = (s) => C.normalize(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "x";
  const uniq = (base, taken) => { let id = base, n = 2; while (taken.has(id)) id = base + "-" + n++; return id; };
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : Number(t) || 0);
  const fmt = (v) => { const t = tsMs(v); if (!t) return "—"; if (t >= FOREVER - 864e5) return "sans limite"; try { return new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); } catch (_) { return new Date(t).toISOString().slice(0, 10); } };
  const plural = (n, a, b) => n + " " + (n > 1 ? b : a);
  const LS = { get() { try { return JSON.parse(localStorage.getItem(FKEY) || "null"); } catch (_) { return null; } }, set(v) { try { localStorage.setItem(FKEY, JSON.stringify(v)); } catch (_) { /* ignoré */ } }, del() { try { localStorage.removeItem(FKEY); } catch (_) { /* ignoré */ } } };
  const addMonths = (t, n) => { const d = new Date(t); d.setMonth(d.getMonth() + n); return d.getTime(); };
  const toTs = (ms) => { try { return window.MAFB.firebase.firestore.Timestamp.fromMillis(ms); } catch (_) { return new Date(ms); } };
  const FIELDS = ["description", "gain", "difficulty", "cost", "compat", "risks", "homolog"];
  const LABEL = { description: "description", gain: "gain / effet", difficulty: "difficulté", cost: "coût", compat: "compatibilité", risks: "risques", homolog: "homologation" };

  // ------------------------------------------------------------ silhouette (Peugeot 306 3 portes, profil) avec repères cliquables
  // Une seule forme : elle prend la couleur du thème (--color-ink) ; les vitres sont des trous, on voit le fond de la carte à travers.
  const CAR_D = "M569.7 19.7L571.7 21.7L600.0 37.7L620.0 51.0L652.3 75.0L613.3 45.3L571.0 19.3ZM305.7 11.3L300.3 10.3L290.7 14.7L220.7 55.3L179.7 81.3L239.7 45.0L298.0 12.3ZM679.0 141.0L677.0 136.3L669.0 136.3L670.0 135.0L670.7 126.3L670.0 102.0L666.7 90.3L663.3 85.3L654.3 76.7L643.7 73.7L600.0 42.3L568.0 21.3L570.0 10.3L568.7 9.7L531.0 5.0L480.3 1.7L450.0 0.7L384.7 0.7L332.7 3.3L319.0 5.0L303.0 9.3L309.7 10.0L274.3 31.0L244.3 51.7L210.0 77.7L200.7 82.0L188.7 84.3L178.7 84.0L171.7 81.7L156.0 83.0L84.7 96.3L27.3 110.0L21.7 113.3L15.0 121.3L10.7 134.0L10.7 146.7L3.0 148.3L1.3 150.3L0.7 154.7L3.3 164.7L1.7 153.3L2.3 150.3L4.0 148.7L71.3 148.7L63.7 162.0L73.7 148.3L84.7 139.3L98.7 133.0L115.0 130.7L132.7 131.7L146.7 136.0L160.0 144.3L167.0 151.0L173.0 159.7L167.3 150.0L167.7 148.3L544.0 141.7L544.3 142.7L538.3 148.3L537.0 155.0L533.7 161.3L543.7 149.0L557.7 139.7L571.0 135.0L587.7 133.0L603.3 135.3L613.3 139.0L626.7 148.3L636.7 161.0L630.0 150.7L621.7 143.0L624.3 140.7L629.3 139.7L676.7 137.3L678.0 140.0L677.0 153.0L678.7 148.3ZM180.3 138.7L191.0 138.0L181.3 138.7L181.0 142.3L191.7 142.3L190.7 143.3L181.0 143.3ZM409.7 122.0L411.0 123.0L410.0 124.7L408.7 124.0ZM407.0 122.7L408.0 121.7L408.0 124.0L410.3 125.0L411.7 123.0L410.3 121.7L408.0 121.7L410.7 121.0L412.3 122.3L412.3 124.7L409.3 126.0L407.0 124.3ZM46.0 119.0L46.0 121.3L30.0 138.3L23.7 140.3L11.3 141.0L10.3 140.0L10.7 135.7L14.0 125.0L18.3 119.3L28.7 117.7L44.3 117.7ZM41.3 110.3L44.7 109.7L43.3 110.7ZM63.7 106.0L60.0 107.3L55.7 107.3ZM651.7 112.3L627.7 114.0L198.3 125.0L180.7 126.3L146.7 134.3L133.7 130.3L120.7 129.0L111.3 129.3L87.0 132.7L37.7 133.3L47.0 124.7L148.7 118.7L240.7 114.7L389.3 111.0L390.7 115.7L392.7 117.0L413.0 117.0L416.0 115.0L416.3 112.7L416.3 114.3L413.7 116.3L393.0 116.7L390.7 115.3L389.7 111.3L576.0 107.0L644.0 103.7ZM647.3 103.7L668.7 104.0L670.3 109.0L670.3 118.3L668.3 119.7L661.0 119.0L654.0 112.3ZM640.7 91.7L644.7 89.7L661.0 89.7L665.3 90.7L667.0 92.7L669.3 103.3L668.7 104.0L647.0 102.7L640.7 94.7ZM355.0 89.0L303.3 91.3L246.7 92.3L332.3 89.0ZM571.3 78.7L573.7 80.7L573.0 81.0ZM597.0 75.0L596.7 76.0L570.7 75.7L571.3 78.7L570.0 76.7L570.3 75.0ZM569.0 73.3L569.7 66.7L595.7 67.0L595.3 68.0L570.3 67.7L570.0 75.0ZM249.3 60.7L247.3 62.0L248.0 63.7L243.3 63.3ZM577.0 59.7L573.3 61.3L576.0 59.3ZM418.0 7.7L452.3 7.7L482.0 9.3L496.7 12.3L506.7 17.0L523.3 29.3L537.0 41.7L540.3 47.0L543.7 59.3L543.7 67.3L542.3 71.7L537.7 76.7L520.3 80.0L422.7 84.3ZM414.7 8.0L416.0 63.7L415.7 79.7L414.7 84.3L262.0 89.3L226.7 91.7L222.7 91.0L220.0 89.0L220.3 88.0L224.3 90.7L243.7 90.0L245.0 85.3L250.0 83.3L250.3 73.7L249.3 68.3L250.3 68.0L253.7 56.7L280.7 36.7L300.3 24.0L320.3 14.0L332.3 11.0L388.7 7.7Z";
  /** position (viewBox 680 × 170) du repère de chaque catégorie de départ ; une catégorie ajoutée à la main est recalée depuis son repère 400 × 200 */
  const PIN = { "freinages": [118, 148], "chassis": [330, 134], "suspensions": [160, 122], "liaison-au-sol": [588, 150], "aerodynamisme": [600, 48], "refroidissement": [34, 118], "moteur": [100, 95], "echappement": [645, 128], "boite-de-vitesses": [250, 112], "allegement": [480, 100] };
  function carSvg(list) {
    const clamp = (v, a, b) => Math.round(Math.max(a, Math.min(b, v)));
    const pos = (c) => PIN[c.id] || [clamp(118 + (c.pin[0] - 104) * 2.448, 20, 660), clamp(150 + (c.pin[1] - 150) * 1.1, 20, 150)];
    const pins = list.map((c, i) => { if (!c.pin) return ""; const p = pos(c); return `<g class="mpa-pin${form && c.id === form.cat ? " on" : ""}" role="button" tabindex="0" data-pa-cat="${esc(c.id)}" aria-label="${esc(c.label)}"><circle cx="${p[0]}" cy="${p[1]}" r="15"/><text x="${p[0]}" y="${p[1]}">${i + 1}</text><title>${esc(c.label)}</title></g>`; }).join("");
    return `<svg class="mpa-svg" viewBox="0 0 680 170" role="img" aria-label="Silhouette d'automobile : touche un repère pour choisir une catégorie">
      <path class="car-body" fill-rule="evenodd" d="${CAR_D}"/>${pins}</svg>`;
  }

  // ------------------------------------------------------------ données
  async function loadAll() {
    allFor = (C.user ? C.user.uid : "") + member();
    if (member()) { try { all = (await modsCol().where("uid", "==", C.user.uid).limit(300).get()).docs.map((d) => Object.assign({ id: d.id }, d.data())); } catch (_) { all = []; C.toast(T("Lecture impossible pour le moment."), "err"); } return; }
    try { all = (await C.db.collection("pro_mods").limit(2000).get()).docs.map((d) => Object.assign({ id: d.id }, d.data())); }
    catch (e) { all = []; C.toast("Lecture impossible : publie le fichier firestore.rules complet.", "err"); }
  }
  async function loadProps() {
    if (member()) return; try { props = (await C.db.collection("pro_proposals").where("status", "==", "pending").limit(200).get()).docs.map((d) => Object.assign({ id: d.id }, d.data())).sort((a, b) => tsMs(a.updatedAt) - tsMs(b.updatedAt)); propsErr = false; } catch (_) { props = []; propsErr = true; }
    todo();
  }
  /** le nombre de propositions, là où il est affiché (page PRO, ligne PRO du menu) */
  const todo = () => { document.body.dataset.proTodo = String(props.length); document.dispatchEvent(new CustomEvent("ma:pro-todo", { detail: { count: props.length } })); };
  async function refresh(id) { try { document.dispatchEvent(new CustomEvent("ma:pro-changed")); } catch (_) { /* ignoré */ } const s = await modsCol().doc(id).get(); const i = all.findIndex((x) => x.id === id); if (!s.exists) { if (i >= 0) all.splice(i, 1); return; } const m = Object.assign({ id }, s.data()); if (i >= 0) all[i] = m; else all.push(m); }
  const carMods = () => all.filter((m) => m.carId === carId);
  const nameOfCar = (id) => { const c = C.carsById.get(id); return c ? carName(c) : id; };
  async function loadAccess(force) {
    if (accessLoaded && !force) return;
    const usersQ = () => C.db.collection("users").limit(500).get();
    const [u, g, s] = await Promise.all([
      (window.MAAdminCache ? window.MAAdminCache.get("users", usersQ, 60000) : usersQ()).catch(() => null),
      C.db.collection("pro_grants").limit(500).get().catch(() => null),
      C.db.collection("pro_subs").limit(300).get().catch(() => null)
    ]);
    users = u ? u.docs.map((d) => ({ uid: d.id, name: String((d.data() || {}).username || "") })) : [];
    accessErr = !g;
    grants = g ? g.docs.map((d) => Object.assign({ uid: d.id }, d.data())) : [];
    subs = s ? s.docs.map((d) => Object.assign({ uid: d.id }, d.data())) : [];
    accessLoaded = true;
  }
  const nameOf = (uid) => { const u = (users || []).find((x) => x.uid === uid); if (u && u.name) return u.name; const g = grants.find((x) => x.uid === uid); return (g && g.userName) || "Pilote " + uid.slice(0, 5); };

  // ------------------------------------------------------------ rendu : barre des sections
  const VIEWS = [["fiches", "Fiches"], ["props", "Propositions"], ["review", "À publier"], ["access", "Accès offerts"], ["cats", "Catégories"], ["cfg", "Réglages"]];
  function tabsHtml() {
    if (member()) return "";
    const n = all.filter((m) => m.status !== "published").length;
    const top = C.MA.rankHero ? `<div class="mpa-head">${C.MA.rankHero({ small: "Fiches PRO", big: String(all.length - n), text: n ? `${n} à relire ou à publier.` : "Tout est publié.", art: "moteurs" })}</div>` : "";
    return top + `<nav class="mpa-tabs" role="tablist" aria-label="Sections PRO">${VIEWS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${view === k}" class="mpa-tab${view === k ? " on" : ""}" data-pa-view="${k}">${l}${k === "review" && n ? ` <b class="mpa-n">${n}</b>` : k === "props" && props.length ? ` <b class="mpa-n hot">${props.length}</b>` : ""}</button>`).join("")}</nav>`;
  }

  // ------------------------------------------------------------ section Fiches
  function recentCars() {
    const seen = new Set(), out = [];
    all.slice().sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt)).forEach((m) => { if (!seen.has(m.carId) && C.carsById.get(m.carId) && out.length < 8) { seen.add(m.carId); out.push(m.carId); } });
    return out;
  }
  const catOf = (id) => cats().find((c) => c.id === id);
  const subLabel = (m) => { const c = catOf(m.cat), s = c && (c.subs || []).find((x) => x.id === m.sub); return s ? s.label : ""; };
  function fichesHtml() {
    const rc = recentCars(), car = carId && (C.carsById.get(carId) || carPool().find((c) => c.id === carId));
    if (car && form) return formHtml(car);
    if (car && paste) return pasteHtml(car);
    return `<div class="input-stack"><label for="pa-q">Voiture</label><input id="pa-q" type="search" autocomplete="off" placeholder="Marque ou modèle…" value="${car ? esc(carName(car)) : ""}"><div id="pa-res" class="mp-res" role="listbox"></div></div>
      ${rc.length ? `<div class="mpa-chips">${rc.map((id) => `<button type="button" class="mpa-chip${id === carId ? " on" : ""}" data-pa-car="${esc(id)}">${esc(nameOfCar(id))}<em>${all.filter((m) => m.carId === id).length}</em></button>`).join("")}</div>` : ""}
      ${car ? carBody() : member() ? mineHtml() : `<div class="empty-note">Choisis une voiture pour écrire ses fiches.</div>`}`;
  }
  /** abonné : toutes ses propositions, les plus récentes d'abord */
  function mineHtml() {
    if (!all.length) return `<div class="empty-note">${T("Choisis une voiture, écris une fiche et envoie-la : l'équipe la relit avant de la publier.")}</div>`;
    return `<section class="mpa-subgrp"><h4>${T("Mes propositions")} <small>${all.length}</small></h4>${all.slice().sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt)).map((m) => itemHtml(m, true)).join("")}</section>`;
  }
  /** abonné : ce qui existe déjà pour cette voiture, pour ne pas proposer deux fois la même chose */
  async function existing() {
    const id = carId; try { const l = await window.MAPro.fetchMods(id), b = $("pa-exist"); if (b && carId === id && l.length) b.innerHTML = `<small>${T("Déjà publié pour cette voiture :")}</small> <span data-no-i18n>${esc(l.map((m) => m.title).slice(0, 30).join(", "))}</span>`; } catch (_) { /* facultatif */ }
  }
  function carBody() {
    const mods = carMods().sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.title).localeCompare(String(b.title), "fr")), wait = mods.filter((m) => m.status !== "published" && String(m.description || "").trim());
    const known = new Set(cats().map((c) => c.id)), groups = cats().map((c) => [c.label, mods.filter((m) => m.cat === c.id)]).concat([["Autres", mods.filter((m) => !known.has(m.cat))]]).filter((g) => g[1].length);
    return `<div class="mpa-new"><button type="button" class="cta-btn fill-btn" data-pa="new">Nouvelle fiche</button><button type="button" class="cta-btn btn-ghost" data-pa="paste">Coller plusieurs fiches</button></div>
      ${member() ? `<p class="mpa-hint" id="pa-exist"></p>` : ""}${!member() && wait.length > 1 ? `<button type="button" class="cta-btn btn-ghost" data-pa="pub-all">Publier les ${wait.length} brouillons de cette voiture</button>` : ""}
      ${groups.map((g) => `<section class="mpa-subgrp"><h4>${esc(g[0])} <small>${g[1].length}</small></h4>${g[1].map((m) => itemHtml(m, false)).join("")}</section>`).join("") || (member() ? "" : `<div class="empty-note">Aucune fiche pour cette voiture. Touche « Nouvelle fiche » pour écrire la première.</div>`)}`;
  }
  // ------------------------------------------------------------ propositions des abonnés
  const PST = { pending: ["draft", "En attente"], accepted: ["published", "Acceptée"], refused: ["refused", "Refusée"] };
  function mineItem(m, withCar) {
    const c = catOf(m.cat), s = PST[m.status] || PST.pending, open = m.status !== "accepted";
    return `<article class="mpa-item"><div class="mpa-ihead"><h4 data-no-i18n>${esc(m.title)}</h4><span class="mp-status mp-${s[0]}">${T(s[1])}</span></div><small data-no-i18n>${esc([withCar ? nameOfCar(m.carId) : "", c ? c.label : m.cat, subLabel(m)].filter(Boolean).join(" · "))}</small>
      ${m.status === "refused" ? `<p class="mpa-why"><b>${T("Réponse de l'équipe :")}</b> <span data-no-i18n>${esc(m.note || "—")}</span></p>` : ""}
      ${open ? `<div class="mpa-row"><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-open="${esc(m.id)}">${T(m.status === "refused" ? "Corriger et renvoyer" : "Modifier")}</button><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-rm="${esc(m.id)}">${T("Supprimer")}</button></div>` : ""}</article>`;
  }
  function propHtml(m) {
    const c = catOf(m.cat), op = prev.has(m.id);
    return `<article class="mpa-item"><div class="mpa-ihead"><h4>${esc(m.title)}</h4><small>${esc(fmt(m.updatedAt))}</small></div><small>${esc([nameOfCar(m.carId), c ? c.label : m.cat, subLabel(m)].filter(Boolean).join(" · "))}</small>
      <small>Proposée par <a class="link-more" href="#/pilote/${encodeURIComponent(m.uid)}">${esc(m.name || "Pilote")}</a></small>
      ${window.MAPro ? `<div class="mpa-prev"${op ? "" : " hidden"}>${window.MAPro.modHtml(Object.assign({}, m, { status: "published" }), subLabel(m)).replace(/<button[^>]*data-mp-edit[\s\S]*?<\/button>/, "").replace(/<span class="mp-status[\s\S]*?<\/span>/, "")}</div>` : ""}
      <div class="mpa-row"><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-prev="${esc(m.id)}" aria-expanded="${op}">${op ? "Replier" : "Lire"}</button><button type="button" class="cta-btn fill-btn compact-btn" data-pa-ok="${esc(m.id)}">Publier</button><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-fix="${esc(m.id)}">Modifier</button><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-no="${esc(m.id)}" aria-expanded="${refFor === m.id}">Refuser</button></div>
      ${refFor === m.id ? `<div class="mpa-copy"><label for="pa-why">Pourquoi ? (envoyé au pilote, facultatif)</label><textarea id="pa-why" rows="2" maxlength="300" placeholder="Ex. : il manque le coût et la compatibilité"></textarea><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-nook="${esc(m.id)}">Confirmer le refus</button></div>` : ""}</article>`;
  }
  const propsHtml = () => (propsErr ? `<div class="empty-note">Lecture impossible : publie le fichier firestore.rules complet.</div>` : props.length ? `<div class="mpa-list">${props.map(propHtml).join("")}</div>` : `<div class="empty-note">Aucune proposition en attente.</div>`);
  /** répond à une proposition ; les fiches créées partent dans le même lot : tout passe ou rien */
  async function answer(m, status, docs, note) {
    const batch = C.db.batch(), now = C.FieldValue.serverTimestamp(), made = [];
    (docs || []).forEach((d) => { const ref = C.db.collection("pro_mods").doc(); batch.set(ref, Object.assign({}, d, { createdAt: now, updatedAt: now })); made.push(Object.assign({ id: ref.id }, d, { updatedAt: Date.now() })); });
    batch.update(C.db.collection("pro_proposals").doc(m.id), { status, note: String(note || "").slice(0, 300), reviewedBy: C.user.uid, updatedAt: now }); await batch.commit();
    all = all.concat(made); props = props.filter((x) => x.id !== m.id); refFor = ""; todo(); if (made.length) changed(); document.dispatchEvent(new CustomEvent("ma:admin-refresh"));
    const live = made.some((d) => d.status === "published"), title = "« " + String(m.title).slice(0, 50) + " »";
    try { C.MA.notif.send(m.uid, { type: "suggestion", from: "MOTORAUTO", text: status === "refused" ? "Fiche PRO " + title + " non retenue" + (note ? " : " + note : ".") : "Fiche PRO " + title + (live ? " publiée, merci !" : " retenue, bientôt en ligne."), link: "index.html#/pro" }, "pro_" + m.id); } catch (_) { /* facultatif */ }
  }
  async function propPublish(id) {
    const m = props.find((x) => x.id === id); if (!m || busy) return; busy = true;
    try { await answer(m, "accepted", [toDoc(m, m.carId, "published", { author: m.uid, authorName: String(m.name || "").slice(0, 60) })]); C.toast("Fiche publiée, le pilote est prévenu.", "ok"); } catch (e) { C.toast(refused(e), "err"); }
    busy = false; render();
  }
  async function propRefuse(id) {
    const m = props.find((x) => x.id === id), t = $("pa-why"); if (!m || busy) return; busy = true;
    try { await answer(m, "refused", [], t ? t.value.trim() : ""); C.toast("Proposition refusée, le pilote est prévenu.", "ok"); } catch (e) { C.toast(refused(e), "err"); }
    busy = false; render();
  }
  function propFix(id) { const m = props.find((x) => x.id === id); if (!m) return; view = "fiches"; carId = m.carId; paste = null; form = Object.assign(blank(), m, { id: "", status: "draft", prop: m }); const v = engines().get(m.engineKey); form.engineLabel = v ? v.label : ""; render(); toForm(); }
  function itemHtml(m, withCar) {
    if (member()) return mineItem(m, withCar);
    const pub = m.status === "published", c = catOf(m.cat), sub = subLabel(m), where = withCar ? [nameOfCar(m.carId), c ? c.label : m.cat, sub] : [sub, m.authorName ? "par " + m.authorName : ""];
    return `<article class="mpa-item" id="pa-it-${esc(m.id)}"><div class="mpa-ihead"><h4>${esc(m.title)}</h4><span class="mp-status mp-${pub ? "published" : "draft"}">${pub ? "Publiée" : "Brouillon"}</span></div>
      <small>${esc(where.filter(Boolean).join(" · "))}</small>
      <div class="mpa-row">${pub ? "" : `<button type="button" class="cta-btn fill-btn compact-btn" data-pa-set="${esc(m.id)}" data-st="published">Publier</button>`}<button type="button" class="cta-btn btn-ghost compact-btn" data-pa-open="${esc(m.id)}">Modifier</button><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-prev="${esc(m.id)}" aria-expanded="${prev.has(m.id)}">${prev.has(m.id) ? "Fermer" : "Plus"}</button></div>
      ${prev.has(m.id) ? `<div class="mpa-more"><div class="mpa-row"><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-copy="${esc(m.id)}">Copier vers une autre voiture</button><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-dup="${esc(m.id)}">Dupliquer</button>${pub ? `<button type="button" class="cta-btn btn-ghost compact-btn" data-pa-set="${esc(m.id)}" data-st="draft">Dépublier</button>` : ""}</div>
      ${copyFor === m.id ? `<div class="mpa-copy"><label for="pa-copyq">Copier vers quelle voiture ?</label><input id="pa-copyq" type="search" autocomplete="off" placeholder="Marque ou modèle…"><div id="pa-copyres" class="mp-res" role="listbox"></div><small class="lap-meta">La copie arrive en brouillon.</small></div>` : ""}
      ${window.MAPro ? `<div class="mpa-prev"><small class="lap-meta">Ce que voit un abonné :</small>${window.MAPro.modHtml(m, sub).replace(/<button[^>]*data-mp-edit[\s\S]*?<\/button>/, "")}</div>` : ""}</div>` : ""}</article>`;
  }

  // ---- formulaire d'une fiche : tout sur un écran, l'essentiel visible, le reste replié
  /** autres voitures de la même famille (même marque, même premier mot du modèle) : proposées pour y mettre la même fiche */
  function family() {
    const car = C.carsById.get(carId); if (!car) return [];
    const key = (c) => C.normalize(c.brand + " " + String(c.model).trim().split(/\s+/)[0]), k = key(car);
    return carPool().filter((c) => c.id !== carId && key(c) === k).slice(0, 8);
  }
  function reuse(f) {
    if (f.id || !f.cat || String(f.description || "").trim()) return [];
    const seen = new Set(), same = all.filter((m) => m.carId !== carId && m.cat === f.cat && (!f.sub || m.sub === f.sub) && String(m.description || "").trim());
    return same.sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt)).filter((m) => { const k = C.normalize(m.title); return !seen.has(k) && seen.add(k); }).slice(0, 4);
  }
  function formHtml(car) {
    const f = form, cat = catOf(f.cat), adv = ["compat", "risks", "homolog"].some((k) => String(f[k] || "").trim());
    const pick = (attr, v, on, l) => `<button type="button" class="mpa-chip${on ? " on" : ""}" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`;
    const area = (k, l, rows, max, ph) => `<div class="input-stack"><label for="pa-${k}">${l}</label><textarea id="pa-${k}" data-pa-f="${k}" rows="${rows}" maxlength="${max}" placeholder="${ph}">${esc(f[k])}</textarea></div>`;
    const re = reuse(f), extra = f.extra || [], fam = f.id ? [] : family().filter((c) => !extra.includes(c.id));
    let chain = false; try { chain = localStorage.getItem(CKEY) === "1"; } catch (_) { /* ignoré */ }
    return `<form class="mpa-form" id="pa-form" novalidate>
      <div class="mpa-ihead"><h3>${f.id ? "Modifier la fiche" : f.prop ? "Proposition de " + esc(f.prop.name || "Pilote") : "Nouvelle fiche"}</h3><button type="button" class="cta-btn btn-ghost compact-btn" data-pa="cancel">Retour</button></div>
      <p class="mpa-for">${esc(carName(car))}</p>
      ${f._restored ? `<p class="mpa-restored" role="status">Fiche commencée retrouvée. <button type="button" class="link-more" data-pa="fresh">Repartir de zéro</button></p>` : ""}
      <fieldset class="mpa-set"><legend>1. Quelle pièce ?</legend><div class="mpa-chips">${cats().map((c) => pick("data-pa-fcat", c.id, c.id === f.cat, c.label)).join("")}</div>
        <details class="mpa-sil" data-pa-sec="sil"><summary>Choisir sur la voiture</summary>${carSvg(cats())}</details>
        ${cat && (cat.subs || []).length ? `<div class="mpa-chips mpa-subchips">${cat.subs.map((x) => pick("data-pa-fsub", x.id, x.id === f.sub, x.label)).join("")}</div>` : ""}
        ${re.length ? `<div class="mpa-reuse"><small>Reprendre une fiche déjà écrite (à adapter) :</small><div class="mpa-chips">${re.map((m) => `<button type="button" class="mpa-chip" data-pa-reuse="${esc(m.id)}">${esc(m.title)}<em>${esc(nameOfCar(m.carId))}</em></button>`).join("")}</div></div>` : ""}</fieldset>
      <fieldset class="mpa-set"><legend>2. La fiche</legend>
        <div class="input-stack"><label for="pa-title">Titre</label><input id="pa-title" data-pa-f="title" maxlength="120" value="${esc(f.title)}" placeholder="Nom court de la modification"></div>
        ${area("description", "Description", 5, 4000, "Ce que c'est et pourquoi on le fait")}
        ${f.sub === "swap-moteur" ? `<div class="input-stack"><label for="pa-engine">Moteur du swap</label><input id="pa-engine" data-pa-f="engineLabel" list="pa-engines" maxlength="120" value="${esc(f.engineLabel)}" placeholder="Commence à taper le nom du moteur…"><datalist id="pa-engines">${engineOptions()}</datalist></div>` : ""}
        ${area("gain", "Gain", 2, 1000, "Ce que ça change concrètement")}
        <div class="input-stack"><label for="pa-cost">Coût</label><input id="pa-cost" data-pa-f="cost" maxlength="200" value="${esc(f.cost)}" placeholder="Fourchette en euros"></div>
        <div class="input-stack"><span class="mpa-lab">Difficulté</span><div class="mpa-chips">${LEVELS.filter((l) => l[0]).map((l) => pick("data-pa-lvl", l[0], l[0] === f.difficulty, l[1])).join("")}</div></div>
        <details class="mpa-adv" data-pa-sec="adv" ${adv ? "open" : ""}><summary>Compatibilité, risques, homologation</summary><div>${area("compat", "Compatibilité", 2, 1000, "Versions ou moteurs concernés, pièces en plus")}${area("risks", "Risques", 2, 1500, "Fiabilité, confort, garantie, assurance")}${area("homolog", "Homologation", 2, 1500, "Route, contrôle technique, circuit")}</div></details></fieldset>
      ${f.id ? "" : `<fieldset class="mpa-set"><legend>3. Aussi pour d'autres voitures ?</legend>
        ${extra.length ? `<div class="mpa-chips">${extra.map((id) => `<button type="button" class="mpa-chip on" data-pa-xdel="${esc(id)}" aria-label="Retirer ${esc(nameOfCar(id))}">${esc(nameOfCar(id))}<em>×</em></button>`).join("")}</div>` : ""}
        ${fam.length ? `<div class="mpa-chips">${fam.map((c) => `<button type="button" class="mpa-chip" data-pa-xadd="${esc(c.id)}">${esc(carName(c))}</button>`).join("")}</div>` : ""}
        <input id="pa-xq" class="mpa-xq" type="search" autocomplete="off" placeholder="Ajouter une autre voiture…" aria-label="Ajouter une autre voiture"><div id="pa-xres" class="mp-res" role="listbox"></div></fieldset>`}
      <p class="mpa-hint" id="pa-miss"></p><p class="admin-note error" id="pa-msg" role="alert"></p>
      ${member() ? `<div class="mpa-new"><button type="submit" class="cta-btn fill-btn">${T("Envoyer à l'équipe")}</button></div>` : `<div class="mpa-new"><button type="submit" class="cta-btn fill-btn">${f.status === "published" ? "Enregistrer" : extra.length ? "Publier sur " + (extra.length + 1) + " voitures" : "Publier"}</button><button type="button" class="cta-btn btn-ghost" data-pa-submit="draft">${f.status === "published" ? "Repasser en brouillon" : "Garder en brouillon"}</button></div>`}
      ${f.id ? `<button type="button" class="cta-btn btn-ghost mpa-del" data-pa="delete">Supprimer la fiche</button>` : `<label class="mpa-toggle"><input type="checkbox" id="pa-chain" ${chain ? "checked" : ""}> Enchaîner avec une autre fiche</label>`}</form>`.replace(f.prop ? /<label class="mpa-toggle"><input type="checkbox" id="pa-chain"[\s\S]*?<\/label>/ : /^$/, "");
  }

  // ---- coller plusieurs fiches : un texte avec des lignes « Titre : », « Description : »… devient une fiche par titre
  const KEYS = [["title", /^(titre|nom|modification)$/], ["cat", /^(categorie|rubrique|piece)$/], ["description", /^(description|explication)$/], ["gain", /^(gain|gains|effet|gain \/ effet|gain et effet)$/], ["difficulty", /^(difficulte|niveau)$/], ["cost", /^(cout|cout indicatif|prix|budget)$/], ["compat", /^(compatibilite|compatible avec)$/], ["risks", /^(risque|risques)$/], ["homolog", /^(homologation|remarque d'homologation|legalite)$/]];
  const MAXL = { title: 120, description: 4000, gain: 1000, cost: 200, compat: 1000, risks: 1500, homolog: 1500 };
  const TEMPLATE = "Titre : \nCatégorie : \nDescription : \nGain : \nDifficulté : \nCoût : \nCompatibilité : \nRisques : \nHomologation : ";
  const flat = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u2019/g, "'").toLowerCase().replace(/\s+/g, " ").trim();
  /** « Freinages », « Plaquettes » ou « Freinages > Plaquettes » → { cat, sub } ; rien de reconnu = vide */
  function findCat(txt) {
    const parts = flat(txt).split(/\s*[>›/|]\s*|\s+-\s+/).filter(Boolean), eq = (a, b) => a === b || a.replace(/s\b/g, "") === b.replace(/s\b/g, "");
    let cat = "", sub = "";
    parts.forEach((p) => { const c = cats().find((x) => eq(flat(x.label), p)); if (c && !cat) cat = c.id; });
    parts.forEach((p) => { if (!sub) cats().forEach((c) => { if (sub || (cat && c.id !== cat)) return; const x = (c.subs || []).find((y) => eq(flat(y.label), p)); if (x) { cat = c.id; sub = x.id; } }); });
    return { cat, sub };
  }
  function parsePaste(txt) {
    const out = []; let cur = null, key = "";
    String(txt || "").split(/\r?\n/).forEach((line) => {
      const clean = line.replace(/^[\s>#*•-]+/, "").replace(/\*\*/g, ""), m = /^([^:]{2,32}?)\s*:\s*(.*)$/.exec(clean), k = m && KEYS.find((x) => x[1].test(flat(m[1])));
      if (k) {
        key = k[0];
        if (key === "title") { cur = {}; out.push(cur); } else if (!cur) { cur = {}; out.push(cur); }
        cur[key] = m[2].trim();
      } else if (/^\s*([-_=*]\s*){3,}$/.test(line)) { cur = null; key = ""; }
      else if (cur && key && (line.trim() || cur[key])) cur[key] = (cur[key] ? cur[key] + "\n" : "") + line.trim();
    });
    return out.map((o) => {
      const c = findCat(o.cat), d = flat(o.difficulty), lv = /expert/.test(d) ? "expert" : /diffic|dur/.test(d) ? "difficile" : /moyen/.test(d) ? "moyenne" : /facile|simple/.test(d) ? "facile" : "", f = { cat: c.cat, sub: c.sub, difficulty: lv };
      Object.keys(MAXL).forEach((k) => { f[k] = String(o[k] || "").trim().slice(0, MAXL[k]); });
      return f;
    }).filter((x) => x.title);
  }
  const pasteList = () => parsePaste(paste ? paste.txt : "").map((f) => (f.cat ? f : Object.assign(f, { cat: paste.cat || "", guess: true })));
  function pasteInfo() {
    const l = pasteList(), un = l.filter((x) => x.guess).length;
    if (!l.length) return `<p class="mpa-hint">${paste.txt.trim() ? "Aucune fiche reconnue : chaque fiche doit commencer par une ligne « Titre : »." : "Les fiches reconnues s'affichent ici."}</p>`;
    const ok = l.every((x) => x.cat), full = l.every((x) => x.description);
    return `<h4>${plural(l.length, "fiche reconnue", "fiches reconnues")}</h4><ul class="mpa-ulist">${l.map((x) => { const c = catOf(x.cat); return `<li class="mpa-urow"><div><b>${esc(x.title)}</b><small>${c ? esc([c.label, subLabel(x)].filter(Boolean).join(" · ")) : "Catégorie à choisir"}${x.description ? "" : " · sans description"}</small></div></li>`; }).join("")}</ul>
      ${un ? `<div class="input-stack"><label for="pa-pcat">Catégorie non reconnue pour ${plural(un, "fiche", "fiches")} : les ranger dans</label><select id="pa-pcat"><option value="">Choisir…</option>${cats().map((c) => `<option value="${esc(c.id)}" ${paste.cat === c.id ? "selected" : ""}>${esc(c.label)}</option>`).join("")}</select></div>` : ""}
      ${member() ? `<div class="mpa-new"><button type="button" class="cta-btn fill-btn" data-pa="paste-pub" ${ok && full ? "" : "disabled"}>${T("Envoyer à l'équipe")}</button></div>${full ? "" : `<p class="mpa-hint">${T("Chaque fiche doit avoir une description.")}</p>`}` : `<div class="mpa-new"><button type="button" class="cta-btn fill-btn" data-pa="paste-draft" ${ok ? "" : "disabled"}>Créer en brouillon</button><button type="button" class="cta-btn btn-ghost" data-pa="paste-pub" ${ok && full ? "" : "disabled"}>Publier directement</button></div>${full ? "" : `<p class="mpa-hint">Pour publier directement, chaque fiche doit avoir une description.</p>`}`}`;
  }
  function pasteHtml(car) {
    return `<section class="mpa-form"><div class="mpa-ihead"><h3>Coller plusieurs fiches</h3><button type="button" class="cta-btn btn-ghost compact-btn" data-pa="paste-close">Retour</button></div>
      <p class="mpa-for">${esc(carName(car))}</p><p class="mpa-hint">Écris tes fiches où tu veux (Notes, Word…) avec ce modèle, une à la suite de l'autre, puis colle le tout. Seul le titre est obligatoire.</p>
      <div class="mpa-row"><button type="button" class="cta-btn btn-ghost compact-btn" data-pa="tpl">Copier le modèle</button></div>
      <textarea id="pa-paste" class="mpa-paste" rows="12" aria-label="Texte des fiches" placeholder="${esc(TEMPLATE)}">${esc(paste.txt)}</textarea><div id="pa-pinfo" class="mpa-pinfo">${pasteInfo()}</div></section>`;
  }
  let engIdx = null;
  function engines() { if (!engIdx && window.MA && window.MA.buildEngineIndex) { try { engIdx = window.MA.buildEngineIndex(C.cars); } catch (_) { engIdx = new Map(); } } return engIdx || new Map(); }
  function engineOptions() { const out = []; engines().forEach((v) => { if (v && v.label) out.push(`<option value="${esc(v.label)}"></option>`); }); return out.slice(0, 1500).join(""); }
  function engineKeyOf(label) { let key = ""; engines().forEach((v, k) => { if (!key && v && v.label === label) key = k; }); return key; }

  // ------------------------------------------------------------ section À relire
  function reviewHtml() {
    const todo = all.filter((m) => m.status !== "published").sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt));
    if (!todo.length) return `<div class="empty-note">Rien à publier : toutes les fiches sont en ligne.</div>`;
    return `<div class="mpa-list">${todo.map((m) => itemHtml(m, true)).join("")}</div>`;
  }

  // ------------------------------------------------------------ section Accès offerts
  function grantCard() {
    const g = grants.find((x) => x.uid === pickUid), now = Date.now(), live = g && tsMs(g.until) > now;
    const state = g ? (live ? `Accès offert <b>jusqu'au ${fmt(g.until)}</b>` : `Accès offert <b>terminé le ${fmt(g.until)}</b>`) + ` · offert ${plural(g.count || 1, "fois", "fois")}` : "Aucun accès offert pour l'instant";
    const btn = (k, l) => `<button type="button" class="cta-btn btn-ghost compact-btn" data-pa-give="${k}">${l}</button>`;
    const sub = subs.find((x) => x.uid === pickUid), subLine = sub && tsMs(sub.accessUntil) > now && ["trialing", "active", "past_due"].includes(sub.status) ? `<p class="lap-meta">Ce pilote a aussi un abonnement (${esc(sub.status === "trialing" ? "essai gratuit" : "actif")}) jusqu'au ${fmt(sub.accessUntil)}.</p>` : "";
    return `<div class="mpa-grant"><h4>${esc(pickName || nameOf(pickUid))}</h4><p>${state}</p>${subLine}
      <div class="input-stack"><label for="pa-gnote">Note (facultatif, visible par les admins)</label><input id="pa-gnote" maxlength="200" value="${esc(g ? g.note || "" : "")}" placeholder="ex. testeur, partenaire, concours…"></div>
      <p class="mpa-h">${live ? "Prolonger l'accès" : "Offrir l'accès"}</p>
      <div class="mpa-row">${btn("1", "＋ 1 mois")}${btn("3", "＋ 3 mois")}${btn("6", "＋ 6 mois")}${btn("12", "＋ 1 an")}${btn("forever", "Sans limite")}</div>
      <div class="mpa-row"><label class="mpa-date" for="pa-gdate">Ou fixer la fin au</label><input id="pa-gdate" type="date" min="${new Date().toISOString().slice(0, 10)}">${btn("date", "Fixer la date")}</div>
      ${g ? `<div class="mpa-row">${btn("remove", "Retirer l'accès")}</div>` : ""}</div>`;
  }
  function accessHtml() {
    if (!accessLoaded) return `<div class="empty-note">Chargement…</div>`;
    const now = Date.now(), live = grants.filter((g) => tsMs(g.until) > now).sort((a, b) => tsMs(a.until) - tsMs(b.until)), old = grants.filter((g) => tsMs(g.until) <= now);
    const gRow = (g, on) => `<li class="mpa-urow"><div><b>${esc(nameOf(g.uid))}</b><small>${on ? "jusqu'au " + fmt(g.until) : "terminé le " + fmt(g.until)}${g.note ? " · " + esc(g.note) : ""}${g.count > 1 ? " · offert " + g.count + " fois" : ""}</small></div><div class="mpa-row"><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-user="${esc(g.uid)}">Gérer</button><button type="button" class="cta-btn btn-ghost compact-btn" data-pa-giveto="${esc(g.uid)}">＋ 1 mois</button></div></li>`;
    const label = { trialing: "Essai gratuit", active: "Abonné", past_due: "Paiement en retard", canceled: "Résilié", expired: "Expiré" };
    return `${accessErr ? `<p class="mp-warn" role="alert"><span aria-hidden="true">⚠</span> <span>Lecture impossible : publie le fichier firestore.rules complet (il contient maintenant les accès offerts).</span></p>` : ""}
      <section class="cg-block"><header class="cg-bh"><h3>Offrir l'accès PRO à un pilote</h3></header>
        <p class="admin-note">Cherche un pilote, puis choisis une durée. Tu peux offrir, prolonger ou retirer l'accès autant de fois que tu veux, sans aucun paiement.</p>
        <div class="input-stack"><label for="pa-uq">Pilote</label><input id="pa-uq" type="search" autocomplete="off" placeholder="Pseudo du pilote…" value="${esc(pickName)}"><div id="pa-ures" class="mp-res" role="listbox"></div></div>
        ${pickUid ? grantCard() : `<div class="empty-note">Choisis un pilote dans la recherche ou dans la liste ci-dessous.</div>`}</section>
      <section class="cg-block"><header class="cg-bh"><h3>Accès offerts en cours</h3><span class="cg-sub">${live.length}</span></header>${live.length ? `<ul class="mpa-ulist">${live.map((g) => gRow(g, true)).join("")}</ul>` : `<div class="empty-note">Aucun accès offert en cours.</div>`}
        ${old.length ? `<details class="adm-sec" data-pa-sec="oldgrants"><summary><span class="adm-t">Accès offerts terminés (${old.length})</span></summary><div class="adm-body"><ul class="mpa-ulist">${old.map((g) => gRow(g, false)).join("")}</ul></div></details>` : ""}</section>
      <section class="cg-block"><header class="cg-bh"><h3>Abonnements payants et essais</h3><span class="cg-sub">${subs.length}</span></header>
        ${subs.length ? `<ul class="mpa-ulist">${subs.slice().sort((a, b) => tsMs(b.updatedAt) - tsMs(a.updatedAt)).map((s) => `<li class="mpa-urow"><div><b>${esc(nameOf(s.uid))}</b><small>${esc(label[s.status] || s.status || "")} · accès jusqu'au ${fmt(s.accessUntil)}${s.cancelAtPeriodEnd ? " · résiliation programmée" : ""}</small></div></li>`).join("")}</ul>` : `<div class="empty-note">Aucun abonné pour l'instant.</div>`}</section>`;
  }
  async function give(uid, until, remove) {
    if (busy) return; busy = true;
    const old = grants.find((x) => x.uid === uid), note = ($("pa-gnote") && $("pa-gnote").value.trim().slice(0, 200)) || (old && old.note) || "";
    try {
      if (remove) { await C.db.collection("pro_grants").doc(uid).delete(); C.toast("Accès retiré.", "ok"); }
      else {
        const hist = ((old && old.history) || []).slice(-29).concat([{ at: Date.now(), by: who(), until, note }]);
        await C.db.collection("pro_grants").doc(uid).set({ until: toTs(until), note, by: C.user.uid, byName: who().slice(0, 60), at: C.FieldValue.serverTimestamp(), count: ((old && old.count) || 0) + 1, history: hist, userName: nameOf(uid).slice(0, 60) });
        C.toast("Accès offert jusqu'au " + fmt(until) + ".", "ok");
      }
      await loadAccess(true);
    } catch (e) { C.toast(e && e.code === "permission-denied" ? "Refusé : publie le fichier firestore.rules complet." : "Action impossible.", "err"); }
    busy = false; render();
  }
  function giveFromButton(k) {
    const g = grants.find((x) => x.uid === pickUid), now = Date.now(), base = g && tsMs(g.until) > now ? tsMs(g.until) : now;
    if (k === "remove") { const u = pickUid; ask("Retirer l'accès offert à " + (pickName || nameOf(u)) + " ?", { ok: "Retirer" }).then((y) => { if (y) give(u, 0, true); }); return; }
    if (k === "forever") { const u = pickUid; ask("Offrir un accès sans limite de date à " + (pickName || nameOf(u)) + " ?\nTu pourras le retirer à tout moment.", { ok: "Offrir", danger: false }).then((y) => { if (y) give(u, FOREVER); }); return; }
    if (k === "date") { const v = $("pa-gdate") && $("pa-gdate").value; if (!v) { C.toast("Choisis d'abord une date.", "err"); return; } const t = new Date(v + "T23:59:00").getTime(); if (!(t > now)) { C.toast("La date doit être dans le futur.", "err"); return; } give(pickUid, t); return; }
    give(pickUid, addMonths(base, Number(k)));
  }
  function suggestUsers(q) {
    const res = $("pa-ures"); if (!res) return;
    const n = C.normalize(q).trim(); if (n.length < 2) { res.innerHTML = ""; return; }
    const out = (users || []).filter((u) => u.name && C.normalize(u.name).includes(n)).slice(0, 12);
    res.innerHTML = out.map((u) => `<button type="button" role="option" class="mp-opt" data-pa-user="${esc(u.uid)}">${esc(u.name)}</button>`).join("") || `<div class="lap-meta">Aucun pilote trouvé (la recherche porte sur les 500 premiers profils).</div>`;
  }

  // ------------------------------------------------------------ sections Catégories et Réglages
  function settingsHtml() {
    const s = window.MAPro ? window.MAPro.cfg() : {};
    return `<section class="cg-block"><header class="cg-bh"><h3>Réglages de l'offre PRO</h3></header><div class="mpa">
      <label class="mpa-toggle"><input type="checkbox" data-pa-cfg="signups" ${s.signups ? "checked" : ""}> Inscriptions ouvertes (les pilotes peuvent démarrer l'essai)</label>
      <label class="mpa-toggle"><input type="checkbox" data-pa-cfg="live" ${s.live ? "checked" : ""}> Paiement réel activé <small>(laisse décoché tant que les points légaux ne sont pas réglés)</small></label>
      <div class="two mpa-row"><div class="input-stack"><label for="pa-price">Prix mensuel (€)</label><input id="pa-price" type="number" min="1" max="99" step="0.5" value="${esc(s.priceEur || 5)}" data-pa-cfg="priceEur"></div>
      <div class="input-stack"><label for="pa-trial">Essai gratuit (jours)</label><input id="pa-trial" type="number" min="0" max="365" step="1" value="${esc(s.trialDays == null ? 90 : s.trialDays)}" data-pa-cfg="trialDays"></div></div>
      <p class="admin-note">Les administrateurs ont toujours accès à PRO, gratuitement. Pour offrir l'accès à un pilote précis, utilise l'onglet « Accès offerts ».</p></div></section>`;
  }
  function catsEditorHtml() {
    const list = catsDraft || cats();
    const row = (kind, ci, si, o, n) => `<div class="mpa-edit-row"><input data-pa-name="${kind}" data-ci="${ci}" ${si != null ? `data-si="${si}"` : ""} maxlength="60" value="${esc(o.label)}" aria-label="Nom"><span class="mpa-mini"><button type="button" data-pa-mv="${kind}" data-ci="${ci}" ${si != null ? `data-si="${si}"` : ""} data-d="-1" aria-label="Monter" ${(kind === "cat" ? ci : si) === 0 ? "disabled" : ""}>↑</button><button type="button" data-pa-mv="${kind}" data-ci="${ci}" ${si != null ? `data-si="${si}"` : ""} data-d="1" aria-label="Descendre" ${(kind === "cat" ? ci : si) === n - 1 ? "disabled" : ""}>↓</button><button type="button" class="del" data-pa-del="${kind}" data-ci="${ci}" ${si != null ? `data-si="${si}"` : ""} aria-label="Supprimer">✕</button></span></div>`;
    return `<section class="cg-block"><header class="cg-bh"><h3>Catégories et sous-catégories</h3></header><div class="mpa">
      <p class="admin-note">Ajoute, renomme, supprime ou réordonne librement. Les modifications déjà saisies restent rattachées à leur catégorie (même renommée). Pense à enregistrer.</p>
      ${list.map((c, ci) => `<div class="mpa-edit"><div class="mpa-edit-row"><input data-pa-icon data-ci="${ci}" maxlength="4" value="${esc(c.icon || "")}" aria-label="Icône" style="max-width:64px;text-align:center"><span></span></div>${row("cat", ci, null, c, list.length)}
        <div class="mpa-subs">${(c.subs || []).map((s, si) => row("sub", ci, si, s, c.subs.length)).join("")}<button type="button" class="cta-btn btn-ghost compact-btn" data-pa-add="sub" data-ci="${ci}">＋ Sous-catégorie</button></div></div>`).join("")}
      <div class="mpa-row"><button type="button" class="cta-btn btn-ghost" data-pa-add="cat">＋ Catégorie</button><button type="button" class="cta-btn fill-btn" data-pa="save-cats">Enregistrer les catégories</button><button type="button" class="cta-btn btn-ghost" data-pa="reset-cats">Revenir à la liste de départ</button></div></div></section>`;
  }

  function render() {
    const root = rootEl(); if (!root || member() && root.id !== "pro-editor") return;
    if (member()) root.removeAttribute("data-no-i18n"); else root.setAttribute("data-no-i18n", "");   // l'espace admin reste en français : ni les rubriques ni les fiches saisies ne sont traduites
    const open = Array.from(root.querySelectorAll("details[data-pa-sec][open]")).map((d) => d.dataset.paSec);
    let pane;
    try { pane = member() ? fichesHtml() : view === "props" ? propsHtml() : view === "review" ? reviewHtml() : view === "access" ? accessHtml() : view === "cats" ? catsEditorHtml() : view === "cfg" ? settingsHtml() : fichesHtml(); }
    catch (err) { console.error("PRO :", err); pane = `<div class="empty-note">Erreur d affichage de l éditeur : ${esc(err && err.message)}. Recharge la page.</div>`; }
    root.innerHTML = `${root.id === "pro-editor" ? `<div class="mp-ed-head"><b>${member() ? T("Fiches à proposer") : "Éditeur de fiches PRO"}</b><button type="button" class="cta-btn btn-ghost compact-btn" data-mp-editor-close>Fermer l'éditeur</button></div>` : ""}<div class="mpa">${tabsHtml()}<div class="mpa-pane" role="tabpanel">${pane}</div></div>`;
    open.forEach((k) => { const d = root.querySelector(`details[data-pa-sec="${k}"]`); if (d) d.open = true; });
    counts(); if (member() && $("pa-exist")) existing();
  }
  function counts() {
    const el = $("pa-miss"); if (!el || !form) return;
    const f = readForm(), miss = ["description"].concat(["gain", "difficulty", "cost", "risks", "homolog"]).filter((k) => !String(f[k] || "").trim()).map((k) => LABEL[k]);
    el.textContent = miss.length ? "Pas encore rempli : " + miss.join(", ") + "." : "Fiche complète.";
  }
  function go(v) { view = v; form = null; paste = null; refFor = ""; if (v === "props") { render(); loadProps().then(() => { if (view === "props") render(); }); return; } if (v === "access") { render(); loadAccess().then(render); return; } render(); }

  // ------------------------------------------------------------ actions
  async function saveCfg(key, val) {
    const cur = window.MAPro.cfg();
    if (key === "live" && val && !await ask("Activer le paiement RÉEL ? Les abonnés seront vraiment débités. N'active que si le cadre légal est en place (statut, CGV, mentions…).", { ok: "Activer" })) { render(); return; }
    if (key === "signups" && val && !await ask("Ouvrir les inscriptions PRO au public ?", { ok: "Ouvrir", danger: false })) { render(); return; }
    const next = Object.assign({}, { signups: !!cur.signups, live: !!cur.live, priceEur: Number(cur.priceEur) || 5, trialDays: cur.trialDays == null ? 90 : Number(cur.trialDays) }, { [key]: val });
    try { await C.db.collection("pro_config").doc("settings").set(Object.assign(next, { updatedAt: C.FieldValue.serverTimestamp(), updatedBy: C.user.uid })); await window.MAPro.reload(); C.toast("Réglage enregistré.", "ok"); }
    catch (e) { C.toast("Enregistrement impossible : publie le fichier firestore.rules complet.", "err"); }
    render();
  }
  function blank() { return { id: "", cat: "", sub: "", title: "", description: "", gain: "", difficulty: "", cost: "", compat: "", risks: "", homolog: "", engineLabel: "", engineKey: "", status: "draft", order: 0, extra: [] }; }
  function readForm() { const f = form || {}; document.querySelectorAll("#pa-form [data-pa-f]").forEach((el) => { f[el.dataset.paF] = el.value; }); return f; }
  const keepDraft = () => { if (form && !form.id && !form.prop) LS.set({ carId, f: Object.assign({}, form, { _restored: false }) }); };
  const toForm = () => { const f = $("pa-form") || document.querySelector("#pro-editor .mpa-form, #admin-pro .mpa-form"); if (f && f.scrollIntoView) f.scrollIntoView({ block: "start", behavior: "smooth" }); };
  function openNew(fresh) {
    paste = null; form = blank();
    const sv = fresh ? null : LS.get();
    if (sv && sv.carId === carId && sv.f && !sv.f.id && (sv.f.title || sv.f.description)) { form = Object.assign(form, sv.f); form._restored = true; if (!Array.isArray(form.extra)) form.extra = []; }
    render(); toForm();
  }
  function openEdit(id) {
    const m = all.find((x) => x.id === id); if (!m) return;
    view = "fiches"; carId = m.carId; paste = null; form = Object.assign(blank(), m); const v = engines().get(m.engineKey); form.engineLabel = v ? v.label : ""; render(); toForm();
  }
  /** données d'une fiche neuve ou modifiée, prêtes pour Firestore (mêmes champs que validProMod dans firestore.rules) */
  function toDoc(f, car, status, old) {
    const cl = (k, n) => String(f[k] || "").trim().slice(0, n), on = status === "published" && !member();
    const o = { carId: car, cat: f.cat, sub: f.sub || "", title: cl("title", 120), description: cl("description", 4000), gain: cl("gain", 1000), difficulty: f.difficulty || "", cost: cl("cost", 200), compat: cl("compat", 1000), risks: cl("risks", 1500), homolog: cl("homolog", 1500), engineKey: f.sub === "swap-moteur" ? f.engineKey || "" : "", status, order: Math.max(0, Math.min(999, Math.round(Number(f.order) || 0))), author: (old && old.author) || C.user.uid, authorName: (old && old.authorName) || who().slice(0, 60), reviewedBy: on ? (old && old.reviewedBy) || C.user.uid : "", reviewedByName: on ? (old && old.reviewedByName) || who().slice(0, 60) : "" };
    if (member()) { ["order", "author", "authorName", "reviewedBy", "reviewedByName"].forEach((k) => delete o[k]); Object.assign(o, { uid: C.user.uid, name: C.pilotName().slice(0, 40), status: "pending", note: "" }); }
    return o;
  }
  /** crée plusieurs fiches d'un coup : toutes ou aucune */
  async function createMods(docs) {
    const batch = C.db.batch(), made = [], now = C.FieldValue.serverTimestamp();
    docs.forEach((d) => { const ref = modsCol().doc(); batch.set(ref, Object.assign({}, d, { createdAt: now, updatedAt: now })); made.push(Object.assign({ id: ref.id }, d, { updatedAt: Date.now() })); });
    await batch.commit();
    all = all.concat(made); if (!member()) changed();
  }
  const changed = () => { try { document.dispatchEvent(new CustomEvent("ma:pro-changed")); } catch (_) { /* ignoré */ } };
  const refused = (e) => member() ? T("Envoi impossible : vérifie ton accès PRO puis réessaie.") : "Enregistrement refusé : " + (e && e.code === "permission-denied" ? "règles Firestore à publier (fichier complet)." : (e && e.message) || "erreur");
  async function saveMod(mode) {
    if (!form || !$("pa-form") || busy) return;   // formulaire déjà fermé (double validation)
    const f = readForm(), msg = $("pa-msg"), status = mode === "draft" ? "draft" : "published", old = f.id ? all.find((m) => m.id === f.id) : null;
    const stop = (t, id) => { msg.textContent = t; const el = id && $(id); if (el) el.focus(); else msg.scrollIntoView({ block: "center" }); };
    if (!f.cat) { stop("Choisis d'abord la pièce (étape 1)."); return; }
    if (!String(f.title || "").trim()) { stop("Il manque le titre.", "pa-title"); return; }
    if (status === "published" && !String(f.description || "").trim()) { stop(member() ? T("Il manque la description.") : "Il faut une description pour publier. Tu peux aussi garder la fiche en brouillon.", "pa-description"); return; }
    if (f.sub === "swap-moteur") { f.engineKey = f.engineLabel ? engineKeyOf(String(f.engineLabel)) : ""; if (f.engineLabel && !f.engineKey) { stop("Ce moteur n'existe pas dans les fiches moteurs : choisis-le dans la liste proposée.", "pa-engine"); return; } }
    const chain = !f.id && !!($("pa-chain") && $("pa-chain").checked), targets = [carId].concat(f.id ? [] : f.extra || []);
    busy = true;
    try {
      if (f.prop) await answer(f.prop, "accepted", targets.map((id) => toDoc(f, id, status, { author: f.prop.uid, authorName: String(f.prop.name || "").slice(0, 60) })));
      else if (f.id) { await modsCol().doc(f.id).set(Object.assign(toDoc(f, carId, status, old), { updatedAt: C.FieldValue.serverTimestamp() }), { merge: true }); await refresh(f.id); }
      else await createMods(targets.map((id) => toDoc(f, id, status, null)));
      if (!f.prop) LS.del();
      C.toast(member() ? T("Proposition envoyée : l'équipe va la relire.") : (status === "published" ? "Fiche publiée" : "Brouillon enregistré") + (targets.length > 1 ? " sur " + targets.length + " voitures." : "."), "ok");
      if (f.prop) view = "props";
      form = chain ? Object.assign(blank(), { cat: f.cat, extra: (f.extra || []).slice() }) : null;
    } catch (e) { msg.textContent = refused(e); busy = false; return; }
    busy = false; render(); if (chain) toForm(); else { const r = rootEl(); if (r && r.scrollIntoView) r.scrollIntoView({ block: "start" }); }
  }
  async function savePaste(status) {
    const l = pasteList(); if (busy || !l.length || !l.every((x) => x.cat)) return;
    if (l.length > 100) { C.toast("100 fiches au maximum à la fois.", "err"); return; }
    busy = true;
    try { await createMods(l.map((f) => toDoc(f, carId, status, null))); paste = null; C.toast(member() ? T("Proposition envoyée : l'équipe va la relire.") : plural(l.length, status === "published" ? "fiche publiée." : "brouillon créé.", status === "published" ? "fiches publiées." : "brouillons créés."), "ok"); }
    catch (e) { C.toast(refused(e), "err"); }
    busy = false; render();
  }
  let asking = false;   // une seule confirmation à la fois (double clic)
  async function ask(text, o) { if (asking) return false; asking = true; try { return await window.MA.confirm(text, o); } finally { asking = false; } }
  async function publishAll() {
    const l = carMods().filter((m) => m.status !== "published" && String(m.description || "").trim());
    if (busy || !l.length || !await ask("Publier les " + l.length + " brouillons de " + nameOfCar(carId) + " ? Les abonnés les verront tout de suite.", { ok: "Publier" })) return;
    busy = true;
    try {
      const batch = C.db.batch(), p = (m) => ({ status: "published", reviewedBy: m.reviewedBy || C.user.uid, reviewedByName: m.reviewedByName || who().slice(0, 60) });
      l.forEach((m) => batch.update(C.db.collection("pro_mods").doc(m.id), Object.assign(p(m), { updatedAt: C.FieldValue.serverTimestamp() })));
      await batch.commit(); l.forEach((m) => Object.assign(m, p(m))); changed(); C.toast(plural(l.length, "fiche publiée.", "fiches publiées."), "ok");
    } catch (e) { C.toast(refused(e), "err"); }
    busy = false; render();
  }
  async function setStatus(id, st) {
    const m = all.find((x) => x.id === id); if (!m) return;
    if (st === "published" && !String(m.description || "").trim()) { C.toast("Ajoute d'abord une description avant de publier.", "err"); return; }
    const patch = { status: st, updatedAt: C.FieldValue.serverTimestamp() };
    if (st === "draft") { patch.reviewedBy = ""; patch.reviewedByName = ""; } else if (!m.reviewedBy) { patch.reviewedBy = C.user.uid; patch.reviewedByName = who(); }
    try { await C.db.collection("pro_mods").doc(id).update(patch); window.MAPro.modsCache.delete(m.carId); await refresh(id); C.toast(st === "published" ? "Fiche publiée." : "Repassée en brouillon.", "ok"); } catch (e) { C.toast("Action refusée (règles Firestore ?).", "err"); }
    render();
  }
  async function delMod() {
    if (!form || !form.id || busy || !await ask("Supprimer définitivement cette fiche ?", { ok: "Supprimer", danger: true })) return;
    try { await modsCol().doc(form.id).delete(); window.MAPro.modsCache.delete(carId); all = all.filter((m) => m.id !== form.id); changed(); form = null; LS.del(); C.toast("Supprimée.", "ok"); } catch (e) { C.toast("Suppression refusée.", "err"); }
    render();
  }
  async function copyMod(id, toCar) {
    const m = all.find((x) => x.id === id); if (!m || !toCar || busy) return;
    busy = true;
    const same = toCar === m.carId;
    const d = { carId: toCar, cat: m.cat, sub: m.sub || "", title: (same ? m.title + " (copie)" : m.title).slice(0, 120), description: m.description || "", gain: m.gain || "", difficulty: m.difficulty || "", cost: m.cost || "", compat: m.compat || "", risks: m.risks || "", homolog: m.homolog || "", engineKey: m.engineKey || "", status: "draft", order: Number(m.order) || 0, author: C.user.uid, authorName: who(), reviewedBy: "", reviewedByName: "", createdAt: C.FieldValue.serverTimestamp(), updatedAt: C.FieldValue.serverTimestamp() };
    try { const ref = C.db.collection("pro_mods").doc(); await ref.set(d); await refresh(ref.id); window.MAPro.modsCache.delete(toCar); copyFor = ""; C.toast(same ? "Copie créée en brouillon." : "Copiée vers " + nameOfCar(toCar) + " (brouillon).", "ok"); }
    catch (e) { C.toast("Copie refusée (règles Firestore ?).", "err"); }
    busy = false; render();
  }
  /** toutes les voitures, brouillons sans image compris (le catalogue public les cache, mais un admin doit pouvoir leur ajouter des fiches) */
  function carPool() { const seen = new Set(), out = []; [C.cars, C.pending].forEach((l) => (l || []).forEach((c) => { if (c && c.id && !seen.has(c.id)) { seen.add(c.id); out.push(c); } })); return out; }
  function suggest(q, resId, attr) {
    const res = $(resId); if (!res) return;
    const n = C.normalize(q).trim(); if (n.length < 2) { res.innerHTML = ""; return; }
    const pool = carPool();
    if (!pool.length) { res.innerHTML = `<div class="lap-meta">Catalogue en cours de chargement… retape dans un instant.</div>`; return; }
    const w = n.split(/\s+/), hit = [];
    for (const c of pool) { const nm = C.normalize(carName(c)); if (w.every((x) => nm.includes(x))) hit.push([nm.startsWith(n) ? 0 : 1, c]); }
    hit.sort((x, y) => x[0] - y[0]);
    const out = hit.slice(0, 12).map((h) => h[1]);
    res.innerHTML = out.map((c) => `<button type="button" role="option" class="mp-opt" ${attr}="${esc(c.id)}">${esc(carName(c))}${c.years ? `<small>${esc(String(c.years))}</small>` : ""}</button>`).join("") || `<div class="lap-meta">Aucune voiture trouvée.</div>`;
  }
  // ---- éditeur de catégories
  const draft = () => (catsDraft = catsDraft || JSON.parse(JSON.stringify(cats())));
  function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  async function saveCats() {
    const list = draft(), taken = new Set();
    for (const c of list) {
      c.label = String(c.label || "").trim().slice(0, 60); if (!c.label) { C.toast("Une catégorie n'a pas de nom.", "err"); return; }
      if (!c.id || taken.has(c.id)) c.id = uniq(slug(c.label), taken); taken.add(c.id);
      const st = new Set(); c.subs = (c.subs || []).filter((s) => String(s.label || "").trim()).map((s) => { s.label = String(s.label).trim().slice(0, 60); if (!s.id || st.has(s.id)) s.id = uniq(slug(s.label), st); st.add(s.id); return s; });
      if (c.subs.length > 60) { C.toast("Trop de sous-catégories (60 max).", "err"); return; }
    }
    if (list.length > 40) { C.toast("Trop de catégories (40 max).", "err"); return; }
    const clean = list.map((c) => { const o = { id: c.id, label: c.label, icon: String(c.icon || "").slice(0, 4), subs: c.subs.map((s) => ({ id: s.id, label: s.label })) }; if (c.pin) o.pin = c.pin; return o; });
    try { await C.db.collection("pro_config").doc("cats").set({ cats: clean, updatedAt: C.FieldValue.serverTimestamp(), updatedBy: C.user.uid }); catsDraft = null; await window.MAPro.reload(); C.toast("Catégories enregistrées.", "ok"); }
    catch (e) { C.toast("Enregistrement refusé : publie le fichier firestore.rules complet.", "err"); }
    render();
  }

  function onClick(e) {
    const t = e.target, q = (s) => t.closest(s);
    let b;
    if ((b = q("[data-pa-view]"))) { go(b.dataset.paView); return; }
    if ((b = q("[data-pa-car]"))) { carId = b.dataset.paCar; form = null; paste = null; copyFor = ""; render(); return; }
    if ((b = q("[data-pa-fcat], .mpa-pin")) && form) { const id = b.dataset.paFcat || b.dataset.paCat; readForm(); if (form.cat !== id) { form.cat = id; form.sub = ""; } keepDraft(); render(); return; }
    if ((b = q("[data-pa-fsub]")) && form) { readForm(); const id = b.dataset.paFsub, lab = (x) => subLabel({ cat: form.cat, sub: x }); if (!form.title.trim() || form.title === lab(form.sub)) form.title = form.sub === id ? "" : lab(id).slice(0, 120); form.sub = form.sub === id ? "" : id; keepDraft(); render(); return; }
    if ((b = q("[data-pa-lvl]")) && form) { readForm(); form.difficulty = form.difficulty === b.dataset.paLvl ? "" : b.dataset.paLvl; keepDraft(); render(); return; }
    if ((b = q("[data-pa-reuse]")) && form) { const m = all.find((x) => x.id === b.dataset.paReuse); if (m) { readForm(); ["sub", "title"].concat(FIELDS).forEach((k) => { form[k] = m[k] || ""; }); const v = engines().get(m.engineKey); form.engineLabel = v ? v.label : ""; keepDraft(); render(); C.toast("Fiche reprise : vérifie qu'elle convient à cette voiture.", "ok"); } return; }
    if ((b = q("[data-pa-xadd]")) && form) { readForm(); const id = b.dataset.paXadd; if (id !== carId && !form.extra.includes(id) && form.extra.length < 40) form.extra.push(id); keepDraft(); render(); return; }
    if ((b = q("[data-pa-xdel]")) && form) { readForm(); form.extra = form.extra.filter((x) => x !== b.dataset.paXdel); keepDraft(); render(); return; }
    if ((b = q("[data-pa-ok]"))) { propPublish(b.dataset.paOk); return; } if ((b = q("[data-pa-fix]"))) { propFix(b.dataset.paFix); return; } if ((b = q("[data-pa-nook]"))) { propRefuse(b.dataset.paNook); return; }
    if ((b = q("[data-pa-no]"))) { refFor = refFor === b.dataset.paNo ? "" : b.dataset.paNo; render(); const x = $("pa-why"); if (x) x.focus(); return; }
    if ((b = q("[data-pa-rm]"))) { const id = b.dataset.paRm; ask(T("Supprimer cette proposition ?"), { ok: T("Supprimer"), danger: true }).then(async (y) => { if (!y) return; try { await modsCol().doc(id).delete(); all = all.filter((m) => m.id !== id); C.toast(T("Supprimée."), "ok"); } catch (_) { C.toast(T("Suppression refusée."), "err"); } render(); }); return; }
    if ((b = q("[data-pa-open]"))) { openEdit(b.dataset.paOpen); return; }
    if ((b = q("[data-pa-set]"))) { setStatus(b.dataset.paSet, b.dataset.st); return; }
    if ((b = q("[data-pa-prev]"))) { const id = b.dataset.paPrev; if (prev.has(id)) prev.delete(id); else prev.add(id); render(); return; }
    if ((b = q("[data-pa-dup]"))) { { const m = all.find((x) => x.id === b.dataset.paDup); if (m) copyMod(m.id, m.carId); } return; }
    if ((b = q("[data-pa-copy]"))) { copyFor = copyFor === b.dataset.paCopy ? "" : b.dataset.paCopy; render(); const i = $("pa-copyq"); if (i) i.focus(); return; }
    if ((b = q("[data-pa-copyto]"))) { copyMod(copyFor, b.dataset.paCopyto); return; }
    if ((b = q("[data-pa-submit]"))) { saveMod(b.dataset.paSubmit); return; }
    if ((b = q("[data-pa-user]"))) { pickUid = b.dataset.paUser; pickName = nameOf(pickUid); render(); const c = document.querySelector("#admin-pro .mpa-grant"); if (c && c.scrollIntoView) c.scrollIntoView({ block: "nearest", behavior: "smooth" }); return; }
    if ((b = q("[data-pa-give]"))) { if (pickUid) giveFromButton(b.dataset.paGive); return; }
    if ((b = q("[data-pa-giveto]"))) { const uid = b.dataset.paGiveto, g = grants.find((x) => x.uid === uid), now = Date.now(); pickUid = uid; pickName = nameOf(uid); give(uid, addMonths(g && tsMs(g.until) > now ? tsMs(g.until) : now, 1)); return; }
    if ((b = q("[data-pa]"))) {
      const k = b.dataset.pa;
      if (k === "new") openNew();
      else if (k === "fresh") { LS.del(); openNew(true); }
      else if (k === "paste") { form = null; paste = { txt: "", cat: "" }; render(); const x = $("pa-paste"); if (x) x.focus(); }
      else if (k === "paste-close") { paste = null; render(); }
      else if (k === "paste-draft") savePaste("draft");
      else if (k === "paste-pub") savePaste("published");
      else if (k === "pub-all") publishAll();
      else if (k === "tpl") { const ok = () => C.toast("Modèle copié.", "ok"), ko = () => { const x = $("pa-paste"); if (x && !x.value) { x.value = TEMPLATE; paste.txt = TEMPLATE; x.focus(); x.select(); } }; try { navigator.clipboard.writeText(TEMPLATE).then(ok, ko); } catch (_) { ko(); } }
      else if (k === "cancel") { if (form && form.prop) view = "props"; form = null; render(); }
      else if (k === "delete") delMod();
      else if (k === "save-cats") saveCats();
      else if (k === "reset-cats") ask("Revenir à la liste de départ ?\nLes modifications déjà saisies ne sont pas supprimées.", { ok: "Revenir" }).then((y) => { if (y) { catsDraft = JSON.parse(JSON.stringify(window.MA_PRO_DEFAULT_CATS)); render(); } });
      return;
    }
    if ((b = q("[data-pa-add]"))) { const l = draft(); if (b.dataset.paAdd === "cat") l.push({ id: "", label: "Nouvelle catégorie", icon: "🔧", subs: [] }); else l[+b.dataset.ci].subs.push({ id: "", label: "Nouvelle sous-catégorie" }); render(); return; }
    if ((b = q("[data-pa-mv]"))) { const l = draft(), ci = +b.dataset.ci, d = +b.dataset.d; if (b.dataset.paMv === "cat") move(l, ci, d); else move(l[ci].subs, +b.dataset.si, d); render(); return; }
    if ((b = q("[data-pa-del]"))) { const l = draft(), ci = +b.dataset.ci; if (b.dataset.paDel === "cat") { ask("Supprimer cette catégorie et ses sous-catégories de la liste ?\nLes modifications déjà saisies ne sont pas effacées mais ne seront plus rangées.", { ok: "Supprimer" }).then((y) => { if (y) { l.splice(ci, 1); render(); } }); return; } else l[ci].subs.splice(+b.dataset.si, 1); render(); }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === "pa-q") { suggest(t.value, "pa-res", "data-pa-car"); return; }
    if (t.id === "pa-copyq") { suggest(t.value, "pa-copyres", "data-pa-copyto"); return; }
    if (t.id === "pa-xq") { suggest(t.value, "pa-xres", "data-pa-xadd"); return; }
    if (t.id === "pa-paste" && paste) { paste.txt = t.value; const i = $("pa-pinfo"); if (i) i.innerHTML = pasteInfo(); return; }
    if (t.id === "pa-uq") { suggestUsers(t.value); return; }
    if (t.dataset.paName) { const l = draft(), ci = +t.dataset.ci; (t.dataset.paName === "cat" ? l[ci] : l[ci].subs[+t.dataset.si]).label = t.value; return; }
    if (t.dataset.paIcon !== undefined) { draft()[+t.dataset.ci].icon = t.value; return; }
    if (t.dataset.paF && form) { counts(); keepDraft(); }
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.paCfg) { saveCfg(t.dataset.paCfg, t.type === "checkbox" ? t.checked : Number(t.value)); return; }
    if (t.id === "pa-chain") { try { localStorage.setItem(CKEY, t.checked ? "1" : "0"); } catch (_) { /* ignoré */ } return; }
    if (t.id === "pa-pcat" && paste) { paste.cat = t.value; const i = $("pa-pinfo"); if (i) i.innerHTML = pasteInfo(); }
  }


  /** ouvre l'éditeur directement dans la page PRO : carId (facultatif), editId = fiche à modifier, sinon nouvelle fiche pour la voiture */
  async function openInPro(opts) {
    if (!C || !C.user || !(C.isAdmin || window.MAPro && window.MAPro.access().ok)) return;
    const ed = $("pro-editor"); if (!ed) return;
    opts = opts || {};
    try { if (C.catReady) await C.catReady; } catch (_) { /* ignoré */ }
    if (window.MAPro) await window.MAPro.reload().catch(() => {});
    if (!all.length || member() || allFor !== C.user.uid + member()) await loadAll(); await loadProps();
    ed.dataset.on = "1"; ed.hidden = false; if (member()) carId = "";
    view = opts.view === "props" ? "props" : "fiches"; copyFor = ""; refFor = ""; paste = null;
    if (opts.editId) { openEdit(opts.editId); return; }
    form = null; if (opts.carId) { carId = opts.carId; openNew(); return; }
    render();
    if (ed.scrollIntoView) ed.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  function closeInPro() { const ed = $("pro-editor"); if (ed) { ed.dataset.on = ""; ed.hidden = true; ed.innerHTML = ""; form = null; paste = null; changed(); const x = $("pro-explorer"); if (x && x.scrollIntoView) x.scrollIntoView({ block: "center" }); } }
  if (window.MAPro) window.MAPro.admin = { open: openInPro, close: closeInPro, section };
  /** ouvre une section précise de l'écran Administration › PRO (depuis « À traiter » ou la fiche d'un pilote) */
  let wanted = null;
  function section(v, uid, name) { wanted = [v, uid || "", name || ""]; if (C && C.Router.is("admin", { tab: "pro" }) && $("admin-pro").children.length) applyWanted(); }
  function applyWanted() { if (!wanted) return false; const [v, u, n] = wanted; wanted = null; if (u) { pickUid = u; pickName = n; } go(v); return true; }

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("admin", { enter: async (p) => { if (p.tab !== "pro" || !C.isAdmin) return; { const pe = $("pro-editor"); if (pe) { pe.dataset.on = ""; } } if (window.MAPro) await window.MAPro.reload(); await Promise.all([loadAll(), loadProps()]); try { const g = sessionStorage.getItem("ma_pro_goto"); if (g) { sessionStorage.removeItem("ma_pro_goto"); view = "fiches"; carId = g; } } catch (_) { /* ignoré */ } if (applyWanted()) return; render(); if (view === "access") loadAccess(true).then(render); } });
    const root = rootEl;
    document.addEventListener("click", (e) => { if (root() && root().contains(e.target)) onClick(e); });
    document.addEventListener("input", (e) => { if (root() && root().contains(e.target)) onInput(e); });
    document.addEventListener("change", (e) => { if (root() && root().contains(e.target)) onChange(e); });
    document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target && e.target.id === "pa-q" && root() && root().contains(e.target)) { e.preventDefault(); const f = document.querySelector("#pa-res [data-pa-car]"); if (f) onClick({ target: f }); return; } if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("mpa-pin")) { e.preventDefault(); onClick({ target: e.target }); } });
    document.addEventListener("submit", (e) => { if (e.target.id === "pa-form") { e.preventDefault(); if (!busy) saveMod("publish"); } });
  });
})();
