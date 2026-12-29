/**
 * MOTORAUTO — écran « Nouveau post » (bulle « Ajouter un post » de l'accueil) : photos, vidéo, pensée, carte, pack, chrono, fiche, sondage, sortie.
 * Les photos sont réduites (1600 px) dans le navigateur ; la vidéo part telle quelle avec une image d'aperçu.
 * Le post et le tampon anti-spam feed_rate/{uid} partent dans le même lot (voir firestore.rules, match /posts).
 */
(function () {
  "use strict";
  const MAXP = 10, MAXV = 100 * 1024 * 1024, MAXS = 120, TYPES = [["photo", "Photos"], ["video", "Vidéo"], ["thought", "Pensée"], ["card", "Carte"], ["pack", "Pack"], ["lap", "Chrono"], ["car", "Voiture"], ["poll", "Sondage"], ["outing", "Sortie"]];
  const IC = (n) => (window.MAEmoji ? window.MAEmoji.icon(n) : "");   // dessins communs : js/emoji-icons.js
  const ICON = {
    poll: '<path d="M4 6h9M4 12h16M4 18h6" stroke-width="3.400"/>',
    outing: IC("pin"),
    photo: IC("picture"), video: '<rect x="3" y="6" width="12.500" height="12" rx="3"/><path d="M15.500 10.500L21 7.500v9l-5.500-3"/>', thought: '<path d="M5 6V5h14v1M12 5v14M9 19h6"/>',
    card: IC("cards"), pack: IC("box"), lap: IC("stopwatch"), car: IC("car")
  };
  let C = null, P = null, S = null, L = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const esc = (s) => C.esc(String(s == null ? "" : s));
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const lastPack = () => { try { const p = JSON.parse(localStorage.getItem("ma_last_pack") || "null"); return p && C.user && p.uid === C.user.uid && Array.isArray(p.cards) && p.cards.length ? p : null; } catch (_) { return null; } };
  const free = () => { if (S) { S.photos.forEach((x) => URL.revokeObjectURL(x.src)); if (S.video) { URL.revokeObjectURL(S.video.src); if (S.video.poster) URL.revokeObjectURL(S.video.poster); } } S = null; };

  function open(o) {
    if (!C.user) { C.requireLogin(); return; }
    if (C.MA && C.MA.mute && C.MA.mute.active && C.MA.mute.active()) { C.toast(C.MA.mute.message(), "err"); return; }
    free(); S = { type: (o && o.type) || "photo", text: (o && o.text) || "", photos: [], video: null, bg: 1, card: (o && o.card) || "", pack: lastPack(), lap: null, car: (o && o.car) || "", out: window.MAOuting.blank(), poll: window.MAPolls.blank(), q: "", busy: false };
    L = P.sheet(T("Nouveau post"), `<div class="pc"><div class="pc-me">${C.avatarImg((C.profile || {}).avatar, "pc-av")}<span><b data-no-i18n>${esc(C.pilotName ? C.pilotName() : (C.profile || {}).username || "Pilote")}</b><small>${T("Publié dans le fil, visible par tous")}</small></span></div><div class="pc-types" role="tablist" aria-label="${T("Type de post")}">${TYPES.map((t) => `<button type="button" role="tab" data-pct="${t[0]}"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[t[0]]}</svg></i><span>${T(t[1])}</span></button>`).join("")}</div>
      <div class="pc-zone"></div><textarea class="pc-text" data-at data-mention-ok maxlength="2000" rows="3" placeholder="${T("Écris une description, ajoute des #…")}" aria-label="${T("Description")}"></textarea>
      <input type="file" class="pc-file" data-pcf="photo" accept="image/*" multiple hidden><input type="file" class="pc-file" data-pcf="video" accept="video/*" hidden></div>
      <div class="pc-foot"><i class="pc-bar" hidden><u></u></i><button type="button" class="cta-btn fill-btn w-100" data-pc-go>${T("Publier")}</button></div>`, "pc-sheet");
    L.addEventListener("click", click); L.addEventListener("change", files); L.addEventListener("input", input); draw(); if (o && o.text) L.querySelector(".pc-text").value = o.text;
    if (o && o.blob) { const my = S, src = URL.createObjectURL(o.blob); imgSize(src).then((d) => { if (S !== my) { URL.revokeObjectURL(src); return; } my.photos.push({ blob: o.blob, src, w: d.w, h: d.h }); draw(); }).catch(() => URL.revokeObjectURL(src)); }
  }
  const valid = () => (S.type === "photo" ? S.photos.length > 0 : S.type === "video" ? !!S.video : S.type === "thought" ? !!S.text.trim() : S.type === "card" ? !!S.card : S.type === "pack" ? !!S.pack : S.type === "lap" ? !!S.lap : S.type === "poll" ? window.MAPolls.valid(S.text, S.poll.o) : S.type === "outing" ? !window.MAOuting.missing(S.out) : !!S.car);
  function foot() { const b = L.querySelector("[data-pc-go]"); b.disabled = S.busy || !valid(); }
  const row = (k, id, img, a, b) => `<button type="button" class="pc-row" data-pcp="${k}" data-id="${esc(id)}">${img}<span><b>${esc(a)}</b><small>${esc(b)}</small></span></button>`;
  const picked = (inner) => `<div class="pc-picked">${inner}<button type="button" class="cta-btn btn-ghost compact-btn" data-pc-clear>${T("Changer")}</button></div>`;
  const search = (ph) => `<input type="search" class="pc-q" value="${esc(S.q)}" placeholder="${ph}" aria-label="${ph}" autocomplete="off">`;
  function results() {
    const q = norm(S.q).split(/\s+/).filter(Boolean), ok = (s) => { const n = norm(s); return q.every((w) => n.includes(w)); };
    if (S.type === "card") {
      const d = window.MACards && window.MACards.mine(), ids = Object.keys((d && d.owned) || {}).filter((id) => d.owned[id] > 0);
      if (!ids.length) return `<p class="pc-none">${T("Tu n'as pas encore de carte à partager.")}</p>`;
      const O = window.MAGameCore.ORDER || []; const list = ids.map((id) => window.MACards.cardObj(id)).filter((c) => c && ok((c.brand || "") + " " + (c.model || ""))).sort((a, b) => O.indexOf(window.MACards.rarityOf(a)) - O.indexOf(window.MACards.rarityOf(b))).slice(0, 24);
      return list.length ? `<div class="pc-cards">${list.map((c) => `<button type="button" data-pcp="card" data-id="${esc(c.id)}" aria-label="${esc(P.nameOf(c))}">${P.cardEl(c.id)}</button>`).join("")}</div>` : `<p class="pc-none">${T("Aucun résultat.")}</p>`;
    }
    if (S.type === "lap") { if (!S.laps) return `<p class="pc-none"><span class="po-spin"></span></p>`; return S.laps.length ? S.laps.map((l) => row("lap", l.docId, "", l.chrono + " · " + l.track, l.carName || "")).join("") : `<p class="pc-none">${T("Tu n'as pas encore de chrono. Enregistre-en un depuis une fiche voiture.")}</p>`; }
    const list = q.length ? window.MA.searchCars(C.cars, S.q, 20) : C.cars.filter((c) => c.image).slice(0, 12);
    return list.map((c) => row("car", c.id, `<img src="${esc(C.safeUrl(c.image) || "")}" alt="" loading="lazy" data-fallback="car">`, P.nameOf(c), c.years || "")).join("") || `<p class="pc-none">${T("Aucun résultat.")}</p>`;
  }
  function draw() {
    if (!L || !S) return;
    const z = L.querySelector(".pc-zone"), ta = L.querySelector(".pc-text"); let h = "";
    L.querySelectorAll("[data-pct]").forEach((b) => { const on = b.dataset.pct === S.type; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    if (S.type === "photo") h = `<div class="pc-grid">${S.photos.map((x, i) => `<div class="pc-ph"><img src="${esc(x.src)}" alt="${T("Photo")} ${i + 1}"><button type="button" class="pc-x" data-pc-del="${i}" aria-label="${T("Retirer cette photo")}">×</button>${i ? `<button type="button" class="pc-mv" data-pc-up="${i}" aria-label="${T("Avancer cette photo")}">‹</button>` : `<em>${T("Couverture")}</em>`}</div>`).join("")}${S.photos.length < MAXP ? `<button type="button" class="pc-add" data-pc-pick="photo"><b>+</b><span>${T(S.photos.length ? "Ajouter" : "Choisir des photos")}</span>${S.photos.length ? "" : `<small>${T("Jusqu'à 10, tous les formats")}</small>`}</button>` : ""}</div>`;
    else if (S.type === "video") h = S.video ? `<div class="pc-vid"><video src="${esc(S.video.src)}" controls playsinline muted></video><button type="button" class="pc-x" data-pc-delv aria-label="${T("Retirer la vidéo")}">×</button></div>` : `<div class="pc-grid"><button type="button" class="pc-add" data-pc-pick="video"><b>+</b><span>${T("Choisir une vidéo")}</span><small>${T("2 minutes et 100 Mo maximum")}</small></button></div>`;
    else if (S.type === "thought") h = `<div class="po-th po-bg${S.bg} ${S.text.length < 60 ? "xl" : S.text.length < 150 ? "l" : "m"} pc-th"><textarea maxlength="400" rows="1" data-at data-mention-ok placeholder="${T("À quoi penses-tu ?")}" aria-label="${T("Ta pensée")}">${esc(S.text)}</textarea></div><div class="pc-bgs" role="group" aria-label="${T("Couleur de fond")}">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<button type="button" class="po-bg${i}${i === S.bg ? " on" : ""}" data-pc-bg="${i}" aria-pressed="${i === S.bg}" aria-label="${T("Fond")} ${i + 1}"></button>`).join("")}</div>`;
    else if (S.type === "card") h = S.card ? picked(`<div class="po-card">${P.cardEl(S.card)}</div>`) : search(T("Chercher dans mes cartes")) + `<div class="pc-res">${results()}</div>`;
    else if (S.type === "pack") h = S.pack ? `<div class="pc-picked"><b>${esc(S.pack.label || T("Pack"))}</b><div class="po-cards n${Math.min(5, S.pack.cards.length)}">${S.pack.cards.map((id) => `<div class="po-card">${P.cardEl(id)}</div>`).join("")}</div><small>${T("Le dernier pack que tu as ouvert sur cet appareil.")}</small></div>` : `<p class="pc-none">${T("Ouvre d'abord un pack : son résultat apparaîtra ici.")}</p><a class="cta-btn btn-ghost" href="#/jouer/boutique" data-po-close>${T("Aller à la boutique")}</a>`;
    else if (S.type === "lap") { h = S.lap ? picked(row("none", "", "", S.lap.chrono + " · " + S.lap.track, S.lap.carName || "")) : `<div class="pc-res">${results()}</div>`; if (!S.laps) loadLaps(); }
    else if (S.type === "outing") h = window.MAOuting.zone(S.out);
    else if (S.type === "poll") h = window.MAPolls.zone(S.poll, S.text);
    else { const c = S.car && C.carsById.get(S.car); h = c ? picked(row("none", "", `<img src="${esc(C.safeUrl(c.image) || "")}" alt="" data-fallback="car">`, P.nameOf(c), c.years || "")) : search(T("Chercher une voiture")) + `<div class="pc-res">${results()}</div>`; }
    z.innerHTML = h; ta.hidden = S.type === "thought" || S.type === "poll"; if (S.type !== "thought") ta.value = S.text; else fit(z.querySelector("textarea")); if (S.type === "outing") window.MAOuting.mount(z.firstElementChild, S.out, foot); if (S.type === "poll") window.MAPolls.bind(z.firstElementChild, S.poll, draw, foot); foot();
  }
  const fit = (t) => { if (t) { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; } };
  async function loadLaps() { const my = S; try { const all = await window.MAApp.getLaps(); my.laps = all.filter((l) => l.pilotUid === C.user.uid).sort((a, b) => a.chronoMs - b.chronoMs).slice(0, 60); } catch (_) { my.laps = []; } if (S === my && S.type === "lap") draw(); }

  function click(e) {
    if (!S) return; const t = e.target, b = (s) => t.closest(s); let x;
    if (e.target === L || b("[data-po-close]")) { L = null; free(); return; }
    if (S.busy) return;
    if ((x = b("[data-pct]"))) { S.type = x.dataset.pct; S.q = ""; draw(); if (S.type === "card" && window.MACards && !window.MACards.mine()) window.MACards.load(false).then(() => { if (S && S.type === "card") draw(); }).catch(() => {}); }
    else if ((x = b("[data-pc-pick]"))) L.querySelector(`[data-pcf="${x.dataset.pcPick}"]`).click();
    else if ((x = b("[data-pc-del]"))) { const [o] = S.photos.splice(Number(x.dataset.pcDel), 1); if (o) URL.revokeObjectURL(o.src); draw(); }
    else if ((x = b("[data-pc-up]"))) { const i = Number(x.dataset.pcUp), o = S.photos[i]; S.photos[i] = S.photos[i - 1]; S.photos[i - 1] = o; draw(); }
    else if (b("[data-pc-delv]")) { URL.revokeObjectURL(S.video.src); S.video = null; draw(); }
    else if ((x = b("[data-pc-bg]"))) { S.bg = Number(x.dataset.pcBg); draw(); }
    else if ((x = b("[data-pcp]")) && x.dataset.pcp !== "none") { const k = x.dataset.pcp; if (k === "lap") S.lap = S.laps.find((l) => l.docId === x.dataset.id); else S[k] = x.dataset.id; draw(); }
    else if (b("[data-pc-clear]")) { if (S.type === "card") S.card = ""; else if (S.type === "lap") S.lap = null; else S.car = ""; draw(); }
    else if (b("[data-pc-go]")) publish();
  }
  function input(e) {
    if (!S) return; const t = e.target;
    if (t.classList.contains("pc-q")) { S.q = t.value; L.querySelector(".pc-res").innerHTML = results(); return; }
    if (t.tagName === "TEXTAREA") { S.text = t.value; if (S.type === "thought") { const box = t.closest(".po-th"), n = S.text.length; box.classList.remove("xl", "l", "m"); box.classList.add(n < 60 ? "xl" : n < 150 ? "l" : "m"); fit(t); } foot(); }
  }
  const imgSize = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ko(new Error("Image illisible")); i.src = src; });
  async function files(e) {
    const inp = e.target.closest(".pc-file"); if (!inp || !S) return; const my = S, list = Array.from(inp.files || []); inp.value = "";
    if (inp.dataset.pcf === "video") { if (list[0]) await takeVideo(list[0], my); return; }
    if (list.length > MAXP - S.photos.length) C.toast(T("10 photos maximum par post."), "err");
    for (const f of list.slice(0, MAXP - my.photos.length)) {
      if (!/^image\//.test(f.type) && !/\.(heic|heif)$/i.test(f.name)) { C.toast(T("Choisis un fichier image."), "err"); continue; }
      if (f.size > 40 * 1024 * 1024) { C.toast(T("Image trop volumineuse (40 Mo maximum)."), "err"); continue; }
      try { const blob = await C.MA.resizeImage(f, 1600, 0.86), src = URL.createObjectURL(blob), d = await imgSize(src); if (S !== my) { URL.revokeObjectURL(src); return; } my.photos.push({ blob, src, w: d.w, h: d.h }); draw(); }
      catch (_) { C.toast(T("Cette image ne peut pas être lue par ton navigateur."), "err"); }
    }
  }
  async function takeVideo(f, my) {
    if (!/^video\//.test(f.type)) { C.toast(T("Choisis un fichier vidéo."), "err"); return; }
    if (f.size > MAXV) { C.toast(T("Vidéo trop lourde : 100 Mo maximum."), "err"); return; }
    const src = URL.createObjectURL(f), v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = src;
    const wait = (ev, ms) => new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error("délai")), ms); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener("error", () => { clearTimeout(t); ko(new Error("lecture")); }, { once: true }); });
    try {
      await wait("loadeddata", 15000); if (!v.videoWidth) throw new Error("format");
      if (v.duration > MAXS + 1) { URL.revokeObjectURL(src); C.toast(T("Vidéo trop longue : 2 minutes maximum."), "err"); return; }
      let blob = null; try { const s = wait("seeked", 5000); v.currentTime = Math.min(.3, (v.duration || 1) / 2); await s; const k = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight)), cv = document.createElement("canvas"); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k); cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height); blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", .8)); } catch (_) { /* vidéo sans aperçu */ }
      if (S !== my) { URL.revokeObjectURL(src); return; }
      my.video = { file: f, src, w: v.videoWidth, h: v.videoHeight, pblob: blob }; draw();
    } catch (_) { URL.revokeObjectURL(src); C.toast(T("Cette vidéo ne peut pas être lue par ton navigateur. Essaie en MP4."), "err"); }
  }

  async function publish() {
    if (!S || S.busy || !valid()) return; const my = S, l = L, uid = C.user.uid, id = P.newId(), btn = l.querySelector("[data-pc-go]"), bar = l.querySelector(".pc-bar"), done = [];
    S.busy = true; btn.disabled = true; btn.textContent = T("Publication…"); l.querySelector(".pc").inert = true;
    const fill = (x) => { bar.hidden = false; bar.firstElementChild.style.transform = `scaleX(${Math.max(.03, Math.min(1, x))})`; };
    const send = (name, blob, type, on) => new Promise((ok, ko) => { const ref = C.storage.ref(`posts_media/${uid}/${id}_${name}`), t = ref.put(blob, { contentType: type, cacheControl: "public,max-age=31536000" }); if (t.on) t.on("state_changed", (s) => on && on(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0)); t.then(() => { done.push(ref); return ref.getDownloadURL(); }).then(ok, ko); });
    const doc = { uid, name: C.pilotName().slice(0, 40), avatar: String((C.profile && C.profile.avatar) || "").slice(0, 500), type: my.type, text: my.text.trim().slice(0, my.type === "thought" ? 400 : 2000), media: [], bg: my.type === "thought" ? my.bg : 0, data: {}, nLikes: 0, nCom: 0, createdAt: C.FieldValue.serverTimestamp() };
    try {
      if (/photo|video/.test(my.type) && !C.storage) throw new Error("stockage");
      if (my.type === "photo") for (let i = 0; i < my.photos.length; i++) { const p = my.photos[i]; doc.media.push({ u: await send(i + ".jpg", p.blob, "image/jpeg", (x) => fill((i + x) / my.photos.length)), w: p.w, h: p.h }); }
      if (my.type === "video") { const v = my.video, ps = v.pblob ? await send("p.jpg", v.pblob, "image/jpeg") : ""; doc.video = { u: await send("v." + (/quicktime/.test(v.file.type) ? "mov" : /webm/.test(v.file.type) ? "webm" : "mp4"), v.file, v.file.type, fill), w: v.w, h: v.h, p: ps }; }
      if (my.type === "card") doc.data = { card: my.card };
      if (my.type === "pack") doc.data = { cards: my.pack.cards.slice(0, 12), label: String(my.pack.label || "").slice(0, 60) };
      if (my.type === "lap") doc.data = { lap: my.lap.docId, chrono: my.lap.chrono, track: my.lap.track, car: my.lap.carName || "", carId: my.lap.carId || "" };
      if (my.type === "car") doc.data = { car: my.car };
      if (my.type === "poll") { doc.text = doc.text.slice(0, window.MAPolls.MAXQ); doc.data = { o: window.MAPolls.clean(my.poll.o), end: new Date(await window.MAPilotStories.clock() + my.poll.h * 3600000) }; }
      if (my.type === "outing") { const o = window.MAOuting.data(my.out); doc.data = o.data; if (o.expiresAt) doc.expiresAt = o.expiresAt; }
      const tags = Array.from(P.tagsOf(doc.text).keys()); if (tags.length) doc.tags = tags;
      const w = C.db.batch(); w.set(C.db.collection("posts").doc(id), doc); w.set(C.db.collection("feed_rate").doc(uid), { at: C.FieldValue.serverTimestamp() }); await w.commit();
      L = null; P.closeSheet(); free(); P.published(Object.assign({ id }, doc, { createdAt: Date.now() })); C.toast(T("Post publié !"), "ok");
    } catch (e) {
      console.warn("Publication :", e && e.message); done.forEach((r) => { try { r.delete().catch(() => {}); } catch (_) { /* rien */ } });
      C.toast(e && (e.code === "permission-denied" || e.code === "storage/unauthorized") ? T("Publication refusée : attends quelques secondes puis réessaie.") : T("Publication impossible : vérifie ta connexion."), "err");
      if (S === my) { S.busy = false; btn.textContent = T("Publier"); bar.hidden = true; l.querySelector(".pc").inert = false; foot(); }
    }
  }
  window.MA.register("Composer", { open });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; P = window.MAPosts;
    document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-post-new]")) open(); });
  });
})();
