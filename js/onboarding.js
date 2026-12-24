/**
 * MOTORAUTO — connexion et inscription en plein écran (#/bienvenue), à la place de l'ancien accueil visiteur.
 *  • Sans compte, seules les pages OPEN restent ouvertes (catalogue, fiches, posts et profils partagés, pages légales) ; tout le reste mène ici.
 *  • Inscription en 6 étapes : compte → nom de pilote → photo → voiture → clair/sombre → bienvenue.
 *  • Le document users/{uid} n'est créé qu'avec le nom de pilote (MAApp.createProfile) : un compte sans profil revient donc à cette étape.
 *    Les étapes suivantes sont mémorisées sur l'appareil (ma_ob) pour reprendre là où on s'était arrêté.
 */
(function () {
  "use strict";
  const OPEN = new Set(["welcome", "cathub", "catalog", "car", "engines", "engine", "magazines", "brand", "timeline", "compare", "post", "posts", "tag", "pilot", "contact", "legal", "about", "notfound"]);
  const STEPS = ["auth", "name", "photo", "car", "theme", "done"], KEY = "ma_ob";
  const AVATARS = ["casque-petrole", "casque-orange", "casque-violet", "jante", "volant", "rotor", "compteur", "piston"];
  let C = null, settled = false, step = "start", mode = "signup", wanted = "", pick = null, avatar = "", nameT = 0, nameTok = 0, busy = false;
  const $ = (id) => document.getElementById(id), T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const ls = { get: () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) { return null; } }, set: (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (_) { /* ignoré */ } } };
  const hint = () => { try { return localStorage.getItem("ma_in") === "1"; } catch (_) { return false; } };
  /** étape à reprendre pour le compte connecté ("" = inscription terminée) */
  function pending() {
    if (!C.user) return ""; if (window.MAApp.needsSetup()) return "name";
    const s = ls.get(); return s && s.u === C.user.uid && STEPS.indexOf(s.s) > 1 ? s.s : "";
  }
  function gate(route) {
    if (route.name === "welcome") return settled && C.user && !pending() && STEPS.indexOf(step) < 1 ? (take() || "/") : "";
    if (OPEN.has(route.name) || (C.user && !pending()) || (!settled && hint())) return "";
    if (!C.user || route.path !== "/") wanted = route.path === "/" ? "" : route.path;
    return "/bienvenue";
  }
  const take = () => { const w = wanted; wanted = ""; return w; };

  // ------------------------------------------------------------------ affichage
  function show(s, back) {
    const ob = $("ob"); if (!ob) return; const changed = step !== s; step = s; ob.dataset.step = s; ob.dataset.mode = mode;
    ob.classList.toggle("rev", !!back);
    ob.querySelectorAll(".ob-s").forEach((x) => { x.hidden = x.dataset.s !== s; });
    const i = s === "auth" && mode === "login" ? -1 : STEPS.indexOf(s), bar = $("ob-bar"); bar.hidden = i < 0; bar.setAttribute("aria-valuenow", String(i + 1)); bar.querySelectorAll("i").forEach((x, k) => x.classList.toggle("on", k <= i));
    ob.querySelector("[data-ob-back]").hidden = !["auth", "car", "theme"].includes(s);
    if (C.user && i > 1) ls.set({ u: C.user.uid, s });
    if (s === "name") enterName(); if (s === "photo") drawPhoto(); if (s === "car") drawCar(); if (s === "theme") drawTheme();
    if (s === "done") { ls.set(null); $("ob-who").textContent = C.pilotName(); ob.querySelector('[data-ob-end=""]').textContent = T(wanted ? "Reprendre où j'en étais" : "Découvrir l'accueil"); }
    if (changed) { window.scrollTo(0, 0); const h = ob.querySelector(`.ob-s[data-s="${s}"] :is(h1, h2)`); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  }
  const next = () => show(STEPS[STEPS.indexOf(step) + 1]);
  /** quelqu'un clique sur une action réservée aux comptes : on vient ici puis on retourne là où il était */
  function ask(d) {
    wanted = d.path || (C.Router.is("welcome") || C.Router.is("home") ? wanted : location.hash.replace(/^#/, "")); mode = d.mode === "login" ? "login" : "signup";
    const r = $("auth-reason"); r.textContent = d.reason ? T(d.reason) : ""; r.hidden = !d.reason;
    if (d.mode) { step = "auth"; if (C.Router.is("welcome")) show("auth"); } else step = "start";
    C.Router.go("/bienvenue");
  }
  function enter() { const p = pending(); show(p || (C.user ? "done" : step === "auth" ? "auth" : "start")); }
  function onAuth() {
    settled = true; const p = pending(); cta();
    if (C.user && document.body.classList.contains("ma-maint-login")) document.body.classList.remove("ma-maint-login");
    if (!C.Router.is("welcome")) return;
    if (!C.user) { if (STEPS.indexOf(step) > 0) { step = "start"; show("start"); } return; }
    if (p) { if (step !== p && (STEPS.indexOf(step) < 1)) show(p); } else if (step !== "done") C.Router.go(take() || "/", { replace: true });
  }
  /** visiteur sur une page ouverte : invitation toujours visible, au-dessus de la barre du bas */
  function cta() {
    let b = $("ob-cta"); const r = C.Router.current(), on = settled && !!r && r.name !== "welcome" && r.name !== "legal" && (!C.user || !!pending());
    if (!b) { if (!on) return; b = document.createElement("div"); b.id = "ob-cta"; b.innerHTML = `<svg viewBox="-105 -105 210 210" aria-hidden="true"><use href="#ma-rotor-p"/></svg><span>${T("Rejoins les pilotes MOTORAUTO")}</span><button type="button" class="cta-btn fill-btn" data-ob-cta></button>`; document.body.appendChild(b); }
    b.hidden = !on; b.querySelector("button").textContent = T(C.user ? "Terminer mon inscription" : "Créer mon compte");
  }

  // ------------------------------------------------------------------ nom de pilote
  function enterName() {
    const i = $("ob-name"), s = ls.get(); $("ob-consent2-row").hidden = !!(s && s.c);
    if (!i.value && C.user.displayName) { i.value = C.user.displayName.replace(/[^\p{L}\p{N}_. -]/gu, "").trim().slice(0, 24); checkName(); }
  }
  function nameState(k, msg) { const f = $("ob-name").parentElement, m = $("ob-name-msg"); f.dataset.k = k; m.dataset.k = k; m.textContent = msg ? T(msg) : ""; nameBtn(); }
  function nameBtn() { const r = $("ob-consent2-row"); $("ob-name-go").disabled = busy || $("ob-name").parentElement.dataset.k !== "ok" || (!r.hidden && !$("ob-consent2").checked); }
  function checkName() {
    clearTimeout(nameT); const v = $("ob-name").value.trim(), tok = ++nameTok; if (!v) { nameState("", ""); return; }
    const e = window.MAApp.validateUsername(v); if (e) { nameState("bad", e); return; }
    nameState("wait", "Vérification…");
    nameT = setTimeout(async () => { try { const t = await window.MAApp.isUsernameTaken(v, C.user && C.user.uid); if (tok === nameTok) nameState(t ? "bad" : "ok", t ? "Ce nom est déjà pris." : "Ce nom est disponible."); } catch (_) { if (tok === nameTok) nameState("bad", "Vérification impossible : regarde ta connexion."); } }, 350);
  }
  async function saveName(e) {
    e.preventDefault(); if (busy || $("ob-name-go").disabled) return; busy = true; nameBtn(); window.MA.busy($("ob-name-go"), true);
    ls.set({ u: C.user.uid, s: "photo", c: 1 });   // createProfile prévient tout le site : la suite de l'inscription doit déjà être connue
    try { await window.MAApp.createProfile($("ob-name").value.trim()); step = "name"; next(); }
    catch (er) { nameState("bad", /déjà/.test(String(er && er.message)) ? "Ce nom est déjà pris." : "Enregistrement impossible : réessaie dans un instant."); console.warn("Profil :", er && er.message); }
    busy = false; window.MA.busy($("ob-name-go"), false); nameBtn();
  }

  // ------------------------------------------------------------------ photo de profil
  const avUrl = (n) => (/^https:$/.test(location.protocol) ? location.origin : "https://motorauto.fr") + "/assets/avatars/" + n + ".png";
  function drawPhoto() {
    const box = $("ob-avs"); if (!avatar) avatar = (C.profile && C.profile.avatar) || "";
    if (!box.children.length) box.innerHTML = AVATARS.map((n, i) => `<button type="button" data-ob-av="${n}" aria-label="${T("Avatar")} ${i + 1}"><img src="assets/avatars/${n}.png" alt="" width="80" height="80" loading="lazy"></button>`).join("");
    box.querySelectorAll("button").forEach((b) => { const on = avatar === avUrl(b.dataset.obAv); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    const im = $("ob-av"), ready = AVATARS.find((n) => avatar === avUrl(n)), u = ready ? "assets/avatars/" + ready + ".png" : C.safeUrl(avatar); im.hidden = !u; if (u) im.src = u; $("ob-photo-go").hidden = !u;
  }
  async function setAv(v) {
    if (busy) return; busy = true; const box = document.querySelector(".ob-av"); box.classList.add("load");
    try { avatar = await window.MAApp.setAvatar(v); drawPhoto(); } catch (e) { C.toast(T("Envoi impossible : ") + (e && e.message), "err"); }
    busy = false; box.classList.remove("load");
  }

  // ------------------------------------------------------------------ première voiture
  const nameOf = (c) => { const b = String(c.brand || ""), m = String(c.model || ""); return [b && m.toLowerCase().startsWith(b.toLowerCase() + " ") ? "" : b, m].filter(Boolean).join(" ").replace(/\s*\(.*$/, ""); };
  function drawCar() {
    $("ob-car-find").hidden = !!pick; $("ob-car-sel").hidden = !pick; $("ob-car-go").hidden = !pick;
    if (!pick) { search(); return; }
    const im = pick.src || C.safeUrl(pick.img || "") || "";
    $("ob-car-sel").innerHTML = `<div class="ob-car">${im ? `<img src="${C.esc(im)}" alt="" data-fallback="car">` : `<i>${window.MAEmoji && window.MAEmoji.hubArt ? window.MAEmoji.hubArt.vehicules() : ""}</i>`}<div><b>${C.esc(pick.name)}</b><small>${C.esc(pick.sub || "")}</small></div></div><div class="ob-two"><button type="button" class="cta-btn btn-ghost" data-ob-carphoto>${T(pick.file ? "Changer la photo" : "Mettre ma photo")}</button><button type="button" class="cta-btn btn-ghost" data-ob-carx>${T("Changer de voiture")}</button></div>`;
  }
  function search() {
    const v = $("ob-car-q").value.trim(), box = $("ob-car-res"); if (v.length < 2) { box.innerHTML = ""; return; }
    const L = C.cars.filter((c) => window.MA.matchesQuery(c, v)).slice(0, 5);
    box.innerHTML = L.map((c) => `<button type="button" data-ob-car="${C.esc(c.id)}"><img src="${C.esc(C.safeUrl(c.image) || "")}" alt="" loading="lazy" data-fallback="car"><span><b>${C.esc(nameOf(c))}</b><small>${C.esc([c.years, c.stats && c.stats.power ? c.stats.power + " ch" : ""].filter(Boolean).join(" · "))}</small></span></button>`).join("") + `<button type="button" class="free" data-ob-free><span><b>${C.esc(v)}</b><small>${T("Ma voiture n'est pas dans la liste : garder ce nom")}</small></span></button>`;
  }
  async function saveCar() {
    if (!pick || busy) return; busy = true; const b = $("ob-car-go"); window.MA.busy(b, true); b.disabled = true;
    try { await window.MAApp.addFirstCar(pick); if (pick.src) URL.revokeObjectURL(pick.src); pick = null; next(); }
    catch (e) { C.toast(T("Enregistrement impossible : réessaie dans un instant."), "err"); console.warn("Voiture :", e && e.message); }
    busy = false; b.disabled = false; window.MA.busy(b, false);
  }
  function drawTheme() { const c = document.documentElement.dataset.theme; document.querySelectorAll("[data-ob-theme]").forEach((b) => { const on = b.dataset.obTheme === c; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }); }

  // Google et Apple : la case doit être cochée à l'inscription (écouté avant js/native.js et js/app.js)
  window.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("#google-login-btn, #apple-login-btn"); if (!b || !C) return; $("ob-auth-err").textContent = "";
    if (mode === "signup" && !$("ob-consent").checked) { e.preventDefault(); e.stopImmediatePropagation(); needConsent(); }
  }, true);
  function needConsent() { $("ob-auth-err").textContent = T("Coche d'abord la case ci-dessus pour continuer."); $("ob-consent").focus(); }

  window.MA.register("Onboarding", { ask, consentOk: () => { if ($("ob-consent").checked) return true; needConsent(); return false; } });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; const R = ctx.Router;
    // liens partagés et pages lues par Google (?car=…) : la bonne page s'ouvre tout de suite, sans passer par la connexion
    try {
      const q = new URLSearchParams(location.search), id = q.get("car"), pil = q.get("pilot"), to = id ? "/voiture/" + encodeURIComponent(id) : pil ? "/pilote/" + encodeURIComponent(pil) : "";
      if (!location.hash || location.hash === "#/") { if (to) history.replaceState(null, "", location.pathname + "#" + to); else if (["q", "categorie", "style", "marque", "tri", "de", "a"].some((k) => q.get(k))) history.replaceState(null, "", location.pathname + location.search + "#/catalogue/vehicules"); }
    } catch (_) { /* adresse illisible : accueil */ }
    R.setGate(gate); R.register("welcome", { enter });
    document.addEventListener("ma:auth", onAuth); document.addEventListener("ma:route", () => setTimeout(cta, 0));
    document.addEventListener("ma:login", (e) => ask(e.detail || {}));
    $("ob-name").addEventListener("input", checkName); $("ob-consent2").addEventListener("change", nameBtn); $("ob-name-form").addEventListener("submit", saveName);
    $("ob-consent").addEventListener("change", (e) => { ls.set(e.target.checked ? { c: 1 } : null); if (e.target.checked) $("ob-auth-err").textContent = ""; });
    $("ob-photo-file").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) setAv(f); });
    $("ob-car-file").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f || !pick) return; if (pick.src) URL.revokeObjectURL(pick.src); pick.file = f; pick.src = URL.createObjectURL(f); drawCar(); });
    $("ob-car-q").addEventListener("input", search);
    document.addEventListener("click", (e) => {
      const b = (s) => e.target.closest && e.target.closest(s); let x;
      if (b("[data-ob-cta]")) { ask({}); if (!C.user) { mode = "signup"; show("auth"); } return; }
      if (!b("#page-welcome")) return;
      if ((x = b("[data-ob-go]"))) { mode = x.dataset.obGo; show("auth"); }
      else if (b("[data-ob-swap]")) { mode = mode === "login" ? "signup" : "login"; $("ob-auth-err").textContent = ""; show("auth"); }
      else if (b("[data-ob-back]")) show(step === "auth" ? "start" : STEPS[STEPS.indexOf(step) - 1], true);
      else if (b("[data-ob-logout]")) ctx.auth.signOut();
      else if (b("[data-ob-photo]")) $("ob-photo-file").click();
      else if ((x = b("[data-ob-av]"))) setAv(avUrl(x.dataset.obAv));
      else if (b("[data-ob-next]") || b("[data-ob-skip]")) next();
      else if ((x = b("[data-ob-car]"))) { const c = ctx.carsById.get(x.dataset.obCar); pick = { id: c.id, name: nameOf(c), sub: c.years || "", img: c.image, power: (c.stats && c.stats.power) || 0 }; drawCar(); }
      else if (b("[data-ob-free]")) { pick = { id: "", name: $("ob-car-q").value.trim().slice(0, 80), sub: "", power: 0 }; drawCar(); }
      else if (b("[data-ob-carx]")) { pick = null; drawCar(); } else if (b("[data-ob-carphoto]")) $("ob-car-file").click(); else if (b("#ob-car-go")) saveCar();
      else if ((x = b("[data-ob-theme]"))) { window.MA.applyTheme(x.dataset.obTheme); window.MA.store.set("motorauto_theme", x.dataset.obTheme); drawTheme(); }
      else if ((x = b("[data-ob-end]"))) { const to = x.dataset.obEnd || take() || "/"; wanted = ""; step = "start"; R.go(to, { replace: true }); }
    });
  });
})();
