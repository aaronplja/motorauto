/**
 * MOTORAUTO — Devine la voiture (#/quiz/devine) : une voiture mystère par jour et par difficulté, la même pour tous.
 * Un indice de plus après chaque erreur, plus de cristaux quand on trouve vite. La partie est tenue par le serveur
 * (quizSubmit, op « devine » et « devineGuess ») : la voiture n'est révélée qu'à la fin.
 */
(function () {
  "use strict";
  const G = window.MAGameCore, K = window.MA.train, T = K.T, esc = K.esc;
  const store = () => { try { const v = localStorage.getItem("ma_dv_lv"); return ["easy", "medium", "hard", "expert"].indexOf(v) >= 0 ? v : "medium"; } catch (_) { return "medium"; } };
  let C = null, box = null, s = { d: null, busy: false, err: "", msg: "", pool: null, brand: "", levels: [], level: store() };
  const $ = (id) => document.getElementById(id), norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const HINT = { country: "Pays d'origine", category: "Catégorie", decade: "Décennie", power: "Puissance", speed: "Vitesse maximale", zero: "0 à 100 km/h", letters: "Lettres dans le nom", initial: "Initiale de la marque", brand: "Marque" };
  const hint = (h) => (h.k === "decade" ? T("années") + " " + h.v : h.k === "power" ? h.v + " ch" : h.k === "speed" ? h.v + " km/h" : h.k === "zero" ? h.v + " s" : h.k === "country" || h.k === "category" ? T(h.v) : h.v);
  const on = () => !!box && C.Router.current() && C.Router.current().name === "quizgame" && (C.Router.current().params || {}).mode === "devine";

  async function load() {
    s.busy = true; s.err = ""; const lv = s.level;
    try { const d = await window.MAGameAPI.call("quizSubmit", { op: "devine", level: lv }); if (lv === s.level) s.d = d; } catch (e) { s.err = (e && e.message) || T("Impossible de charger la partie."); }
    s.busy = false; render();
  }
  /** un essai : cinq repères, justes ou non ; les flèches disent où chercher */
  function attempt(t) {
    const f = (ok, l, m, a) => `<li class="${ok ? "ok" : "ko"}" aria-label="${T(l)} : ${ok ? T("juste") : a || T("faux")}"><i aria-hidden="true">${ok ? "✓" : m}</i><small>${T(l)}</small></li>`;
    return `<li class="tn-try${t.ok ? " ok" : ""}"><b data-no-i18n>${esc(t.name)}</b>${t.ok ? "" : `<ul>${f(t.brand, "Marque", "✕")}${f(t.country, "Pays", "✕")}${f(t.category, "Type", "✕")}${f(t.year === 0, "Année", t.year > 0 ? "↑" : "↓", t.year > 0 ? T("plus récente") : T("plus ancienne"))}${f(t.power === 0, "Puissance", t.power > 0 ? "↑" : "↓", t.power > 0 ? T("plus puissante") : T("moins puissante"))}</ul>`}</li>`;
  }
  function render() {
    if (!on()) return; const d = s.d; K.run("page-quizgame", false);
    if (!C.user) { box.innerHTML = K.page(K.cover({ art: "devine", title: "Devine la voiture", text: T("Une voiture mystère par jour, la même pour tous.") }) + K.login("deviner la voiture du jour")); return; }
    if (d && d.levels) s.levels = d.levels;   // la barre reste affichée pendant un changement de difficulté
    const lv = s.levels.length ? K.sec("Difficulté", K.levels(s.levels.map((l) => [l.k, l.label, l.done ? T("Terminée") : `${l.max} ${T("essais")}`, l.done]), s.level, "data-dv-lv")) : "";
    if (!d) { box.innerHTML = K.page(K.cover({ art: "devine", title: "Devine la voiture" }) + (s.err ? `<p class="tn-err" role="alert">${esc(s.err)}</p>${K.go("data-dv-retry", "Réessayer")}` : `<p class="tn-tx" aria-busy="true">${T("Chargement…")}</p>`) + lv); if (!s.busy && !s.err) load(); return; }
    const hints = d.hints || [], ph = hints.find((h) => h.k === "photo"), blur = ph && K.photo(K.car(ph.v)), ans = d.answer && K.car(d.answer.id), text = hints.filter((h) => h.k !== "photo"), days = d.streak || 0;
    const head = d.done ? K.cover({ src: K.photo(ans), art: "devine", own: !!d.answer, title: d.answer ? d.answer.name : "Devine la voiture", lead: d.won ? `${T("Trouvée !")}` : T("Raté : c'était"), nums: [[d.won ? String(d.n) : "–", "/ " + d.max, "essais"], ["+" + (d.won ? d.reward : 0), "", "cristaux"], [String(days), "", days > 1 ? "jours de suite" : "jour de suite"]], text: s.msg ? esc(s.msg) : T("Reviens demain pour une nouvelle voiture."),
      act: `<div class="tn-acts">${d.answer ? `<a class="cta-btn fill-btn" href="#/voiture/${encodeURIComponent(d.answer.id)}">${T("Voir sa fiche")}</a>` : ""}<button type="button" class="cta-btn btn-ghost" data-dv-share>${T("Copier mon résultat")}</button></div>` })
      : K.cover({ src: blur || "", blur: true, art: "devine", title: "Devine la voiture", alt: blur ? T("Photo floutée de la voiture mystère") : "", nums: [[String(d.n + 1), "/ " + d.max, "essai"], [String((d.rewards || [])[Math.min(d.n, d.rewards.length - 1)] || 0), "", "cristaux à gagner"], [String(days), "", days > 1 ? "jours de suite" : "jour de suite"]] });
    const lock = locked(), brand = lock || s.brand || "";
    const form = d.done ? "" : K.sec("Ta proposition", `<form class="tn-f" data-dv-form autocomplete="off"><label class="${lock ? "ok" : ""}"><span>${T("Marque")}${lock ? ` <em>${T("trouvée")}</em>` : ""}</span><input id="dv-brand" type="text" value="${esc(brand)}" placeholder="${T("Marque")}" autocomplete="off" autocapitalize="off" spellcheck="false"${lock || s.busy ? " disabled" : ""}></label><ul class="tn-sg" id="dv-sugg-b" role="listbox"></ul>
      <label><span>${T("Modèle")}</span><input id="dv-model" type="text" placeholder="${brand ? T("Modèle") : T("Choisis d'abord la marque")}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"${brand && !s.busy ? "" : " disabled"}></label><ul class="tn-sg" id="dv-sugg" role="listbox"></ul></form>${s.msg ? `<p class="tn-err" role="alert">${esc(s.msg)}</p>` : ""}`);
    const clues = d.done || !text.length ? "" : K.sec("Indices", `<dl class="tn-k">${text.map((h) => `<div><dt>${T(HINT[h.k])}</dt><dd>${esc(hint(h))}</dd></div>`).join("")}</dl>`, { side: `${text.length + (ph ? 1 : 0)}` });
    box.innerHTML = K.page(head + (d.done ? lv : form + clues) + K.sec("Tes essais", (d.tries || []).length ? `<ol class="tn-tries">${d.tries.map(attempt).reverse().join("")}</ol>` : "", { note: d.done ? "" : T("Les flèches indiquent si la voiture cherchée est plus récente ou plus puissante (↑), ou l'inverse (↓).") }) + (d.done ? "" : lv)
      + K.sec("Ce que rapporte chaque essai", K.steps((d.rewards || []).map((v, i) => [`${i + 1}`, v, d.done ? (d.won && i === d.n - 1 ? "done" : "") : i === d.n ? "now" : i < d.n ? "off" : ""])), { note: T("Facile : voitures répandues et indices dès le départ. Expert : voitures rares, peu d'essais, plus de cristaux.") }));
    const f = $(lock ? "dv-model" : "dv-brand"); if (f && !s.busy && window.matchMedia && !window.matchMedia("(pointer: coarse)").matches) f.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ proposer une voiture : la marque, puis le modèle
  function pool() {
    if (!s.pool) s.pool = (C.cars || []).filter((c) => String(c.id).indexOf("~") < 0).map((c) => { const nm = K.name(c), fam = G.familyOf(c.brand) || c.brand, model = norm(nm).indexOf(norm(c.brand)) === 0 ? nm.slice(String(c.brand).length).trim() : nm; return { id: c.id, fam, model: model || nm, nf: norm(fam), n: norm(model || nm) }; });
    return s.pool;
  }
  /** marque déjà trouvée (une proposition de la bonne marque, ou l'indice « marque ») : elle ne change plus */
  function locked() {
    const d = s.d; if (!d) return ""; const good = (d.tries || []).find((t) => t.brand || t.ok), c = good && K.car(good.id); if (c) return G.familyOf(c.brand) || c.brand;
    const h = (d.hints || []).find((x) => x.k === "brand"); return h ? G.familyOf(h.v) || h.v : "";
  }
  const list = (id, l, attr, none) => { const ul = $(id); if (ul) ul.innerHTML = l === null ? "" : l.length ? l.map((x) => `<li role="option"><button type="button" ${attr}="${esc(x[0])}" data-no-i18n>${esc(x[1])}</button></li>`).join("") : `<li>${T(none)}</li>`; };
  function brands(v) {
    const q = norm(v).trim(); if (!q) { list("dv-sugg-b", null); return; }
    const m = new Map(); pool().forEach((c) => { if (!m.has(c.fam) && c.nf.includes(q)) m.set(c.fam, c.nf.indexOf(q) === 0 ? 0 : 1); });
    list("dv-sugg-b", Array.from(m).sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0], "fr")).slice(0, 8).map((x) => [x[0], x[0]]), "data-dv-brand", "Aucune marque trouvée.");
  }
  function setBrand(fam) { s.brand = fam; const b = $("dv-brand"), m = $("dv-model"); list("dv-sugg-b", null); if (b) b.value = fam; if (m) { m.disabled = false; m.placeholder = T("Modèle"); m.value = ""; m.focus(); } models(""); }
  function models(v) {
    const fam = locked() || s.brand; if (!fam) { list("dv-sugg", null); return; }
    const w = norm(v).trim().split(/\s+/).filter(Boolean), tried = new Set(((s.d && s.d.tries) || []).map((t) => t.id));
    list("dv-sugg", pool().filter((c) => c.fam === fam && !tried.has(c.id) && w.every((x) => c.n.includes(x))).slice(0, 12).map((c) => [c.id, c.model]), "data-dv-pick", "Aucune voiture trouvée.");
  }
  async function guess(id) {
    if (s.busy || !s.d || s.d.done) return; s.busy = true; s.msg = ""; s.brand = ""; render();
    try { const r = await window.MAGameAPI.call("quizSubmit", { op: "devineGuess", guess: id, level: s.level }); s.d = r; K.applyDoc(r); if (r.done && window.MAGame) window.MAGame.invalidate(); } catch (e) { s.msg = (e && e.message) || T("Impossible de valider ta proposition."); }
    s.busy = false; render(); if (s.d && s.d.done) K.top();
  }
  function share() {
    const d = s.d; if (!d || !d.done) return; const txt = "MOTORAUTO · " + T("Devine la voiture") + " · " + (d.won ? d.n : "X") + "/" + d.max + " · motorauto.fr", say = (m) => { s.msg = m; render(); };
    try { navigator.clipboard.writeText(txt).then(() => say(T("Résultat copié.")), () => say(txt)); } catch (_) { say(txt); }
  }
  window.MA.devine = { enter(el) { box = el; Object.assign(s, { d: null, err: "", msg: "", brand: "", pool: null }); render(); } };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("#quizgame-root button"); if (!b) return; const d = b.dataset;
      if (d.dvPick) guess(d.dvPick); else if (d.dvBrand) setBrand(d.dvBrand); else if ("dvShare" in d) share(); else if ("dvRetry" in d) { s.err = ""; s.d = null; render(); }
      else if (d.dvLv) { s.level = d.dvLv; try { localStorage.setItem("ma_dv_lv", s.level); } catch (_) { /* facultatif */ } Object.assign(s, { d: null, brand: "", msg: "", err: "" }); s.busy = false; load(); render(); }
    });
    document.addEventListener("input", (e) => { const t = e.target; if (t.id === "dv-brand") { s.brand = ""; const m = $("dv-model"); if (m) { m.disabled = true; m.value = ""; m.placeholder = T("Choisis d'abord la marque"); } list("dv-sugg", null); brands(t.value); } else if (t.id === "dv-model") models(t.value); });
    document.addEventListener("focusin", (e) => { if (e.target.id === "dv-model" && !e.target.value) models(""); });
    document.addEventListener("submit", (e) => { if (!e.target.matches("[data-dv-form]")) return; e.preventDefault(); const m = e.target.querySelector("[data-dv-pick]"), b = e.target.querySelector("[data-dv-brand]"); if (m) guess(m.dataset.dvPick); else if (b) setBrand(b.dataset.dvBrand); });
  });
})();
