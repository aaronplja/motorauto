/**
 * MOTORAUTO — création d'une story (chargé à la demande, groupe « story » de scripts/build.js).
 * Départ : appareil photo (photo ou vidéo), galerie, grille de photos, texte. Puis : textes et images à déplacer, agrandir et tourner au doigt, fond, durée, publication.
 * Tout est exprimé dans un repère de 1080 × 1920. Chaque texte est dessiné une seule fois dans un canevas, utilisé à l'écran ET dans l'image finale : on publie exactement ce qu'on voit.
 */
(function () {
  "use strict";
  const W = 1080, H = 1920, MAXV = 100 * 1024 * 1024, MAXS = 60, MAXL = 12;
  const PAL = [["#0f7f96", "#07414e"], ["#23272d", "#050607"], ["#e2662a", "#8c1f12"], ["#1f9d63", "#0b3d26"], ["#7b3ff2", "#35147a"], ["#d6336c", "#641437"], ["#f6f1e6", "#ddd3be"]];
  const INK = ["#ffffff", "#111417", "#0f7f96", "#e8743b", "#ffc247", "#2fbf71", "#e5383b", "#ff8fb3"];
  const FONTS = [["Moderne", "700", "Inter, system-ui, sans-serif"], ["Titre", "400", "Unbounded, 'Arial Black', sans-serif"], ["Élégant", "italic 700", "Georgia, 'Times New Roman', serif"], ["Machine", "700", "ui-monospace, Menlo, Consolas, monospace"]];
  const GRIDS = [[[0, 0, 1, .5], [0, .5, 1, .5]], [[0, 0, .5, 1], [.5, 0, .5, 1]], [[0, 0, 1, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]], [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], [[0, 0, .5, 1 / 3], [.5, 0, .5, 1 / 3], [0, 1 / 3, .5, 1 / 3], [.5, 1 / 3, .5, 1 / 3], [0, 2 / 3, .5, 1 / 3], [.5, 2 / 3, .5, 1 / 3]]];
  const LIFE = [[12, "12 h"], [24, "24 h"], [48, "2 jours"]];
  const P = { cam: '<path d="M4 8h3l1.500-2.500h7L17 8h3a1 1 0 0 1 1 1v9.500a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.500" r="3.600"/>', pic: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.500" cy="10" r="1.600"/><path d="M4 17l5-4.500 3.500 3 3-2.500 4.500 4"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>', text: '<path d="M5 6V5h14v1M12 5v14M9 19h6"/>', share: '<path d="M12 15V4M8 7.500L12 3.500l4 4M6 11.500H5a1.500 1.500 0 0 0-1.500 1.500v6A1.500 1.500 0 0 0 5 20.500h14a1.500 1.500 0 0 0 1.500-1.500v-6a1.500 1.500 0 0 0-1.500-1.500h-1"/>', poll: '<path d="M4 6h9M4 12h16M4 18h6" stroke-width="3.400"/>', bg: '<path d="M12 3.500s6 6.300 6 10.500a6 6 0 0 1-12 0c0-4.200 6-10.500 6-10.500z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', flip: '<path d="M4 12a8 8 0 0 1 13.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.600L4 15.500M4 20v-4.500h4.500"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', less: '<path d="M5 12h14"/>', more: '<path d="M12 5v14M5 12h14"/>', turn: '<path d="M20 12a8 8 0 1 1-2.500-5.800L20 8.500M20 4v4.500h-4.500"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>', on: '<path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', off: '<path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4zM16 9.500l5 5M21 9.500l-5 5"/>' };
  let C = null, S = null, R = null, back = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => C.esc(String(s == null ? "" : s));
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
  const q = (s) => R.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), err = (m) => C.toast(T(m), "err");
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const toBlob = (c, type, k) => new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("image"))), type, k));

  // ------------------------------------------------------------------ ouverture, étapes, fermeture
  function open(o) {
    if (R) shut(); back = document.activeElement;
    S = { step: "", bg: null, layers: [], pal: 0, auto: null, hours: 24, aud: savedAud(), moto: { name: "MOTORAUTO", days: 7, blob: null, src: "" }, sel: null, busy: false, cells: [], grid: 0, n: 0 };
    R = document.createElement("div"); R.className = "sm"; R.setAttribute("role", "dialog"); R.setAttribute("aria-modal", "true"); R.setAttribute("aria-label", T("Nouvelle story"));
    R.innerHTML = `<div class="sm-stage" tabindex="-1"></div><div class="sm-bar"></div><input type="file" data-smf="any" accept="image/*,video/*" hidden><input type="file" data-smf="layer" accept="image/*" hidden><input type="file" data-smf="cell" accept="image/*" multiple hidden><input type="file" data-smf="shot" accept="image/*" capture="environment" hidden><input type="file" data-smf="film" accept="video/*" capture="environment" hidden>`;
    document.body.appendChild(R); document.documentElement.classList.add("sty-on");
    R.addEventListener("click", click); R.addEventListener("change", picked); gestures(q(".sm-stage")); start(); if (o && o.share) { S.share = Object.assign({ y: 46 }, o.share); edit(); } if (o && o.image) setImage(o.image); q(".sm-stage").focus({ preventScroll: true });
  }
  const savedAud = () => { try { return localStorage.getItem("ma_story_aud") === "fol" ? "fol" : "all"; } catch (_) { return "all"; } };
  function shut() {
    if (!R) return; stopCam(); if (S && S.bg) drop(S.bg); if (S && S.moto.src) URL.revokeObjectURL(S.moto.src); R.remove(); R = null; S = null; document.documentElement.classList.remove("sty-on");
    if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
  }
  const drop = (b) => { if (b && b.src) { if (b.el) b.el.pause(); URL.revokeObjectURL(b.src); } };
  async function leave() { if (!S || S.busy) return; if (S.step === "edit" || S.cells.some((c) => c && c.cv)) { const r = R; if (!(await C.MA.confirm(T("Abandonner cette story ?"), { ok: T("Abandonner"), danger: true })) || R !== r) return; } shut(); }
  const top = (k, a) => `<button type="button" class="sm-ic" data-sm="${k}" aria-label="${a}">${svg(k === "close" ? "x" : "back")}</button>`;
  function start() {
    stopCam(); q(".sm-bar").inert = false; S.step = "start"; S.cells = []; if (S.bg) drop(S.bg); S.bg = null; S.layers = []; S.poll = null; S.share = null; S.sel = null;
    const b = (k, ic, t, d) => `<button type="button" data-sm="${k}"><i>${svg(ic)}</i><b>${t}</b><small>${d}</small></button>`;
    q(".sm-stage").innerHTML = `<div class="sm-top">${top("close", T("Fermer"))}</div><div class="sm-start"><h2>${T("Nouvelle story")}</h2><div class="sm-pick">${b("cam", "cam", T("Appareil photo"), T("Photo ou vidéo, tout de suite"))}${b("gal", "pic", T("Galerie"), T("Une photo ou une vidéo"))}${b("grid", "grid", T("Grille"), T("2 à 6 photos ensemble"))}${b("text", "text", T("Texte"), T("Sur un fond de couleur"))}${b("newshare", "share", T("Partager"), T("Carte, voiture, pack, chrono ou post"))}</div></div>`;
    q(".sm-bar").innerHTML = "";
  }

  // ------------------------------------------------------------------ appareil photo
  let stream = null, rec = null, camTok = 0, recT = 0;
  function stopCam() { camTok++; clearInterval(recT); if (rec && rec.state !== "inactive") { rec.onstop = null; try { rec.stop(); } catch (_) { /* déjà arrêté */ } } rec = null; if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; }
  function cam(mode, face) {
    q(".sm-bar").inert = false; S.step = "cam"; S.mode = mode || "photo"; S.face = face || S.face || "environment";
    q(".sm-stage").innerHTML = `<video class="sm-live${S.face === "user" ? " mir" : ""}" playsinline muted autoplay></video><div class="sm-top">${top("back", T("Retour"))}<span class="sm-time" hidden>0:00</span><button type="button" class="sm-ic" data-sm="flip" aria-label="${T("Changer de caméra")}">${svg("flip")}</button></div><div class="sm-cam"><button type="button" class="sm-shot${S.mode === "video" ? " vid" : ""}" data-sm="shot" aria-label="${T(S.mode === "video" ? "Filmer" : "Prendre la photo")}" disabled><i></i></button></div>`;
    q(".sm-bar").innerHTML = `<div class="sm-seg" role="group" aria-label="${T("Photo ou vidéo")}">${[["photo", "Photo"], ["video", "Vidéo"]].map((m) => `<button type="button" data-sm-mode="${m[0]}" aria-pressed="${m[0] === S.mode}">${T(m[1])}</button>`).join("")}</div>`;
    live();
  }
  async function live() {
    stopCam(); const my = camTok; let st = null;
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("absent");
      st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: S.face, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: S.mode === "video" });
    } catch (e) { if (my === camTok && S && S.step === "cam") noCam(e); return; }
    if (my !== camTok || !S || S.step !== "cam") { st.getTracks().forEach((t) => t.stop()); return; }
    stream = st; const v = q(".sm-live"); v.srcObject = st; v.addEventListener("loadeddata", () => { if (my === camTok) q(".sm-shot").disabled = false; }, { once: true }); v.play().catch(() => {});
  }
  function noCam(e) {
    const no = e && /NotAllowed|Security/.test(e.name || "");
    q(".sm-cam").remove(); q('[data-sm="flip"]').hidden = true; q(".sm-live").remove();
    q(".sm-stage").insertAdjacentHTML("beforeend", `<div class="sm-start"><h2>${T(no ? "Caméra refusée" : "Caméra indisponible")}</h2><p>${T(no ? "Autorise la caméra pour motorauto.fr dans les réglages de ton navigateur, ou passe par l'appareil photo de ton téléphone." : "Passe par l'appareil photo de ton téléphone.")}</p><div class="sm-pick">${[["nshot", "cam", "Prendre une photo"], ["nfilm", "on", "Filmer"]].map((x) => `<button type="button" data-sm="${x[0]}"><i>${svg(x[1] === "on" ? "cam" : x[1])}</i><b>${T(x[2])}</b></button>`).join("")}</div></div>`); q(".sm-bar").innerHTML = "";
  }
  function shoot() {
    const v = q(".sm-live"); if (!v || !v.videoWidth) return;
    if (S.mode === "video") { if (rec) stopRec(); else film(); return; }
    const k = Math.max(W / v.videoWidth, H / v.videoHeight), c = canvas(W, H), x = c.getContext("2d"), w = v.videoWidth * k, h = v.videoHeight * k;
    if (S.face === "user") { x.translate(W, 0); x.scale(-1, 1); } x.drawImage(v, (W - w) / 2, (H - h) / 2, w, h);   // exactement ce que montre l'écran
    stopCam(); setImage(c);
  }
  function film() {
    const M = window.MediaRecorder; if (!M) { noCam(null); return; }
    const type = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => M.isTypeSupported && M.isTypeSupported(t)) || "", parts = [], t0 = Date.now(), btn = q(".sm-shot"), lab = q(".sm-time");
    try { rec = new M(stream, Object.assign({ videoBitsPerSecond: 5e6 }, type ? { mimeType: type } : {})); } catch (_) { rec = null; noCam(null); return; }
    const mine = rec; mine.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    mine.onstop = () => { const d = Math.min(MAXS, (Date.now() - t0) / 1000), f = new Blob(parts, { type: (mine.mimeType || type || "video/mp4").split(";")[0] }); stopCam(); if (d < .7 || !f.size) { err("Vidéo trop courte : laisse filmer au moins une seconde."); if (S && S.step === "cam") cam("video"); return; } setVideo(f, d); };
    mine.start(1000); btn.classList.add("rec"); btn.setAttribute("aria-label", T("Arrêter")); lab.hidden = false; q('[data-sm="flip"]').hidden = true; q(".sm-bar").inert = true;
    recT = setInterval(() => { const s = (Date.now() - t0) / 1000; lab.textContent = "0:" + String(Math.floor(s)).padStart(2, "0"); btn.style.setProperty("--p", Math.min(100, (s / MAXS) * 100)); if (s >= MAXS) stopRec(); }, 200);
  }
  function stopRec() { clearInterval(recT); if (rec && rec.state !== "inactive") rec.stop(); }

  // ------------------------------------------------------------------ fichiers
  function pic(f, max) {   // photo redressée (orientation du téléphone) et réduite
    return new Promise((ok, ko) => {
      if (!/^image\//.test(f.type) && !/\.(heic|heif)$/i.test(f.name || "")) { ko(new Error("type")); return; }
      const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = canvas(i.naturalWidth * k, i.naturalHeight * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); ok(c); }; i.onerror = () => { URL.revokeObjectURL(u); ko(new Error("lecture")); }; i.src = u;
    });
  }
  async function picked(e) {
    const inp = e.target.closest("[data-smf]"); if (!inp || !S) return; const l = Array.from(inp.files || []), k = inp.dataset.smf, my = S; inp.value = ""; if (!l.length) return;
    try {
      if (k === "cell") { let i = my.cell; for (const f of l) { while (i < my.cells.length && i !== my.cell && my.cells[i].cv) i++; if (i >= my.cells.length) break; const c = await pic(f, 1440); if (S !== my) return; my.cells[i] = { cv: c, x: .5, y: .5 }; i++; } drawGrid(); return; }
      if (k === "layer") { const c = await pic(l[0], 1200); if (S === my) addImage(c); return; }
      if (/^video\//.test(l[0].type)) { await setVideo(l[0]); return; }
      const c = await pic(l[0], 2160); if (S === my) setImage(c);
    } catch (_) { err("Cette image ne peut pas être lue par ton navigateur."); }
  }
  /** deux couleurs tirées de la photo (haut et bas) pour remplir ce qu'elle ne couvre pas */
  function tint(src) {
    try { const c = canvas(1, 2), x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingEnabled = true; const m = canvas(16, 16); m.getContext("2d").drawImage(src, 0, 0, 16, 16); x.drawImage(m, 0, 0, 1, 2); const d = x.getImageData(0, 0, 1, 2).data, hex = (i) => "#" + [0, 1, 2].map((j) => Math.round(d[i + j] * .72).toString(16).padStart(2, "0")).join(""); return [hex(0), hex(4)]; } catch (_) { return null; }
  }
  /** la photo remplit l'écran si elle est presque au bon format ; sinon elle est montrée entière */
  const place = (w, h, full) => { const r = w / h, k = full || r < .78 ? Math.max(W / w, H / h) : Math.min(W / w, H / h); return { w: w * k, h: h * k, x: W / 2, y: H / 2, s: 1, r: 0 }; };
  function setImage(c, clear) { if (S.bg) drop(S.bg); S.bg = Object.assign({ kind: "img", cv: c }, place(c.width, c.height)); S.auto = clear ? null : tint(c); S.pal = clear ? 1 : S.auto ? -1 : 0; edit(); }
  async function setVideo(f, known) {
    const my = S; if (!known && f.size > MAXV) { err("Vidéo trop lourde : 100 Mo maximum."); return; }
    const src = URL.createObjectURL(f), v = document.createElement("video"); v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.src = src;
    const wait = (ev, ms) => new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error("délai")), ms); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener("error", () => { clearTimeout(t); ko(new Error("lecture")); }, { once: true }); });
    q(".sm-stage").classList.add("wait");
    try {
      await wait("loadeddata", 15000); if (!v.videoWidth) throw new Error("format");
      let d = known || v.duration; if (!isFinite(d)) { const s = wait("durationchange", 5000); v.currentTime = 1e7; await s; d = v.duration; }
      if (!known && d > MAXS + 1) { URL.revokeObjectURL(src); if (S === my) { q(".sm-stage").classList.remove("wait"); err("Vidéo trop longue : 1 minute maximum pour une story."); } return; }
      let poster = null; try { const s = wait("seeked", 5000); v.currentTime = Math.min(.2, d / 2); await s; } catch (_) { /* première image */ }
      const k = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight)); poster = canvas(v.videoWidth * k, v.videoHeight * k); poster.getContext("2d").drawImage(v, 0, 0, poster.width, poster.height);
      if (S !== my) { URL.revokeObjectURL(src); return; }
      if (S.bg) drop(S.bg); S.bg = Object.assign({ kind: "vid", el: v, src, file: f, dur: d, poster, snd: true }, place(v.videoWidth, v.videoHeight, !!known))   ; S.auto = tint(poster); S.pal = S.auto ? -1 : 0; v.loop = true; edit();
    } catch (_) { URL.revokeObjectURL(src); if (S === my) { q(".sm-stage").classList.remove("wait"); err("Cette vidéo ne peut pas être lue par ton navigateur. Essaie en MP4."); if (S.step === "cam") cam(S.mode); } }
  }

  // ------------------------------------------------------------------ grille
  function grid(i) {
    const old = S.cells.filter((c) => c && c.cv); S.step = "grid"; S.grid = i; S.cells = GRIDS[i].map((_, k) => old[k] || {}); drawGrid();
  }
  function drawGrid() {
    if (!S || S.step !== "grid") return;
    q(".sm-stage").classList.remove("wait");
    q(".sm-stage").innerHTML = `<div class="sm-grid">${GRIDS[S.grid].map((c, k) => `<button type="button" data-cell="${k}" class="${S.cells[k].cv ? "on" : ""}" style="left:${c[0] * 100}%;top:${c[1] * 100}%;width:${c[2] * 100}%;height:${c[3] * 100}%" aria-label="${T(S.cells[k].cv ? "Changer cette photo" : "Choisir une photo")} ${k + 1}">${S.cells[k].cv ? "" : svg("more")}</button>`).join("")}</div><div class="sm-top">${top("back", T("Retour"))}</div>`;
    S.cells.forEach((c, k) => { if (c.cv) { q(`[data-cell="${k}"]`).appendChild(c.cv); c.cv.style.objectPosition = c.x * 100 + "% " + c.y * 100 + "%"; } });
    const mini = (g) => `<svg viewBox="0 0 18 32" aria-hidden="true">${g.map((c) => `<rect x="${c[0] * 18 + .8}" y="${c[1] * 32 + .8}" width="${c[2] * 18 - 1.6}" height="${c[3] * 32 - 1.6}" rx="1.500"/>`).join("")}</svg>`, full = S.cells.every((c) => c.cv);
    q(".sm-bar").innerHTML = `<div class="sm-lays" role="group" aria-label="${T("Disposition")}">${GRIDS.map((g, i) => `<button type="button" data-lay="${i}" aria-pressed="${i === S.grid}" aria-label="${g.length} ${T("photos")}, ${T("disposition")} ${i + 1}">${mini(g)}</button>`).join("")}</div><button type="button" class="sm-go" data-sm="merge"${full ? "" : " disabled"}>${T("Suivant")}</button>`;
  }
  function merge() {
    const c = canvas(W, H), x = c.getContext("2d"), g = 7;
    GRIDS[S.grid].forEach((f, k) => { const o = S.cells[k], X = f[0] * W + g, Y = f[1] * H + g, w = f[2] * W - 2 * g, h = f[3] * H - 2 * g, s = Math.max(w / o.cv.width, h / o.cv.height), sw = w / s, sh = h / s; x.save(); x.beginPath(); round(x, X, Y, w, h, 26); x.clip(); x.drawImage(o.cv, (o.cv.width - sw) * o.x, (o.cv.height - sh) * o.y, sw, sh, X, Y, w, h); x.restore(); });
    setImage(c, true);
  }
  const round = (x, X, Y, w, h, r) => { r = Math.min(r, w / 2, h / 2); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };

  // ------------------------------------------------------------------ éditeur
  const cols = () => (S.pal < 0 && S.auto ? S.auto : PAL[Math.max(0, S.pal)]);
  function edit() {
    S.step = "edit"; q(".sm-bar").inert = false; const st = q(".sm-stage"), b = S.bg; st.classList.remove("wait");
    st.innerHTML = `<div class="sm-art"></div><i class="sm-gx" hidden></i><i class="sm-gy" hidden></i><div class="sm-top">${top("close", T("Fermer"))}</div>
      <div class="sm-tools">${[["addtext", "text", "Texte"], ["addpic", "pic", "Image"], ["poll", "poll", "Sondage"], ["share", "share", "Partager"], ["bg", "bg", "Fond"]].concat(b && b.kind === "vid" ? [["snd", b.snd ? "on" : "off", "Son"]] : []).map((t) => `<button type="button" data-sm="${t[0]}"><i>${svg(t[1])}</i><small>${T(t[2])}</small></button>`).join("")}</div><div class="sm-sel" hidden></div>`;
    const art = q(".sm-art"), m = b && (b.kind === "vid" ? b.el : b.cv); if (m) { m.className = "sm-m"; m.removeAttribute("style"); art.appendChild(m); if (b.kind === "vid") { b.el.muted = !b.snd; b.el.currentTime = 0; b.el.play().catch(() => { b.el.muted = true; b.el.play().catch(() => {}); }); } }
    S.layers.forEach((l) => art.appendChild(l.cv)); paint(); pollBox(); shareBox();
    R.classList.toggle("adm", !!C.isAdmin); bar();
    if (!b && !S.layers.length && !S.share) typeText(null);
  }
  const LOGO = "assets/icon-petrole-192.png", days = (n) => n + " " + T(n > 1 ? "jours" : "jour");
  /** durée + public ; un administrateur a un troisième choix, MOTORAUTO : le nom, l'image et la durée remplacent alors 12 h / 24 h / 2 jours */
  function bar() {
    const m = S.moto, off = S.aud === "moto", seg = (name, l, attr, cur) => `<div class="sm-seg" role="group" aria-label="${T(name)}">${l.map((x) => `<button type="button" data-${attr}="${x[0]}" aria-pressed="${x[0] === cur}">${T(x[1])}</button>`).join("")}</div>`;
    q(".sm-bar").innerHTML = seg("Qui peut la voir ?", [["all", "Tous"], ["fol", "Abonnés"]].concat(C.isAdmin ? [["moto", "MOTORAUTO"]] : []), "aud", S.aud) + (off ? `<button type="button" class="sm-mb" data-sm="moto"><img src="${esc(m.src || LOGO)}" alt=""><span><b data-no-i18n>${esc(m.name)}</b><small>${days(m.days)}</small></span><em>${T("Modifier")}</em></button>` : seg("Durée de la story", LIFE, "life", S.hours)) + `<button type="button" class="sm-go" data-sm="send">${T("Publier")}</button>`;
  }
  /** réglages d'une story MOTORAUTO : nom et image de la bulle, durée de 1 à 31 jours */
  function motoSheet() {
    const m = S.moto, d = { days: m.days, blob: m.blob, src: m.src }, o = document.createElement("div"); o.className = "sm-type sm-moto"; if (S.bg && S.bg.kind === "vid") S.bg.el.pause();
    o.innerHTML = `<div class="sm-tt"><button type="button" class="sm-tx" data-mo="no">${T("Annuler")}</button><button type="button" class="sm-tx b" data-mo="ok">${T("OK")}</button></div><div class="sm-mf"><h2>${T("Story MOTORAUTO")}</h2>
      <div class="sm-mr"><button type="button" class="sm-mi" data-mo="pic" aria-label="${T("Choisir l'image de la bulle")}"><img src="${esc(d.src || LOGO)}" alt=""><i>${svg("pic")}</i></button><label><span>${T("Nom sous la bulle")}</span><input type="text" maxlength="40" autocomplete="off" value="${esc(m.name)}"></label></div>
      <p id="sm-md">${T("Durée")} : <b>${days(d.days)}</b></p><div class="sm-days" role="group" aria-labelledby="sm-md">${Array.from({ length: 31 }, (_, i) => `<button type="button" data-day="${i + 1}" aria-pressed="${i + 1 === d.days}" aria-label="${days(i + 1)}">${i + 1}</button>`).join("")}</div><input type="file" accept="image/*" hidden></div>`;
    R.appendChild(o); const f = o.querySelector("input[type=file]"), name = o.querySelector("input[type=text]"), stage = q(".sm-stage"); stage.style.height = stage.offsetHeight + "px";
    const free = (src) => { if (src && src !== m.src) URL.revokeObjectURL(src); };
    o.done = (ok) => { if (!o.isConnected) return; const n = name.value.trim().slice(0, 40); if (ok) { if (d.src !== m.src && m.src) URL.revokeObjectURL(m.src); Object.assign(m, { name: n || "MOTORAUTO", days: d.days, blob: d.blob, src: d.src }); } else free(d.src); o.remove(); setTimeout(() => { if (R && !q(".sm-type")) stage.style.height = ""; }, 700); if (S.bg && S.bg.kind === "vid") S.bg.el.play().catch(() => {}); bar(); };
    f.addEventListener("change", async () => { const x = f.files && f.files[0]; f.value = ""; if (!x) return; try { const b = await C.MA.resizeImage(x, 400, .88); if (!o.isConnected) return; free(d.src); d.blob = b; d.src = URL.createObjectURL(b); o.querySelector(".sm-mi img").src = d.src; } catch (_) { err("Cette image ne peut pas être lue par ton navigateur."); } });
    o.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.day) { d.days = +b.dataset.day; o.querySelector("#sm-md b").textContent = days(d.days); o.querySelectorAll("[data-day]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); } else if (b.dataset.mo === "pic") f.click(); else o.done(b.dataset.mo === "ok"); });
    name.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); name.blur(); } });
  }
  /** sondage : un seul par story, à faire glisser de haut en bas ; toucher pour modifier */
  function pollBox() {
    const st = q(".sm-stage"), old = st && st.querySelector(".sm-poll"); if (old) old.remove(); const P = S && S.poll; if (!P || !st) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "sm-poll"; b.style.top = P.y + "%"; b.setAttribute("aria-label", T("Modifier le sondage"));
    b.innerHTML = `<span class="pl pl-story"><span class="pl-q">${esc(P.q)}</span>${window.MAPolls.clean(P.o).map((o) => `<span class="pl-r">${esc(o)}</span>`).join("")}</span>`; q(".sm-stage").appendChild(b);
    let d = null; b.addEventListener("pointerdown", (e) => { e.stopPropagation(); d = { y: e.clientY, t: P.y, m: false }; b.setPointerCapture(e.pointerId); });
    b.addEventListener("pointermove", (e) => { if (!d) return; if (Math.abs(e.clientY - d.y) > 5) d.m = true; if (d.m) { P.y = Math.round(clamp(d.t + (e.clientY - d.y) * 100 / st.clientHeight, 20, 68)); b.style.top = P.y + "%"; } });
    const end = () => { if (d) b.dataset.m = d.m ? "1" : ""; d = null; }; b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end);
    b.addEventListener("click", (e) => { e.stopPropagation(); if (b.dataset.m) { b.dataset.m = ""; return; } if (S && !S.busy) pollSheet(); });
    b.addEventListener("keydown", (e) => { const k = { ArrowUp: -2, ArrowDown: 2 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); P.y = clamp(P.y + k, 20, 68); b.style.top = P.y + "%"; } });
  }
  function pollSheet() {
    const M = window.MAPolls, was = S.poll, P = was ? Object.assign({}, was, { o: was.o.slice() }) : M.blank(), o = document.createElement("div"); while (P.o.length < 2) P.o.push(""); o.className = "sm-type sm-moto"; if (S.bg && S.bg.kind === "vid") S.bg.el.pause();
    o.innerHTML = `<div class="sm-tt"><button type="button" class="sm-tx" data-mo="no">${T("Annuler")}</button><button type="button" class="sm-tx b" data-mo="ok">${T("OK")}</button></div><div class="sm-mf"><h2>${T("Sondage")}</h2><input type="text" class="pl-ask" maxlength="${M.SQ}" autocomplete="off" value="${esc(P.q)}" placeholder="${T("Pose ta question")}" aria-label="${T("Question du sondage")}"><div class="pl-host"></div><p class="pl-note">${T("Le sondage dure autant que la story. Chaque pilote vote une fois, puis voit les pourcentages.")}</p>${was ? `<button type="button" class="sm-tx" data-mo="del">${T("Retirer le sondage")}</button>` : ""}</div>`;
    R.appendChild(o); const host = o.querySelector(".pl-host"), ask = o.querySelector(".pl-ask"), ok = o.querySelector('[data-mo="ok"]'), stage = q(".sm-stage"); stage.style.height = stage.offsetHeight + "px";
    const draw = () => { host.innerHTML = M.fields(P, M.SO); }, chk = () => { ok.disabled = !M.valid(ask.value, P.o); };
    M.bind(host, P, draw, chk); ask.addEventListener("input", chk); draw(); chk(); ask.focus({ preventScroll: true });
    const out = (v) => { if (!o.isConnected || !S) return; S.poll = v; o.remove(); setTimeout(() => { if (R && !q(".sm-type")) stage.style.height = ""; }, 700); if (S.bg && S.bg.kind === "vid") S.bg.el.play().catch(() => {}); pollBox(); };
    o.done = (y) => out(y && M.valid(ask.value, P.o) ? { q: ask.value.trim(), o: M.clean(P.o), y: P.y } : was);
    o.addEventListener("click", (e) => { const b = e.target.closest("[data-mo]"); if (b) { if (b.dataset.mo === "del") out(null); else o.done(b.dataset.mo === "ok"); } });
    o.addEventListener("keydown", (e) => { if (e.key !== "Enter" || e.target.tagName !== "INPUT") return; e.preventDefault(); const l = Array.from(o.querySelectorAll("input")), n = l[l.indexOf(e.target) + 1]; if (n) n.focus(); else e.target.blur(); });
  }
  /** partage posé sur la story : un seul, à faire glisser de haut en bas ; toucher pour en choisir un autre ou le retirer */
  function shareBox() {
    const st = q(".sm-stage"), old = st && st.querySelector(".sm-share"); if (old) old.remove(); const P = S && S.share; if (!P || !st) return;
    const b = document.createElement("div"); b.className = "sm-share"; b.innerHTML = window.MAStoryShare.html(P); st.appendChild(b); const x = b.querySelector(".ss"); if (!x) { b.remove(); return; }
    x.tabIndex = 0; x.setAttribute("role", "button"); x.setAttribute("aria-label", T("Modifier le partage"));
    const lim = () => { const h = x.offsetHeight / Math.max(1, st.clientHeight) * 50; return h > 40 ? [46, 46] : [Math.max(20, 7 + h), Math.min(75, 93 - h)]; }, set = (v) => { const l = lim(); P.y = clamp(v, l[0], l[1]); x.style.top = P.y + "%"; };
    let d = null; x.addEventListener("pointerdown", (e) => { e.stopPropagation(); d = { y: e.clientY, t: P.y, m: false }; x.setPointerCapture(e.pointerId); });
    x.addEventListener("pointermove", (e) => { if (!d) return; if (Math.abs(e.clientY - d.y) > 5) d.m = true; if (d.m) set(d.t + (e.clientY - d.y) * 100 / st.clientHeight); });
    const end = () => { if (d) x.dataset.m = d.m ? "1" : ""; d = null; }; x.addEventListener("pointerup", end); x.addEventListener("pointercancel", end);
    const tap = () => { if (S && !S.busy) shareSheet(); };
    x.addEventListener("click", (e) => { e.stopPropagation(); if (x.dataset.m) { x.dataset.m = ""; return; } tap(); });
    x.addEventListener("keydown", (e) => { const k = { ArrowUp: -2, ArrowDown: 2 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); set(P.y + k); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); tap(); } });
  }
  /** choix de ce qu'on partage ; first : depuis l'écran de départ */
  function shareSheet(first) {
    const M = window.MAStoryShare, A = window.MAPosts, my = S, o = document.createElement("div"), was = S.share, uid = C.user && C.user.uid; let k = "card", s = "", laps = null, posts = null; o.className = "sm-type sm-moto"; if (S.bg && S.bg.kind === "vid") S.bg.el.pause();
    const KS = [["card", "Carte"], ["car", "Voiture"], ["pack", "Pack"], ["lap", "Chrono"], ["post", "Post"]], none = (t) => `<p class="ss-no">${T(t)}</p>`, wait = `<p class="ss-no"><span class="po-spin"></span></p>`;
    o.innerHTML = `<div class="sm-tt"><button type="button" class="sm-tx" data-mo="no">${T("Annuler")}</button>${was ? `<button type="button" class="sm-tx" data-mo="del">${T("Retirer")}</button>` : ""}</div><div class="sm-mf ss-pk"><h2>${T("Partager dans ta story")}</h2><div class="sm-seg" role="group" aria-label="${T("Que partager ?")}">${KS.map((x) => `<button type="button" data-ssk="${x[0]}">${T(x[1])}</button>`).join("")}</div><input type="search" class="pl-ask" autocomplete="off"><div class="ss-res"></div></div>`;
    R.appendChild(o); const inp = o.querySelector("input"), res = o.querySelector(".ss-res"), stage = q(".sm-stage"); stage.style.height = stage.offsetHeight + "px";
    const lastPack = () => { try { const p = JSON.parse(localStorage.getItem("ma_last_pack") || "null"); return p && p.uid === uid && Array.isArray(p.cards) && p.cards.length ? p : null; } catch (_) { return null; } };
    const row = (id, img, a, b) => `<button type="button" class="ss-row" data-ssp="${esc(id)}">${img || ""}<span><b>${esc(a)}</b><small>${esc(b || "")}</small></span></button>`, hit = (t) => { const n = C.normalize(t); return C.normalize(s).split(/\s+/).every((w) => n.includes(w)); };
    function list() {
      if (k === "card") {
        const d = window.MACards && window.MACards.mine(); if (!d) { window.MACards.load(false).then(() => { if (o.isConnected && k === "card" && window.MACards.mine()) draw(); }).catch(() => {}); return wait; }
        const O = window.MAGameCore.ORDER || [], l = Object.keys(d.owned || {}).filter((id) => d.owned[id] > 0).map((id) => window.MACards.cardObj(id)).filter((c) => c && hit((c.brand || "") + " " + (c.model || ""))).sort((a, b) => O.indexOf(window.MACards.rarityOf(a)) - O.indexOf(window.MACards.rarityOf(b))).slice(0, 24);
        return l.length ? `<div class="ss-cards">${l.map((c) => `<button type="button" data-ssp="${esc(c.id)}" aria-label="${esc(A.nameOf(c))}">${A.cardEl(c.id)}</button>`).join("")}</div>` : none(s ? "Aucun résultat." : "Tu n'as pas encore de carte à partager.");
      }
      if (k === "car") return (s.trim() ? window.MA.searchCars(C.cars, s, 20) : C.cars.filter((c) => c.image).slice(0, 12)).map((c) => row(c.id, `<img src="${esc(C.safeUrl(c.image) || "")}" alt="" loading="lazy" data-fallback="car">`, A.nameOf(c), c.years)).join("") || none("Aucun résultat.");
      if (k === "pack") { const p = lastPack(); return p ? row("pack", "", p.label || T("Pack"), T("Le dernier pack que tu as ouvert sur cet appareil.")) : none("Ouvre d'abord un pack : son résultat apparaîtra ici."); }
      if (k === "lap") { if (!laps) { window.MAApp.getLaps().then((l) => { laps = l.filter((x) => x.pilotUid === uid).sort((a, b) => a.chronoMs - b.chronoMs).slice(0, 60); }, () => { laps = []; }).then(() => { if (o.isConnected && k === "lap") draw(); }); return wait; } return laps.map((l) => row(l.docId, "", l.chrono + " · " + l.track, l.carName)).join("") || none("Tu n'as pas encore de chrono. Enregistre-en un depuis une fiche voiture."); }
      if (!posts) { C.db.collection("posts").where("uid", "==", uid).limit(60).get().then((r) => { posts = r.docs.map((d) => Object.assign({ id: d.id }, d.data())).sort((a, b) => (a.id < b.id ? 1 : -1)); }, () => { posts = []; }).then(() => { if (o.isConnected && k === "post") draw(); }); return wait; }
      return posts.map((p) => { const x = M.of.post(p), c = x.v && C.carsById.get(x.v), u = x.i || (c && C.safeUrl(c.image)) || ""; return row(p.id, u ? `<img src="${esc(u)}" alt="" loading="lazy">` : "", x.t || x.x || (c ? A.nameOf(c) : x.c ? T(x.c.length > 1 ? "Pack" : "Carte") : T("Post")), new Date(Number(String(p.id).slice(0, 13))).toLocaleDateString()); }).join("") || none("Tu n'as pas encore de post.");
    }
    function draw() {
      o.querySelectorAll("[data-ssk]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ssk === k))); inp.hidden = k !== "card" && k !== "car"; inp.placeholder = T(k === "card" ? "Chercher dans mes cartes" : "Chercher une voiture"); inp.setAttribute("aria-label", inp.placeholder); res.innerHTML = list();
    }
    const out = (v) => { if (!o.isConnected || S !== my) return; if (v && S.poll) { v.y = 34; S.poll.y = 68; } S.share = v; o.remove(); setTimeout(() => { if (R && !q(".sm-type")) stage.style.height = ""; }, 700); if (S.bg && S.bg.kind === "vid") S.bg.el.play().catch(() => {}); if (first && v) edit(); else if (S.step === "edit") { pollBox(); shareBox(); } };
    o.done = () => out(was || null);
    const get = (id) => (k === "card" ? M.of.card(id) : k === "car" ? M.of.car(id) : k === "pack" ? M.of.pack(lastPack().cards, lastPack().label) : k === "lap" ? M.of.lap(laps.find((l) => l.docId === id)) : M.of.post(posts.find((p) => p.id === id)));
    o.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.ssk) { k = b.dataset.ssk; s = inp.value = ""; draw(); } else if (b.dataset.ssp) out(Object.assign({ y: was ? was.y : 46 }, get(b.dataset.ssp))); else if (b.dataset.mo === "del") out(null); else if (b.dataset.mo) o.done(); });
    inp.addEventListener("input", () => { s = inp.value; res.innerHTML = list(); }); draw();
  }
  const css = (el, o) => { el.style.width = (o.w / W) * 100 + "%"; el.style.left = (o.x / W) * 100 + "%"; el.style.top = (o.y / H) * 100 + "%"; el.style.transform = `translate(-50%,-50%) rotate(${o.r}deg) scale(${o.s})`; };
  function paint() {
    if (!S || S.step !== "edit") return; const c = cols(); q(".sm-art").style.background = `linear-gradient(170deg,${c[0]},${c[1]})`;
    if (S.bg) css(S.bg.kind === "vid" ? S.bg.el : S.bg.cv, S.bg);
    S.layers.forEach((l) => { css(l.cv, l); l.cv.classList.toggle("sel", l === S.sel); });
    const s = q(".sm-sel"), l = S.sel; s.hidden = !l; if (l && s.dataset.for !== String(l.id)) { s.dataset.for = l.id; s.innerHTML = (l.kind === "text" ? [["pen", "Modifier le texte"]] : []).concat([["less", "Réduire"], ["more", "Agrandir"], ["turn", "Tourner"], ["bin", "Supprimer"]]).map((x) => `<button type="button" data-do="${x[0]}" aria-label="${T(x[1])}">${svg(x[0])}</button>`).join(""); }
  }
  function add(l) {
    if (S.layers.length >= MAXL) { err("12 éléments maximum sur une story."); return; }
    l.id = ++S.n; l.cv.className = "sm-l"; l.cv.dataset.l = l.id; l.cv.tabIndex = 0; l.cv.setAttribute("role", "img"); l.cv.setAttribute("aria-label", l.kind === "text" ? l.text : T("Image")); S.layers.push(l); S.sel = l; q(".sm-art").appendChild(l.cv); paint();
  }
  function addImage(c) {
    const k = 560 / Math.max(c.width, c.height), o = canvas(c.width, c.height), x = o.getContext("2d"); x.beginPath(); round(x, 0, 0, o.width, o.height, 30 / k); x.clip(); x.drawImage(c, 0, 0);
    add({ kind: "pic", cv: o, w: c.width * k, h: c.height * k, x: W / 2, y: H / 2 + (S.layers.length % 5) * 40, s: 1, r: 0 });
  }
  /** texte dessiné une fois, en double définition ; un trait par ligne pour le fond arrondi */
  async function drawText(l) {
    const f = FONTS[l.font], Z = 2, px = l.size || 88, font = `${f[1]} ${px * Z}px ${f[2]}`, lh = px * 1.28; try { await document.fonts.load(font, l.text); } catch (_) { /* police de secours */ }
    const m = canvas(1, 1).getContext("2d"); m.font = font; const max = 860 * Z, L = [];
    l.text.split("\n").forEach((par) => { let cur = ""; (par.match(/\s+|[^\s-]*-+|[^\s-]+/g) || []).forEach((w) => { if (m.measureText(cur + w).width <= max || !cur.trim()) cur += w; else { L.push(cur.trimEnd()); cur = w.trimStart(); } while (m.measureText(cur).width > max && Array.from(cur).length > 1) { const A = Array.from(cur); let n = A.length; while (n > 1 && m.measureText(A.slice(0, n).join("")).width > max) n--; L.push(A.slice(0, n).join("")); cur = A.slice(n).join(""); } }); L.push(cur.trimEnd()); });
    const ws = L.map((t) => m.measureText(t).width / Z), px2 = l.box ? 34 : 16, w = Math.max(...ws, 20) + px2 * 2, h = L.length * lh + (l.box ? 36 : 20), c = l.cv || canvas(1, 1); c.width = Math.ceil(w * Z); c.height = Math.ceil(h * Z);
    const x = c.getContext("2d"); x.scale(Z, Z);
    if (l.box) { x.fillStyle = l.box === 1 ? l.color : "rgba(0,0,0,.55)"; x.beginPath(); round(x, 0, 0, w, h, 30); x.fill(); } else { x.shadowColor = l.color === "#111417" ? "rgba(255,255,255,.35)" : "rgba(0,0,0,.45)"; x.shadowBlur = 14 * Z; x.shadowOffsetY = 2 * Z; }
    x.font = `${f[1]} ${px}px ${f[2]}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = l.box === 1 ? ink(l.color) : l.color; L.forEach((t, i) => x.fillText(t, w / 2, (l.box ? 18 : 10) + lh * (i + .5) + px * .04));
    return Object.assign(l, { cv: c, w, h });
  }
  const ink = (c) => { const n = parseInt(c.slice(1), 16), y = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; return y > 150 ? "#111417" : "#ffffff"; };
  function typeText(l) {
    const d = l ? { font: l.font, color: l.color, box: l.box, size: l.size } : { font: 0, color: "#ffffff", box: 0, size: 88 }, o = document.createElement("div"); o.className = "sm-type"; if (S.bg && S.bg.kind === "vid") S.bg.el.pause();
    o.innerHTML = `<div class="sm-tt"><button type="button" class="sm-tx" data-ty="no">${T("Annuler")}</button><button type="button" class="sm-tx b" data-ty="ok">${T("OK")}</button></div><div class="sm-ta"><textarea maxlength="280" rows="1" placeholder="${T("Écris ici…")}" aria-label="${T("Texte de la story")}">${esc(l ? l.text : "")}</textarea></div>
      <div class="sm-ty"><label class="sm-size"><span aria-hidden="true">A</span><input type="range" min="36" max="220" step="2" value="${d.size}" aria-label="${T("Taille du texte")}"><b aria-hidden="true">A</b></label><div class="sm-fonts">${FONTS.map((f, i) => `<button type="button" data-font="${i}" style="font:${f[1]} .95rem ${esc(f[2])}">${T(f[0])}</button>`).join("")}<button type="button" data-ty="box">${T("Fond")}</button></div><div class="sm-inks">${INK.map((c, i) => `<button type="button" data-ink="${c}" style="--c:${c}" aria-label="${T("Couleur")} ${i + 1}"></button>`).join("")}</div></div>`;
    R.appendChild(o); const ta = o.querySelector("textarea"), stage = q(".sm-stage"); stage.style.height = stage.offsetHeight + "px";   // la story garde sa taille pendant que le clavier est ouvert
    const fit = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, o.querySelector(".sm-ta").clientHeight) + "px"; };
    const look = () => { const f = FONTS[d.font]; const u = q(".sm-stage").clientWidth / W; ta.style.font = `${f[1]} ${(d.size * u).toFixed(1)}px/1.28 ${f[2]}`; ta.style.width = Math.round((860 + 34 * 2) * u) + "px"; ta.style.padding = `${(18 * u).toFixed(1)}px ${(34 * u).toFixed(1)}px`;   /* même taille et mêmes retours à la ligne que sur la story */ ta.style.color = d.box === 1 ? ink(d.color) : d.color; ta.style.background = d.box === 1 ? d.color : d.box ? "rgba(0,0,0,.55)" : "transparent"; o.querySelectorAll("[data-font]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.font === d.font))); o.querySelectorAll("[data-ink]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ink === d.color))); o.querySelector('[data-ty="box"]').setAttribute("aria-pressed", String(d.box > 0)); fit(); };
    const done = async (ok) => {
      if (!o.isConnected) return; const text = ta.value.replace(/\s+$/, "").replace(/^\n+/, ""); o.remove(); setTimeout(() => { if (R && !q(".sm-type")) stage.style.height = ""; }, 700); if (S.bg && S.bg.kind === "vid") S.bg.el.play().catch(() => {}); if (!ok) return;
      const my = S; if (!text.trim()) { if (l) remove(l); return; }
      if (l) { Object.assign(l, d, { text }); await drawText(l); l.cv.setAttribute("aria-label", text); if (S === my) paint(); } else { const n = await drawText(Object.assign({ kind: "text", text, x: W / 2, y: H / 2 - 60 + (S.layers.length % 5) * 60, s: 1, r: 0 }, d)); if (S === my && S.step === "edit") add(n); }
    };
    ta.addEventListener("input", fit); o.querySelector(".sm-size input").addEventListener("input", (e) => { d.size = +e.target.value; look(); });
    o.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) { if (e.target !== ta && !e.target.closest(".sm-size")) done(true); return; } if (b.dataset.ty === "ok") done(true); else if (b.dataset.ty === "no") done(false); else { if (b.dataset.font) d.font = +b.dataset.font; else if (b.dataset.ink) d.color = b.dataset.ink; else d.box = (d.box + 1) % 3; look(); ta.focus({ preventScroll: true }); } });
    o.done = done; look(); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  const remove = (l) => { l.cv.remove(); S.layers = S.layers.filter((x) => x !== l); if (S.sel === l) S.sel = null; q(".sm-sel").dataset.for = ""; paint(); };
  function act(k) {
    const l = S.sel; if (!l) return; if (k === "bin") { remove(l); return; } if (k === "pen") { typeText(l); return; }
    if (k === "turn") l.r = (Math.round(l.r / 15) * 15 + 15) % 360; else l.s = clamp(l.s * (k === "more" ? 1.15 : 1 / 1.15), .2, 6); paint();
  }

  // ------------------------------------------------------------------ doigts et souris : déplacer, agrandir, tourner
  function gestures(st) {
    const pts = new Map(); let g = null, cell = null;
    const unit = () => W / st.getBoundingClientRect().width, two = () => { const [a, b] = Array.from(pts.values()); return { d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const base = () => { const o = g.o, p = pts.size > 1 ? two() : Array.from(pts.values())[0]; g.p = { x: p.x, y: p.y, d: p.d, a: p.a }; g.b = { x: o.x, y: o.y, s: o.s, r: o.r }; };
    const guides = (x, y) => { q(".sm-gx").hidden = !x; q(".sm-gy").hidden = !y; };
    st.addEventListener("pointerdown", (e) => {
      if (!S || S.busy || (e.button && e.button !== 0)) return;
      if (S.step === "grid") { const b = e.target.closest("[data-cell].on"); if (b) { cell = { o: S.cells[+b.dataset.cell], el: b, x: e.clientX, y: e.clientY, id: e.pointerId }; const o = cell.o; cell.b = { x: o.x, y: o.y }; } return; }
      if (S.step !== "edit" || e.target.closest("button")) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { st.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà levé */ }
      if (!g) { const el = e.target.closest("[data-l]"), l = el && S.layers.find((x) => String(x.id) === el.dataset.l); g = { o: l || S.bg, l, was: S.sel, moved: false, t: Date.now(), x: e.clientX, y: e.clientY }; if (l) { S.sel = l; paint(); } if (!g.o) return; }
      if (g.o) base(); if (pts.size > 1) g.moved = true;
    });
    st.addEventListener("pointermove", (e) => {
      if (cell && e.pointerId === cell.id) { const r = cell.el.getBoundingClientRect(), c = cell.o.cv, k = Math.max(r.width / c.width, r.height / c.height), fx = c.width * k - r.width, fy = c.height * k - r.height, dx = e.clientX - cell.x, dy = e.clientY - cell.y; if (Math.hypot(dx, dy) > 8) cell.moved = true; if (cell.moved) { if (fx > 1) cell.o.x = clamp(cell.b.x - dx / fx, 0, 1); if (fy > 1) cell.o.y = clamp(cell.b.y - dy / fy, 0, 1); c.style.objectPosition = cell.o.x * 100 + "% " + cell.o.y * 100 + "%"; } return; }
      const p = pts.get(e.pointerId); if (!p || !g || !S || S.step !== "edit") return; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 6) g.moved = true; if (!g.o || !g.moved) return;
      const u = unit(), o = g.o, n = pts.size > 1 ? two() : p; let x = g.b.x + (n.x - g.p.x) * u, y = g.b.y + (n.y - g.p.y) * u;
      if (pts.size > 1) { o.s = clamp(g.b.s * n.d / g.p.d, g.l ? .2 : .4, g.l ? 6 : 5); let r = g.b.r + n.a - g.p.a; const near = Math.round(r / 90) * 90; if (Math.abs(r - near) < 5) r = near; o.r = r; }
      const sx = Math.abs(x - W / 2) < 16, sy = Math.abs(y - H / 2) < 16; if (sx) x = W / 2; if (sy) y = H / 2; if (g.l) guides(sx, sy);
      o.x = clamp(x, -200, W + 200); o.y = clamp(y, -200, H + 200); paint();
    });
    const up = (e) => {
      if (cell && e.pointerId === cell.id) { st.dataset.drag = cell.moved ? "1" : ""; cell = null; return; }
      if (!pts.delete(e.pointerId) || !g) return; if (pts.size) { if (g.o) base(); return; }
      const k = g; g = null; if (S && S.step === "edit") { guides(false, false); if (!k.moved && e.type === "pointerup") { if (k.l) { if (k.was === k.l && k.l.kind === "text") typeText(k.l); } else if (S.sel) { S.sel = null; paint(); } else if (!S.bg && !S.poll && !S.share) typeText(null); } }
    };
    st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
    st.addEventListener("wheel", (e) => { if (!S || S.step !== "edit" || S.busy) return; const o = S.sel || S.bg; if (!o) return; e.preventDefault(); o.s = clamp(o.s * Math.exp(-e.deltaY * .0015), .2, 6); paint(); }, { passive: false });
    st.addEventListener("focusin", (e) => { const l = S && S.step === "edit" && e.target.dataset && S.layers.find((x) => String(x.id) === e.target.dataset.l); if (l && S.sel !== l) { S.sel = l; paint(); } });
  }
  function click(e) {
    const t = e.target, b = t.closest("button"); if (!b || !S || S.busy || b.closest(".sm-type")) return; const k = b.dataset.sm;
    if (b.dataset.cell) { if (q(".sm-stage").dataset.drag) { q(".sm-stage").dataset.drag = ""; return; } S.cell = +b.dataset.cell; q('[data-smf="cell"]').click(); }
    else if (b.dataset.lay) grid(+b.dataset.lay);
    else if (b.dataset.smMode) { if (b.dataset.smMode !== S.mode) cam(b.dataset.smMode); }
    else if (b.dataset.life) { S.hours = +b.dataset.life; b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }
    else if (b.dataset.aud) { const was = S.aud; S.aud = b.dataset.aud; if (S.aud !== "moto") try { localStorage.setItem("ma_story_aud", S.aud); } catch (_) { /* ignoré */ } bar(); if (S.aud === "moto" && was !== "moto") motoSheet(); }
    else if (b.dataset.do) act(b.dataset.do);
    else if (k === "close") leave(); else if (k === "back") start(); else if (k === "cam") cam("photo"); else if (k === "gal") q('[data-smf="any"]').click(); else if (k === "grid") grid(4); else if (k === "text") { S.pal = 0; S.auto = null; edit(); }
    else if (k === "flip") cam(S.mode, S.face === "user" ? "environment" : "user"); else if (k === "shot") shoot(); else if (k === "nshot") q('[data-smf="shot"]').click(); else if (k === "nfilm") q('[data-smf="film"]').click(); else if (k === "merge") merge();
    else if (k === "addtext") typeText(null); else if (k === "addpic") q('[data-smf="layer"]').click();
    else if (k === "bg") { S.pal++; if (S.pal >= PAL.length) S.pal = S.auto ? -1 : 0; paint(); }
    else if (k === "snd") { S.bg.snd = !S.bg.snd; S.bg.el.muted = !S.bg.snd; b.querySelector("i").innerHTML = svg(S.bg.snd ? "on" : "off"); b.setAttribute("aria-label", T(S.bg.snd ? "Couper le son" : "Activer le son")); }
    else if (k === "poll") pollSheet(); else if (k === "share") shareSheet(); else if (k === "newshare") { S.pal = 0; S.auto = null; shareSheet(true); } else if (k === "moto") motoSheet(); else if (k === "send") send();
  }

  // ------------------------------------------------------------------ publication
  function compose(over) {   // over : seulement les textes et images, sur fond transparent (vidéo)
    const c = canvas(W, H), x = c.getContext("2d"), put = (o) => { x.save(); x.translate(o.x, o.y); x.rotate(o.r * Math.PI / 180); x.scale(o.s, o.s); x.drawImage(o.cv, -o.w / 2, -o.h / 2, o.w, o.h); x.restore(); };
    if (!over) { const a = 80 * Math.PI / 180, r = (Math.abs(W * Math.cos(a)) + Math.abs(H * Math.sin(a))) / 2, g = x.createLinearGradient(W / 2 - Math.cos(a) * r, H / 2 - Math.sin(a) * r, W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r), k = cols(); g.addColorStop(0, k[0]); g.addColorStop(1, k[1]); x.fillStyle = g; x.fillRect(0, 0, W, H); if (S.bg) put(S.bg); }
    S.layers.forEach(put); return c;
  }
  async function send() {
    if (!S.bg && !S.layers.length && !S.poll && !S.share) { err("Ajoute d'abord un texte ou une image."); return; }
    const my = S, uid = C.user && C.user.uid, id = window.MAPosts.newId(), b = my.bg, vid = b && b.kind === "vid", done = []; if (!uid) return; if (!C.storage) { err("Publication impossible : vérifie ta connexion."); return; }
    S.busy = true; S.sel = null; paint(); if (vid) b.el.pause(); const btn = q('[data-sm="send"]'), life = Array.from(R.querySelectorAll(".sm-seg, .sm-mb")), off = my.aud === "moto", hours = off ? my.moto.days * 24 : my.hours; btn.disabled = true; life.forEach((x) => { x.inert = true; }); q(".sm-stage").inert = true;
    const show = (x) => { if (R && S === my) { btn.style.setProperty("--p", Math.round(x * 100) + "%"); btn.textContent = T("Envoi") + " " + Math.round(x * 100) + " %"; } }; show(0);
    const put = (name, blob, type, on) => new Promise((ok, ko) => { const ref = C.storage.ref(`stories_media/${uid}/${id}_${name}`), t = ref.put(blob, { contentType: type, cacheControl: "public,max-age=172800" }); done.push(ref); if (t.on) t.on("state_changed", (s) => on && on(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0)); t.then(() => ref.getDownloadURL()).then(ok, ko); });
    try {
      const now = window.MAPilotStories.clock(), alt = my.layers.filter((l) => l.kind === "text").map((l) => l.text).join(" · ").slice(0, 300);
      const doc = { uid, name: C.pilotName().slice(0, 40), avatar: String((C.profile && C.profile.avatar) || "").slice(0, 500), kind: vid ? "vid" : "img", u: "", p: "", o: "", fit: {}, bg: cols(), dur: 6, alt, hours, aud: my.aud, to: [] };
      if (off) { doc.name = my.moto.name; doc.avatar = my.moto.blob ? await put("a.jpg", my.moto.blob, "image/jpeg") : location.origin + "/" + LOGO; }
      if (my.aud === "fol") { doc.to = (await C.db.collection("users").doc(uid).collection("followers").limit(1500).get()).docs.map((d) => d.id); if (!doc.to.length) throw Object.assign(new Error("aucun abonné"), { code: "no-fol" }); }
      if (vid) {
        const type = (b.file.type || "video/mp4").split(";")[0], tot = b.file.size;
        doc.fit = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), s: +b.s.toFixed(4), r: +b.r.toFixed(2) }; doc.dur = +clamp(b.dur, 1, 61).toFixed(1); if (!b.snd) doc.fit.m = 1;
        doc.p = await put("p.jpg", await toBlob(b.poster, "image/jpeg", .8), "image/jpeg"); if (my.layers.length) doc.o = await put("o.png", await toBlob(compose(true), "image/png"), "image/png");
        doc.u = await put("v." + (/quicktime/.test(type) ? "mov" : /webm/.test(type) ? "webm" : "mp4"), b.file, type, tot ? show : null);
      } else doc.u = await put("i.jpg", await toBlob(compose(false), "image/jpeg", .88), "image/jpeg", show);
      if (my.poll) { doc.poll = my.poll; if (!doc.alt) doc.alt = (T("Sondage :") + " " + my.poll.q).slice(0, 300); }
      if (my.share) { doc.share = Object.assign({}, my.share, { y: Math.round(my.share.y) }); if (!doc.alt) doc.alt = window.MAStoryShare.alt(my.share).slice(0, 300); }
      doc.expiresAt = new Date((await now) + hours * 3600000);
      const w = C.db.batch(); w.set(C.db.collection("stories").doc(id), Object.assign({ createdAt: C.FieldValue.serverTimestamp() }, doc)); w.set(C.db.collection("feed_rate").doc(uid), { at: C.FieldValue.serverTimestamp() }); await w.commit();
      if (S === my) shut(); window.MAPilotStories.published(Object.assign({ id }, doc)); C.toast(off ? T("Story MOTORAUTO publiée pour") + " " + days(my.moto.days) + " !" : T(my.hours === 48 ? "Story publiée pour 2 jours !" : my.hours === 12 ? "Story publiée pour 12 h !" : "Story publiée pour 24 h !"), "ok");
    } catch (e) {
      console.warn("Story :", e && e.message); done.forEach((r) => { try { const x = r.delete && r.delete(); if (x && x.catch) x.catch(() => {}); } catch (_) { /* rien */ } });
      err(e && e.code === "no-fol" ? "Tu n'as pas encore d'abonné : choisis « Tous »." : e && (e.code === "permission-denied" || e.code === "storage/unauthorized") ? "Publication refusée : attends quelques secondes puis réessaie." : "Publication impossible : vérifie ta connexion.");
      if (S === my) { S.busy = false; btn.disabled = false; btn.style.removeProperty("--p"); btn.textContent = T("Publier"); life.forEach((x) => { x.inert = false; }); q(".sm-stage").inert = false; if (vid) b.el.play().catch(() => {}); }
    }
  }
  document.addEventListener("keydown", (e) => {
    if (!R || document.querySelector(".ma-confirm")) return; const ty = q(".sm-type"), k = e.key;
    if (k === "Escape") { e.stopPropagation(); e.preventDefault(); if (ty) ty.done(true); else if (S.step === "cam" || S.step === "grid" && !S.cells.some((c) => c.cv)) start(); else leave(); return; }
    if (k === "Tab") { const f = Array.from((ty || R).querySelectorAll("button, textarea, input[type=text], [data-l]")).filter((x) => x.offsetParent !== null && !x.disabled && !x.closest("[inert]")); if (!f.length) return; const a = document.activeElement, i = f.indexOf(a); if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; }
    if (ty || S.step !== "edit" || !S.sel || S.busy) return; const l = S.sel, d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[k];
    if (d) { e.preventDefault(); l.x = clamp(l.x + d[0], -200, W + 200); l.y = clamp(l.y + d[1], -200, H + 200); paint(); } else if (k === "Delete" || k === "Backspace") { e.preventDefault(); remove(l); } else if (k === "Enter" && l.kind === "text" && document.activeElement === l.cv) { e.preventDefault(); typeText(l); }
  }, true);
  window.addEventListener("hashchange", () => { if (S && !S.busy) shut(); });
  document.addEventListener("visibilitychange", () => { if (!S) return; if (document.hidden) { if (S.step === "cam" && !rec) stopCam(); else if (rec) stopRec(); } else if (S.step === "cam" && !stream) cam(S.mode); });
  window.MA.register("StoryMaker", { open });
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; });
})();
