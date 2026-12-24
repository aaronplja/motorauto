/**
 * MOTORAUTO — lecteur de stories plein écran (comme sur Instagram) : barres de progression, avance automatique,
 * toucher à droite / à gauche pour avancer / reculer, appui long pour mettre en pause, glisser vers le bas pour fermer.
 * Une story : { id, title, sub, thumb, start: () => n, slides: async () => [{ html, cls, ms, sub, wait, on }], onOpen }. Le contenu vient de js/home-stories.js
 * et de js/social/pilot-stories.js. Une page avec vidéo avance au rythme de la vidéo ; « wait » : la barre attend que l'image soit chargée.
 */
(function () {
  "use strict";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  let root = null, list = [], si = 0, slides = [], pi = 0, tok = 0, back = null, held = false, paused = false, typing = false, vid = null, wait = false, sound = true;
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = (s) => root.querySelector(s);
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.500"/><rect x="14" y="5" width="4" height="14" rx="1.500"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.500v13a1 1 0 0 0 1.500.9l10-6.500a1 1 0 0 0 0-1.800l-10-6.500A1 1 0 0 0 8 5.500z"/></svg>';
  const SND = (on) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${on ? "M4 9.500h3.500L12 6v12l-4.500-3.500H4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" : "M4 9.500h3.500L12 6v12l-4.500-3.500H4zM16 9.500l5 5M21 9.500l-5 5"}"/></svg>`;
  const arrow = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  function open(stories, index) {
    if (root) close();
    list = stories; back = document.activeElement; paused = false; held = false; typing = false;
    root = document.createElement("div"); root.className = "sty"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true");
    root.innerHTML = `<div class="sty-card" tabindex="-1"><div class="sty-body" aria-live="polite"></div><div class="sty-bars" aria-hidden="true"></div>
      <div class="sty-top"><span class="sty-th" aria-hidden="true"></span><a class="sty-ti"><b></b><small></small></a><button type="button" class="sty-b" data-sty="sound" hidden></button><button type="button" class="sty-b" data-sty="pause"></button><button type="button" class="sty-b" data-sty="close" aria-label="${T("Fermer")}">${X}</button></div>
      <button type="button" class="sty-nav prev" data-sty="prev" aria-label="${T("Précédent")}">${arrow("M15 5l-7 7 7 7")}</button><button type="button" class="sty-nav next" data-sty="next" aria-label="${T("Suivant")}">${arrow("M9 5l7 7-7 7")}</button></div>`;
    document.body.appendChild(root); document.documentElement.classList.add("sty-on");
    bind(); story(index || 0, null);
    q(".sty-card").focus({ preventScroll: true });
  }
  function close() {
    if (!root) return;
    tok++; if (vid) vid.pause(); vid = null; wait = false; root.remove(); root = null; slides = []; document.documentElement.classList.remove("sty-on"); document.dispatchEvent(new CustomEvent("ma:storyclose"));
    if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (_) { /* rien */ }
  }
  async function story(i, at) {
    if (i < 0) { show(0); return; }
    if (i >= list.length) { close(); return; }
    const my = ++tok, s = list[i]; if (vid) vid.pause(); vid = null; wait = false; si = i; slides = []; pi = 0;
    root.setAttribute("aria-label", s.title); q(".sty-ti b").textContent = s.title; q(".sty-ti small").textContent = s.sub || ""; q(".sty-th").innerHTML = s.thumb || ""; const who = q(".sty-ti"); if (s.href) who.setAttribute("href", s.href); else who.removeAttribute("href");
    q(".sty-bars").innerHTML = "<i></i>"; q(".sty-body").innerHTML = '<div class="sty-slide sty-wait" aria-busy="true"><span class="sty-spin"></span></div>';
    if (s.onOpen) s.onOpen();
    let r = null; try { r = await s.slides(); } catch (e) { console.warn("Story :", e && e.message); }
    if (my !== tok || !root) return;
    slides = r && r.length ? r : [{ cls: "st-plain", html: `<div class="st-mid"><p class="st-lead">${T("Contenu indisponible pour l'instant.")}</p></div>` }];
    q(".sty-bars").innerHTML = slides.map(() => "<i><u></u></i>").join(""); q(".sty-bars").classList.toggle("many", slides.length > 14);
    show(at === null ? (s.start ? s.start() : 0) : at < 0 ? slides.length - 1 : at);
  }
  function show(n) {
    if (!root || !slides.length) return;
    pi = Math.max(0, Math.min(n, slides.length - 1));
    const s = slides[pi], b = q(".sty-body"); if (vid) vid.pause();
    b.innerHTML = `<div class="sty-slide ${s.cls || ""}">${s.html}</div>`; if (s.sub != null) q(".sty-ti small").textContent = s.sub;
    if (window.MAIcons && s.icons) window.MAIcons.apply(b);
    Array.from(q(".sty-bars").children).forEach((x, k) => {
      const u = x.firstElementChild; x.className = k < pi ? "done" : k === pi ? "now" : "";
      u.style.animation = "none"; if (k === pi) { void u.offsetWidth; u.style.animation = ""; u.style.animationDuration = (s.ms || 6000) + "ms"; }
    });
    media(s, b); sync(); if (s.on) s.on();
    const nx = slides[pi + 1], nu = nx ? nx.img : list[si + 1] && list[si + 1].first; if (nu) { const im = new Image(); im.src = nu; if (im.decode) im.decode().catch(() => {}); }   // la suivante est prête avant qu'on y arrive
    document.dispatchEvent(new CustomEvent("ma:story", { detail: { story: list[si].id, slide: pi } }));
  }
  /** photo ou vidéo d'un pilote : la barre n'avance que lorsque l'image est là, ou que la vidéo joue vraiment */
  function media(s, b) {
    const v = b.querySelector("video"), im = s.wait && !v ? b.querySelector("img") : null; vid = v; wait = !!v || !!(im && !im.complete); q('[data-sty="sound"]').hidden = !v || "mute" in v.dataset;
    const set = (el, x) => () => { if (!root || !el.isConnected) return; wait = x; sync(); };
    if (im) { wait = true; const go = () => { im.classList.add("in"); set(im, false)(); }, ok = () => (im.decode ? im.decode().then(go, go) : go()); if (im.complete && im.naturalWidth) ok(); else { im.addEventListener("load", ok); im.addEventListener("error", go); } }
    if (v) { v.addEventListener("playing", set(v, false)); v.addEventListener("waiting", set(v, true)); v.addEventListener("error", set(v, false)); v.addEventListener("ended", () => { if (vid === v && !calm()) next(); }); }
  }
  function play(v) {
    v.muted = !sound || "mute" in v.dataset; const r = v.play();
    if (r && r.catch) r.catch((e) => { if (vid !== v || !e || e.name !== "NotAllowedError" || v.muted) return; sound = false; v.muted = true; sync(); });   // son refusé par le navigateur : on lit sans le son
  }
  const next = () => (pi < slides.length - 1 ? show(pi + 1) : story(si + 1, null));
  const prev = () => (pi > 0 ? show(pi - 1) : si > 0 ? story(si - 1, -1) : show(0));
  function sync() {
    if (!root) return;
    const stop = paused || held || typing || document.hidden || calm() || wait; root.classList.toggle("sty-stop", stop); root.classList.toggle("sty-load", wait);
    const p = q('[data-sty="pause"]'); p.hidden = calm(); p.innerHTML = paused ? PLAY : PAUSE; p.setAttribute("aria-label", paused ? T("Lecture") : T("Pause"));
    if (!vid) return; if (vid) p.hidden = false; const m = q('[data-sty="sound"]'); m.innerHTML = SND(sound); m.setAttribute("aria-label", T(sound ? "Couper le son" : "Activer le son"));
    if (vid.error || vid.ended) return; if (paused || held || typing || document.hidden) vid.pause(); else if (vid.paused) play(vid);
  }
  function bind() {
    const card = q(".sty-card"), free = (t) => !!t.closest("a[href], button, label, input, form"); let p = null;
    card.addEventListener("animationend", (e) => { if (e.target.tagName === "U" && e.target.parentElement.classList.contains("now") && !(vid && !vid.error)) next(); });
    card.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sty]"); if (b) { const k = b.dataset.sty; if (k === "close") close(); else if (k === "next") next(); else if (k === "prev") prev(); else if (k === "sound") { sound = !sound; if (vid) vid.muted = !sound || "mute" in vid.dataset; sync(); } else { paused = !paused; sync(); } return; }
      if (e.target.closest('a[href^="#"]')) setTimeout(close, 0);
    });
    card.addEventListener("pointerdown", (e) => { if (free(e.target) || (e.button && e.button !== 0)) return; if (typing) { e.preventDefault(); document.activeElement.blur(); return; } p = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId }; held = true; sync(); });
    card.addEventListener("pointermove", (e) => { if (!p || e.pointerId !== p.id) return; const dy = e.clientY - p.y, dx = e.clientX - p.x; if (dy > 12 && dy > Math.abs(dx)) { card.style.transition = "none"; card.style.transform = `translateY(${dy * .7}px) scale(${Math.max(.86, 1 - dy / 1600)})`; } });
    const up = (e) => {
      if (!p || e.pointerId !== p.id) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, dt = Date.now() - p.t, cancel = e.type === "pointercancel"; p = null; held = false; card.style.transition = card.style.transform = "";
      if (dy > 110 && dy > Math.abs(dx)) { close(); return; }
      if (!cancel && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) story(si + 1, null); else if (si > 0) story(si - 1, null); else sync(); return; }
      if (!cancel && dt < 350 && Math.abs(dx) < 12 && Math.abs(dy) < 12) { const r = card.getBoundingClientRect(); if (e.clientX - r.left < r.width * .32) prev(); else next(); return; }
      sync();
    };
    card.addEventListener("pointerup", up); card.addEventListener("pointercancel", up);
    card.addEventListener("contextmenu", (e) => { if (!free(e.target)) e.preventDefault(); });
    // réponse en cours d'écriture : la story attend, le champ se place au-dessus du clavier
    let full = [0, 0]; const vv = window.visualViewport, kb = () => { if (!root) return; const h = card.clientHeight, w = innerWidth; if (h > full[0] || w !== full[1]) { full = [h, w]; root.style.setProperty("--full", h + "px"); } root.style.setProperty("--kb", (typing && vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0) + "px"); };
    const write = (on) => { if (!root || typing === on) return; typing = on; root.classList.toggle("sty-typing", on); kb(); sync(); };
    card.addEventListener("focusin", (e) => write(e.target.matches("input"))); card.addEventListener("focusout", (e) => { if (e.target.matches("input")) setTimeout(() => { if (root && !(document.activeElement && document.activeElement.matches(".sty input"))) write(false); }, 0); });
    kb(); if (vv) { const mine = root, go = () => { if (root === mine) kb(); else { vv.removeEventListener("resize", go); vv.removeEventListener("scroll", go); } }; vv.addEventListener("resize", go); vv.addEventListener("scroll", go); }
    root.addEventListener("pointerdown", (e) => { if (e.target === root) { e.preventDefault(); root.dataset.out = "1"; } });
    root.addEventListener("click", (e) => { if (e.target === root && root.dataset.out) close(); });
  }
  document.addEventListener("keydown", (e) => {
    if (!root) return;
    const k = e.key, on = document.activeElement;
    if (typing && k !== "Tab") { if (k === "Escape") { e.stopPropagation(); on.blur(); } return; }
    if (k === "Escape") { e.stopPropagation(); close(); } else if (k === "ArrowRight") next(); else if (k === "ArrowLeft") prev();
    else if (k === " " && !(on && root.contains(on) && on.closest("a, button, input"))) { e.preventDefault(); paused = !paused; sync(); }
    else if (k === "Tab") {
      const f = Array.from(root.querySelectorAll("a[href], button, input")).filter((x) => x.offsetParent !== null && !x.disabled); if (!f.length) return;
      const a = f[0], z = f[f.length - 1]; if (!root.contains(on)) { e.preventDefault(); a.focus(); } else if (e.shiftKey && on === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && on === z) { e.preventDefault(); a.focus(); }
    }
  }, true);
  document.addEventListener("visibilitychange", sync); window.addEventListener("hashchange", close);
  window.MA.register("Stories", { open, close, isOpen: () => !!root, patch: (n, html) => { if (!slides[n]) return; slides[n].html = html; if (root && n === pi) { const el = q(".sty-slide"); if (el) el.innerHTML = html; } }, current: () => (root ? list[si].id : "") });
})();
