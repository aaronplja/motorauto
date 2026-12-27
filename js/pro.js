/**
 * MOTORAUTO PRO — extension payante (page unique #/pro qui s'adapte au statut) :
 *   sans accès  → l'offre (essai, prix, rubriques) et le bouton pour s'abonner ;
 *   avec accès  → le bandeau d'abonnement (statut, gérer, résilier) puis l'explorateur des modifications.
 *
 *   pro_config/cats      { cats: [{ id, label, icon, pin?, subs: [{ id, label }] }] }   structure modifiable par les administrateurs
 *   pro_config/settings  { signups: bool, live: bool, priceEur: number, trialDays: number }   interrupteurs (administrateurs)
 *   pro_mods/{id}        une modification d'une voiture : { carId, cat, sub, title, description, gain, difficulty, cost, compat, risks, homolog,
 *                         engineKey?, status: draft|reviewed|published, author, reviewedBy?, order, updatedAt }   écriture : administrateurs seulement
 *   pro_proposals/{id}   fiche proposée par un abonné : mêmes champs + { uid, name, status: pending|accepted|refused, note } ; jamais lue par les autres abonnés
 *   pro_subs/{uid}       { status: trialing|active|past_due|canceled|expired, accessUntil, trialEnd?, cancelAtPeriodEnd, trialUsed, mode }
 *                         écrit UNIQUEMENT par les Cloud Functions (webhook Stripe) ; lisible par son propriétaire et les administrateurs
 *   pro_grants/{uid}     { until, note, by, byName, count, history } accès OFFERT par un administrateur (renouvelable sans limite) ; écrit par les administrateurs
 * L'accès aux modifications est contrôlé par les règles Firestore (jamais seulement par cette interface) :
 * un abonné actif ne lit que les modifications « publiées » ; un administrateur lit et écrit tout, sans abonnement.
 * Aucun contenu technique n'est écrit dans le code : tout vient de la base remplie par l'équipe.
 */
(function () {
  "use strict";
  let C = null, pending = false, sub = null, gift = null, subUid = "", cats = null, cfg = { signups: false, live: false, priceEur: 5, trialDays: 90 }, loaded = false, selCar = "", busy = false;
  const modsCache = new Map(), ALL_MAX = 1000;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const $ = (id) => document.getElementById(id);
  const ms = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : Number(t) || 0);
  const defaults = () => JSON.parse(JSON.stringify(window.MA_PRO_DEFAULT_CATS || []));
  const dateStr = (t) => { const v = ms(t); if (!v) return ""; try { return new Date(v).toLocaleDateString(window.MAI18n ? window.MAI18n.locale() : "fr-FR", { day: "numeric", month: "long", year: "numeric" }); } catch (_) { return new Date(v).toISOString().slice(0, 10); } };

  // ---------------------------------------------------------------- données
  async function loadConfig(force) {
    if (loaded && !force) return;
    try {
      const [a, b] = await Promise.all([C.db.collection("pro_config").doc("cats").get(), C.db.collection("pro_config").doc("settings").get()]);
      cats = a.exists && Array.isArray(a.data().cats) && a.data().cats.length ? a.data().cats : defaults();
      if (b.exists) cfg = Object.assign(cfg, b.data());
    } catch (_) { cats = cats || defaults(); }
    loaded = true;
  }
  async function loadSub(force) {
    const uid = C.user ? C.user.uid : "";
    if (!uid) { sub = null; gift = null; subUid = ""; return null; }
    if (!force && subUid === uid) return sub;
    subUid = uid; sub = null; gift = null;
    const [a, g] = await Promise.all([
      C.db.collection("pro_subs").doc(uid).get().catch(() => null),
      C.db.collection("pro_grants").doc(uid).get().catch(() => null)
    ]);
    if (subUid !== uid) return sub;   // changement de compte pendant la lecture
    sub = a && a.exists ? a.data() : null; gift = g && g.exists ? g.data() : null;
    return sub;
  }
  /** état d'accès : admin (gratuit) · gift (offert par l'équipe) · trial · active · expired · none ; `gift` = date de fin d'un accès offert encore valable */
  function access() {
    if (C.isAdmin) return { kind: "admin", ok: true };
    if (!C.user) return { kind: "out", ok: false };
    const g = gift && ms(gift.until) > Date.now() ? ms(gift.until) : 0, b = subAccess();
    if (b.ok) return g ? Object.assign(b, { gift: g }) : b;
    if (g) return { kind: "gift", ok: true, until: g, gift: g, note: gift && gift.note ? String(gift.note) : "" };
    if (b.kind === "none" && gift && ms(gift.until)) return { kind: "expired", ok: false, until: ms(gift.until) };   // ancien cadeau terminé
    return b;
  }
  function subAccess() {
    if (!sub) return { kind: "none", ok: false };
    const until = ms(sub.accessUntil), live = until > Date.now();
    if (sub.status === "trialing" && live) return { kind: "trial", ok: true, until, trialEnd: ms(sub.trialEnd) || until };
    if ((sub.status === "active" || sub.status === "past_due") && live) return { kind: "active", ok: true, until, cancel: !!sub.cancelAtPeriodEnd, late: sub.status === "past_due" };
    return { kind: "expired", ok: false, until };
  }
  async function callFn(name, data) {
    const fns = window.MAFB && window.MAFB.functions;
    if (!fns) throw new Error("offline");
    return (await fns.httpsCallable(name)(data || {})).data;
  }

  // ---------------------------------------------------------------- présentation
  const BENEFITS = [
    ["check", "Écrit et relu par l'équipe", "Aucune IA et aucune base externe : chaque modification est saisie, relue puis publiée par les administrateurs de MOTORAUTO."],
    ["car", "Voiture par voiture", "Pour chaque modèle : freinage, châssis, suspensions, liaison au sol, aérodynamisme, refroidissement, moteur et swaps, échappement, boîte, allègement."],
    ["wrench", "Une fiche claire par modification", "Description, gain ou effet, difficulté, coût indicatif, compatibilité, risques et remarque d'homologation."],
    ["key", "Prudence avant tout", "Chaque fiche rappelle qu'il s'agit d'un conseil général à faire contrôler par un professionnel, avec les limites route / piste."]
  ];
  const line = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.MAEmoji ? window.MAEmoji.icon(k) : ""}</svg>`, art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  const price = () => String(cfg.priceEur || 5).replace(".", ",") + " €";
  const trialMonths = () => Math.max(1, Math.round((Number(cfg.trialDays) || 90) / 30));
  function testBanner() { return cfg.live ? "" : `<p class="mp-test" role="note"><b>${T("Mode test")}</b> <span>${T("Aucun paiement réel n'est possible pour le moment.")}</span></p>`; }

  function ctaHtml(a) {
    const closed = !cfg.signups && !C.isAdmin;
    if (!C.user) return `<button type="button" class="cta-btn fill-btn" data-mp="login">${T("Se connecter pour essayer")}</button>`;
    if (closed) return `<button type="button" class="cta-btn fill-btn" disabled>${T("Ouverture prochaine")}</button><p class="mp-note">${T("Les inscriptions ne sont pas encore ouvertes. Reviens bientôt !")}</p>`;
    if (a.kind === "expired") return `<button type="button" class="cta-btn fill-btn" data-mp="subscribe">${T("S'abonner")} · ${price()} ${T("par mois")}</button>`;
    return `<button type="button" class="cta-btn fill-btn" data-mp="subscribe">${T("Essayer 3 mois gratuits")}</button><p class="mp-note">${T("Puis")} ${price()} ${T("par mois")}. ${T("Sans engagement : résiliable en un clic.")}</p>`;
  }
  function renderOffer() {
    const root = $("pro-offer"); if (!root) return;
    const a = access(), esc = C.esc;
    root.innerHTML = `${pending ? `<p class="mp-test" role="status">${T("Activation de ton abonnement en cours…")}</p>` : ""}${testBanner()}${a.kind === "expired" && a.until ? `<p class="mp-test" role="note">${T("Ton accès PRO a pris fin le")} ${dateStr(a.until)}.</p>` : ""}
      <div class="bq pj"><section class="bq-w pj-hero mp-h"><div class="bq-wt"><small>MOTORAUTO PRO</small><h2>${T("Les modifications, voiture par voiture")}</h2><p>${T("Quoi modifier, pour quel gain, à quel coût et avec quels risques : une base rédigée et relue par l'équipe.")}</p></div>${art("moteurs")}</section>
      <section class="mp-buy"><div><b>${trialMonths()} ${T("mois offerts")}</b><span>${T("puis")} ${price()} ${T("par mois")}</span></div><div class="mp-cta">${ctaHtml(a)}</div></section>
      <section class="bq-s"><header class="bq-h"><h2>${T("Ce que tu y trouves")}</h2></header><div class="mp-bs">${BENEFITS.map((b) => `<article><i>${line(b[0])}</i><h3>${T(b[1])}</h3><p>${T(b[2])}</p></article>`).join("")}</div></section>
      <section class="bq-s"><header class="bq-h"><h2>${T("Les rubriques")}</h2></header><div class="mp-cats">${(cats || []).map((c) => `<span class="mp-cat"><i aria-hidden="true">${esc(c.icon || "🔧")}</i>${esc(c.label)}</span>`).join("")}</div></section>
      <p class="pj-lead">${T("La base est en cours de constitution : de nouvelles modifications sont publiées après relecture. Les informations restent des conseils généraux et ne remplacent jamais l'avis d'un professionnel.")}</p></div>`;
  }

  /** administrateur : combien de fiches proposées par les abonnés attendent une réponse */
  let nProps = 0;
  async function countProps() { if (!C.isAdmin) { nProps = 0; return; } try { nProps = (await C.db.collection("pro_proposals").where("status", "==", "pending").limit(200).get()).docs.length; } catch (_) { nProps = 0; } document.body.dataset.proTodo = String(nProps); paintProps(); }
  function paintProps() { const b = $("mp-props"); if (!b) return; b.hidden = !nProps; b.innerHTML = nProps ? `<span><b>${nProps > 1 ? nProps + " fiches proposées" : "1 fiche proposée"}</b><small>par les abonnés PRO, à valider</small></span><button type="button" class="cta-btn fill-btn" data-mp-props>Voir</button>` : ""; }
  document.addEventListener("ma:pro-todo", (e) => { nProps = e.detail.count; paintProps(); });
  /** administrateur : l'éditeur de fiches s'ouvre ici, dans la page PRO (plus besoin de passer par l'administration) */
  async function openEditor(opts) {
    try { if (window.MALazy) await window.MALazy.load("proed"); } catch (_) { /* ignoré */ }
    if (!(window.MAPro && window.MAPro.admin)) { C.toast("Éditeur indisponible : recharge la page.", "err"); return; }
    await window.MAPro.admin.open(opts);
  }
  document.addEventListener("ma:pro-changed", () => { modsCache.clear(); allMods = null; const ed = $("pro-editor"); if (!$("mp-mods") || (ed && ed.dataset.on === "1")) return; if (selCar) showMods(selCar); else renderLibrary(); });

  // ---------------------------------------------------------------- explorateur
  const norm = (s) => (C.normalize ? C.normalize(s) : String(s).toLowerCase());
  const carName = (c) => (c.brand + " " + c.model).trim();
  function renderExplorer() {
    const root = $("pro-explorer"); if (!root) return;
    let eng = null; try { const k = sessionStorage.getItem("ma_pro_engine"); if (k && window.MA) eng = window.MA.buildEngineIndex(C.cars).get(k) || null; } catch (_) { eng = null; }
    const engCars = []; if (eng) { const seen = new Set(); eng.cars.forEach((x) => { if (!seen.has(x.car.id)) { seen.add(x.car.id); engCars.push(x.car); } }); if (!selCar && engCars[0]) selCar = engCars[0].id; }
    const car = selCar && C.carsById.get(selCar);
    const engHtml = eng ? `<div class="mp-eng"><small>${T("Moteur")} <b>${C.esc(eng.label)}</b> · ${T("choisis la voiture à modifier")}</small><div class="fx-quick">${engCars.slice(0, 14).map((c) => `<button type="button" class="fx-chip${c.id === selCar ? " on" : ""}" data-mp-car="${C.esc(c.id)}">${C.esc(carName(c))}</button>`).join("")}</div></div>` : "";
    root.innerHTML = `<div class="bq pj">${C.isAdmin ? `<div class="pj-claim mp-props" id="mp-props" data-no-i18n hidden></div>` : ""}<section class="bq-s"><header class="bq-h"><h2>${T("Choisis une voiture")}</h2></header>
        <div class="mp-pick"><label class="du-q"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/></svg><input id="mp-q" type="search" autocomplete="off" placeholder="${T("Marque ou modèle…")}" aria-label="${T("Rechercher une voiture")}" value="${car ? C.esc(carName(car)) : ""}"></label><div id="mp-res" class="mp-res" role="listbox"></div></div>${engHtml}</section>
      <div id="mp-mods"><div class="empty-note">${T("Chargement…")}</div></div>
      ${C.isAdmin ? "" : `<button type="button" class="pj-claim mp-prop" data-mp-propose><span><b>${T("Propose ta fiche")}</b><small>${T("Écris une fiche, l'équipe la relit puis la publie à ton nom.")}</small></span><span class="cta-btn fill-btn">${T("Écrire")}</span></button>`}</div>`;
    if (car) showMods(car.id); else renderLibrary(); paintProps();
  }
  // toutes les fiches déjà écrites, regroupées par voiture (un abonné ne reçoit que les fiches publiées)
  let allMods = null;
  async function fetchAll() {
    const key = C.isAdmin ? "a" : "p";
    if (allMods && allMods.key === key && Date.now() - allMods.at < 300000) return allMods.list;
    let q = C.db.collection("pro_mods");
    if (!C.isAdmin) q = q.where("status", "==", "published");
    const s = await q.limit(ALL_MAX).get(), list = s.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    allMods = { key, at: Date.now(), list };
    return list;
  }
  async function renderLibrary() {
    const box = $("mp-mods"); if (!box) return;
    let list;
    try { list = await fetchAll(); }
    catch (_) { if (!selCar && $("mp-mods")) $("mp-mods").innerHTML = `<div class="empty-note error">${T("Lecture impossible pour le moment.")}</div>`; return; }
    const el = $("mp-mods"); if (selCar || !el) return;   // une voiture a été choisie pendant la lecture
    const by = new Map(); list.forEach((m) => { if (C.carsById.get(m.carId)) (by.get(m.carId) || by.set(m.carId, []).get(m.carId)).push(m); });
    if (!by.size) { el.innerHTML = `<div class="empty-note">${T("Aucune fiche publiée pour l'instant. La base se remplit au fil des semaines.")}</div>`; return; }
    const label = (id) => { const c = (cats || []).find((x) => x.id === id); return c ? c.label : id; };
    const rows = Array.from(by, ([id, mods]) => ({ car: C.carsById.get(id), mods })).sort((a, b) => carName(a.car).localeCompare(carName(b.car), "fr"));
    const n = rows.reduce((a, r) => a + r.mods.length, 0), word = (k) => (k > 1 ? T("fiches") : T("fiche"));
    el.innerHTML = `<section class="bq-s"><header class="bq-h"><h2>${T("Fiches disponibles")}</h2><span class="bq-clock"><b>${n}</b> ${word(n)}</span></header><div class="mp-g">${rows.map((r) => {
      const cs = Array.from(new Set(r.mods.map((m) => m.cat))).map(label).filter(Boolean), wait = C.isAdmin ? r.mods.filter((m) => m.status !== "published").length : 0;
      return `<button type="button" class="mp-c" data-mp-car="${C.esc(r.car.id)}"><img src="${C.esc(C.safeUrl(r.car.image) || "")}" alt="" loading="lazy" data-fallback="car"><span><b data-no-i18n>${C.esc(carName(r.car))}</b><small data-no-i18n>${C.esc(cs.slice(0, 3).join(", "))}${cs.length > 3 ? " +" + (cs.length - 3) : ""}</small><em>${r.mods.length} ${word(r.mods.length)}${wait ? ` · ${wait} ${T("non publiées")}` : ""}</em></span></button>`; }).join("")}</div></section>`;
  }
  function suggest(q) {
    const res = $("mp-res"); if (!res) return;
    const n = norm(q).trim();
    if (n.length < 2) { res.innerHTML = ""; if (!n && selCar) { selCar = ""; renderLibrary(); } return; }
    const words = n.split(/\s+/), out = [];
    for (const c of C.cars) { const h = norm(carName(c)); if (words.every((w) => h.includes(w))) { out.push(c); if (out.length >= 12) break; } }
    res.innerHTML = out.map((c) => `<button type="button" role="option" class="mp-opt" data-mp-car="${C.esc(c.id)}">${C.esc(carName(c))}${c.years ? `<small>${C.esc(String(c.years))}</small>` : ""}</button>`).join("") || `<div class="lap-meta">${T("Aucune voiture trouvée.")}</div>`;
  }
  async function fetchMods(carId, force) {
    const hit = modsCache.get(carId);
    if (!force && hit && Date.now() - hit.at < 120000) return hit.list;
    let q = C.db.collection("pro_mods").where("carId", "==", carId);
    if (!C.isAdmin) q = q.where("status", "==", "published");
    const s = await q.limit(400).get();
    const list = s.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    modsCache.set(carId, { at: Date.now(), list });
    return list;
  }
  const FIELDS = [["gain", "Gain / effet"], ["difficulty", "Difficulté"], ["cost", "Coût indicatif"], ["compat", "Compatibilité"], ["risks", "Risques"], ["homolog", "Homologation"]];
  const LEVEL = Object.fromEntries((window.MA_PRO_LEVELS || []).filter((x) => x[0]));
  const STATUS = Object.fromEntries(window.MA_PRO_STATUS || []);
  function modHtml(m, subLabel) {
    const esc = C.esc, swap = m.sub === "swap-moteur" || !!m.engineKey;
    const rows = FIELDS.map(([k, l]) => { const v = k === "difficulty" ? (LEVEL[m[k]] || "") : m[k]; return v ? `<div><dt>${T(l)}</dt><dd data-no-i18n>${k === "difficulty" ? T(v) : esc(v)}</dd></div>` : ""; }).join("");
    return `<article class="mp-mod ${m.status !== "published" ? "mp-mod-draft" : ""}">
      <header><h4 data-no-i18n>${esc(m.title || "")}</h4>${C.isAdmin ? `<span class="mp-status mp-${esc(m.status)}">${T(STATUS[m.status] || m.status)}</span><button type="button" class="cta-btn btn-ghost compact-btn" data-mp-edit="${esc(m.id)}">Modifier</button>` : `<span class="mp-status mp-published">${T("Relu et publié")}</span>`}</header>
      ${subLabel ? `<p class="mp-sub" data-no-i18n>${esc(subLabel)}</p>` : ""}
      ${m.description ? `<p class="mp-desc" data-no-i18n>${esc(m.description).replace(/\n/g, "<br>")}</p>` : ""}
      ${rows ? `<dl class="mp-fields">${rows}</dl>` : ""}
      ${swap ? `<p class="mp-swap"><b>${T("Swap moteur")}</b> <span>${T(window.MA_PRO_SWAP_NOTE)}</span>${m.engineKey ? ` <a href="#/moteur/${encodeURIComponent(m.engineKey)}">${T("Voir la fiche moteur")}</a>` : ""}</p>` : ""}
      <p class="mp-warn" role="note"><span aria-hidden="true">⚠</span> <span>${T(window.MA_PRO_WARNING)}</span></p>
    </article>`;
  }
  async function showMods(carId) {
    const box = $("mp-mods"); if (!box) return;
    selCar = carId;
    const car = C.carsById.get(carId); if (!car) return;
    box.innerHTML = `<div class="empty-note">${T("Chargement…")}</div>`;
    let list = [];
    try { list = await fetchMods(carId); }
    catch (_) { box.innerHTML = `<div class="empty-note error">${T("Lecture impossible pour le moment.")}</div>`; return; }
    if (selCar !== carId || !$("mp-mods")) return;
    const byCat = new Map(); list.forEach((m) => { const k = m.cat || ""; (byCat.get(k) || byCat.set(k, []).get(k)).push(m); });
    const known = new Set((cats || []).map((c) => c.id));
    const order = (cats || []).filter((c) => byCat.has(c.id)).concat(Array.from(byCat.keys()).filter((k) => !known.has(k)).map((k) => ({ id: k, label: k, subs: [] })));
    box.innerHTML = `<section class="mp-car"><img src="${C.esc(C.safeUrl(car.image) || "")}" alt="" data-fallback="car"><div><small data-no-i18n>${C.esc(car.years || "")}</small><h2 data-no-i18n>${C.esc(carName(car))}</h2><p>${list.length} ${T(list.length > 1 ? "fiches" : "fiche")}</p><div class="mp-ca"><button type="button" class="fx-chip" data-mp-all>${T("Toutes les fiches")}</button><a class="fx-chip" href="#/voiture/${encodeURIComponent(car.id)}">${T("Voir la voiture")}</a>${C.isAdmin ? `<button type="button" class="fx-chip on" data-mp-add="${C.esc(car.id)}">Ajouter une fiche</button>` : ""}</div></div></section>` +
      (order.length ? order.map((c) => {
        const mods = byCat.get(c.id).slice().sort((x, y) => (x.order || 0) - (y.order || 0) || String(x.title).localeCompare(String(y.title), "fr"));
        const subLabel = (id) => { const s = (c.subs || []).find((x) => x.id === id); return s ? s.label : ""; };
        return `<section class="bq-s mp-sec"><header class="bq-h"><h2><i aria-hidden="true">${C.esc(c.icon || "🔧")}</i> ${C.esc(c.label)}</h2><span class="bq-clock">${mods.length} ${T(mods.length > 1 ? "fiches" : "fiche")}</span></header><div class="mp-mods">${mods.map((m) => modHtml(m, subLabel(m.sub))).join("")}</div></section>`;
      }).join("") : `<div class="empty-note"><b>${T("Aucune fiche pour cette voiture")}</b><span>${T("La base se remplit au fil des semaines.")}</span></div>`);
  }

  // ---------------------------------------------------------------- abonnement
  /** bandeau d'abonnement (visible seulement avec un accès) : statut en une ligne + gérer / résilier */
  function renderAccount() {
    const root = $("pro-account"); if (!root) return;
    const a = access();
    if (!a.ok) { root.innerHTML = ""; return; }
    let badge, line = "", actions = "";
    if (a.kind === "admin") { badge = ["mp-ok", "Administrateur"]; line = T("Tu as un accès gratuit et permanent en tant qu'administrateur."); }
    else if (a.kind === "trial") { badge = ["mp-ok", "Essai gratuit"]; line = `${T("Ton essai gratuit se termine le")} ${dateStr(a.trialEnd)}. ${T("Sans carte enregistrée, l'accès s'arrête simplement à cette date.")}`; actions = `<button type="button" data-mp="portal">${T("Gérer mon abonnement")}</button>`; }
    else if (a.kind === "active") { badge = [a.late ? "mp-warn-b" : "mp-ok", a.late ? "Paiement en retard" : "Abonnement actif"]; line = a.late ? T("Le dernier paiement a échoué : mets à jour ta carte pour garder l'accès.") : a.cancel ? `${T("Résilié : l'accès reste ouvert jusqu'au")} ${dateStr(a.until)}.` : `${T("Prochain renouvellement le")} ${dateStr(a.until)}.`; actions = `<button type="button" data-mp="portal">${T("Gérer mon abonnement")}</button>${a.cancel ? "" : `<button type="button" data-mp="cancel">${T("Résilier")}</button>`}`; }
    else { badge = ["mp-ok", "Accès offert"]; line = `${T("L'équipe MOTORAUTO t'a offert l'accès à PRO jusqu'au")} ${dateStr(a.gift)}.`; }
    root.innerHTML = `<section class="bq-w pj-hero mp-h mp-acct" aria-label="${T("Mon abonnement")}"><div class="bq-wt"><small>${T("Ton accès")}</small><h2>${T(badge[1])}</h2><p>${line}${a.gift && a.kind !== "gift" && a.kind !== "admin" ? ` ${T("En plus, l'équipe t'a offert l'accès jusqu'au")} ${dateStr(a.gift)}.` : ""}</p>${actions || C.isAdmin ? `<div class="bq-wa">${C.isAdmin ? `<button type="button" data-mp-add="">Éditeur de fiches</button>` : actions}</div>` : ""}</div>${art("moteurs")}</section>`;
  }

  async function act(kind) {
    if (busy) return; busy = true;
    try {
      if (!C.user) { C.requireLogin(); return; }
      if (kind === "cancel" && !await window.MA.confirm(T("Résilier ton abonnement ? L'accès reste ouvert jusqu'à la fin de la période déjà payée."), { ok: "Résilier" })) return;
      const fn = { subscribe: "proCheckout", portal: "proPortal", cancel: "proCancel" }[kind];
      const r = await callFn(fn, { origin: location.origin + location.pathname });
      if (r && r.url) { if (kind === "subscribe") { try { sessionStorage.setItem("ma_pro_pending", "1"); } catch (_) { /* ignoré */ } } location.href = r.url; return; }
      await loadSub(true); paintAll();
      C.toast(T("C'est fait."), "ok");
    } catch (e) {
      const m = String((e && e.message) || "");
      if (/already subscribed/i.test(m)) { await loadSub(true); paintAll(); C.toast(T("Tu es déjà abonné."), "ok"); return; }
      C.toast(/signups closed/i.test(m) ? T("Les inscriptions ne sont pas encore ouvertes.") : T("Le paiement n'est pas disponible pour le moment. Réessaie plus tard."), "err");
    } finally { busy = false; }
  }

  function paintAll() {
    const ok = C && access().ok;   // une seule page : l'offre sans accès, le bandeau + l'explorateur avec accès
    if (ok) { const o = $("pro-offer"); if (o) o.innerHTML = ""; renderAccount(); renderExplorer(); }
    else { renderOffer(); const x = $("pro-account"), e = $("pro-explorer"); if (x) x.innerHTML = ""; if (e) e.innerHTML = ""; }
    paintChip();
  }
  function paintChip() {
    const b = $("pro-btn"); if (!b) return;
    if (/^#\/pro(\/|$)/.test(location.hash)) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    const a = C && C.user ? access() : null;
    b.classList.toggle("mp-on", !!(a && a.ok));
  }
  /** retour de la page de paiement : Stripe prévient le serveur (webhook) quelques secondes plus tard, on attend l'activation */
  async function waitActivation() {
    let wait = false; try { wait = sessionStorage.getItem("ma_pro_pending") === "1"; sessionStorage.removeItem("ma_pro_pending"); } catch (_) { /* ignoré */ }
    if (!wait || pending) return;
    pending = true; paintAll();
    for (let i = 0; i < 10 && !access().ok; i++) { await new Promise((r) => setTimeout(r, 1500)); await loadSub(true); }
    pending = false; paintAll();
  }
  async function enter() {
    await loadConfig(); await loadSub(true); paintAll(); countProps(); waitActivation();
    try { sessionStorage.removeItem("ma_pro_engine"); } catch (_) { /* ignoré */ }
  }

  window.MAPro = { modHtml: (m, l) => modHtml(m, l), carName: (c) => carName(c), access: () => (C ? access() : { kind: "out", ok: false }), cats: () => cats || defaults(), cfg: () => cfg, reload: async () => { await loadConfig(true); paintAll(); }, defaults, modsCache, fetchMods };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("pro", { enter });
    document.addEventListener("ma:auth", () => { subUid = ""; modsCache.clear(); allMods = null; if (/^#\/pro/.test(location.hash)) enter(); else loadSub(true).then(paintChip); });
    document.addEventListener("ma:route", () => paintChip());
    setTimeout(() => { loadConfig().then(() => loadSub()).then(paintChip).catch(() => {}); }, 1500);
    document.addEventListener("click", (e) => {
      const add = e.target.closest("[data-mp-add]");
      if (add && C.isAdmin) { openEditor({ carId: add.dataset.mpAdd }); return; }
      if (e.target.closest("[data-mp-propose]") && access().ok) { openEditor({}); return; } if (e.target.closest("[data-mp-props]") && C.isAdmin) { openEditor({ view: "props" }); return; }
      const ed = e.target.closest("[data-mp-edit]");
      if (ed && C.isAdmin) { openEditor({ editId: ed.dataset.mpEdit }); return; }
      if (e.target.closest("[data-mp-editor-close]")) { if (window.MAPro.admin) window.MAPro.admin.close(); return; }
      const b = e.target.closest("[data-mp]");
      if (b) { if (b.dataset.mp === "login") C.requireLogin(); else act(b.dataset.mp); return; }
      if (e.target.closest("[data-mp-all]")) { selCar = ""; const q = $("mp-q"); if (q) q.value = ""; renderExplorer(); return; }
      const o = e.target.closest("[data-mp-car]");
      if (o) { const res = $("mp-res"); if (res) res.innerHTML = ""; const car = C.carsById.get(o.dataset.mpCar); const q = $("mp-q"); if (q && car) q.value = carName(car); showMods(o.dataset.mpCar); }
    });
    document.addEventListener("input", (e) => { if (e.target.id === "mp-q") suggest(e.target.value); });
  });
})();
