/**
 * MOTORAUTO — partage : liens avec aperçu (pages statiques voiture/<id>.html et circuit/…), et images générées
 * (carte à collectionner, résultat de duel, jauge de ma voiture). Tout se fait dans le navigateur, sans serveur.
 */
(function () {
  "use strict";
  let C = null;
  const origin = () => (location.protocol.startsWith("http") ? location.origin : "https://motorauto.fr");

  async function shareLink(title, text, url) {
    document.dispatchEvent(new CustomEvent("ma:shared"));
    try {
      if (navigator.share) { await navigator.share({ title, text, url }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(url); C.toast("Lien copié : colle-le sur Instagram, WhatsApp ou Discord.", "ok"); }
    catch (_) { window.prompt("Copie ce lien :", url); }
  }
  const carUrl = (id) => origin() + "/voiture/" + encodeURIComponent(id) + ".html";

  async function shareBlob(blob, name, title) {
    const file = new File([blob], name, { type: "image/png" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    C.toast("Image enregistrée : partage-la où tu veux.", "ok");
  }
  function loadImg(src) {
    return new Promise((res) => {
      if (!src) return res(null);
      const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src;
    });
  }
  function toBlob(cv) { return new Promise((r) => cv.toBlob(r, "image/png")); }
  const css = (n, d) => (getComputedStyle(document.documentElement).getPropertyValue(n) || "").trim() || d;
  function cover(ctx, img, x, y, w, h) {
    const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function brand(ctx, W, H, accent) {
    ctx.font = "800 34px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; const t1 = "MOTOR", t2 = "AUTO";
    const w1 = ctx.measureText(t1).width, w2 = ctx.measureText(t2).width, x = W / 2 - (w1 + w2) / 2;
    ctx.textAlign = "left"; ctx.fillText(t1, x, H - 46); ctx.fillStyle = accent; ctx.fillText(t2, x + w1, H - 46);
    ctx.textAlign = "center"; ctx.fillStyle = "#9ca3af"; ctx.font = "500 22px system-ui, sans-serif"; ctx.fillText("motorauto.fr", W / 2, H - 16);
  }

  // ------------------------------------------------------------------ carte à collectionner
  /** l'image partagée : la même carte que sur le site (photo, courbe et pastilles IC / IP, nom, trois tuiles) */
  async function shareCard(car, rarityLabel) {
    const W = 1080, H = 1500, k = 2.8, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"), M = window.MACards, G = window.MAGameCore, accent = css("--accent", "#0b6477"), U = "Unbounded, 'Arial Black', sans-serif", T = "Inter, system-ui, sans-serif";
    try { await Promise.all([document.fonts.load("400 60px Unbounded"), document.fonts.load("700 40px Inter")]); } catch (_) { /* polices de secours */ }
    const m = (M && M.RC && M.RC[M.rarityOf(car)]) || "#6b7783", x = G && G.indexOf && !car.special && !car.circuit && !car.livery ? G.indexOf(car.id) : null, img = await loadImg(C.safeUrl(car.image));
    ctx.fillStyle = accent; ctx.fillRect(0, 0, W, H); const g0 = ctx.createRadialGradient(W / 2, 560, 80, W / 2, 560, 900); g0.addColorStop(0, "rgba(255,255,255,.28)"); g0.addColorStop(1, "rgba(0,0,0,.3)"); ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate((W - 300 * k) / 2, 90); ctx.scale(k, k);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24; ctx.fillStyle = "#fffdf8"; rr(ctx, 0, 0, 300, 420, 44); ctx.fill(); ctx.restore();
    ctx.save(); rr(ctx, 0, 0, 300, 420, 44); ctx.clip();
    // le bas prend la teinte du milieu de la photo, puis s'éclaircit
    if (img) { const t = document.createElement("canvas"); t.width = 6; t.height = 5; t.getContext("2d").drawImage(img, img.width * .22, img.height * .3, img.width * .56, img.height * .5, 0, 0, 6, 5); ctx.save(); ctx.filter = "saturate(2)"; ctx.imageSmoothingQuality = "high"; ctx.drawImage(t, 0, 0, 6, 5, -30, 170, 360, 290); ctx.restore(); }
    const g2 = ctx.createLinearGradient(0, 185, 0, 420); [[0, .3], [.42, .62], [.68, .84], [1, .96]].forEach((q) => g2.addColorStop(q[0], `rgba(255,253,248,${q[1]})`)); ctx.fillStyle = g2; ctx.fillRect(0, 185, 300, 235);
    const grad = (a, x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); a.forEach((c, i) => g.addColorStop(i / Math.max(1, a.length - 1), c)); return g; }, ic = x && M.IC_GR ? M.IC_GR[x.ic] : null;
    ctx.lineWidth = 19; const arc = (a, b, c) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.ellipse(150, 0, 244, 277.5, 0, a, b, true); ctx.stroke(); }, L = Math.acos(-162 / 244), Rr = Math.acos(162 / 244), mid = Math.PI / 2;
    if (ic) { arc(L, mid - .004, grad(ic, 0, 0, 150, 0)); arc(mid, Rr, M.IP_COL[x.ip]); } else arc(L, Rr, m);
    ctx.save(); ctx.beginPath(); ctx.ellipse(150, 0, 235.8, 269.6, 0, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = "#1a2426"; ctx.fillRect(0, 0, 300, 270); if (img) cover(ctx, img, 0, 0, 300, 270);
    const g1 = ctx.createLinearGradient(0, 0, 0, 74); g1.addColorStop(0, "rgba(10,18,20,.66)"); g1.addColorStop(1, "rgba(10,18,20,0)"); ctx.fillStyle = g1; ctx.fillRect(0, 0, 300, 74); ctx.restore();
    ctx.lineWidth = 10; ctx.strokeStyle = m; rr(ctx, 0, 0, 300, 420, 44); ctx.stroke(); ctx.restore();
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#fff"; ctx.font = "700 13px " + T; const tw = ctx.measureText(rarityLabel).width; ctx.fillText(rarityLabel, 158, 36.5);
    ctx.save(); ctx.translate(158 - tw / 2 - 12, 32); ctx.rotate(Math.PI / 4); ctx.fillStyle = m; ctx.fillRect(-4.5, -4.5, 9, 9); ctx.lineWidth = 1.3; ctx.strokeStyle = "#fff"; ctx.strokeRect(-4.5, -4.5, 9, 9); ctx.restore();
    let name = String(car.model).replace(/\s*\(.*$/, ""); if (name.toLowerCase().startsWith(String(car.brand).toLowerCase() + " ")) name = name.slice(String(car.brand).length + 1);
    const ink = (q) => (/^(F|D|C|B|IV|VIII|IX|X)$/.test(q) ? "#fff" : "#16231c");
    if (ic) [[44, grad(ic, 23, 279, 65, 321), x.ic, 17], [256, M.IP_COL[x.ip], x.ip, x.ip.length > 3 ? 14 : 17]].forEach((q) => { ctx.fillStyle = q[1]; ctx.beginPath(); ctx.arc(q[0], 300, 21, 0, 7); ctx.fill(); ctx.fillStyle = ink(q[2]); ctx.font = "800 " + q[3] + "px " + T; ctx.fillText(q[2], q[0], 300 + q[3] * .36); });
    ctx.fillStyle = "#16231c"; let z = 24; do { ctx.font = "400 " + z + "px " + U; z -= .5; } while (ctx.measureText(name).width > (ic ? 162 : 262) && z > 9); ctx.fillText(name, 150, 322);
    const st = car.stats || {}, n = (v) => String(v).replace(".", ","), tl = (car.circuit ? [[n(car.km), "km"], [car.countryLabel, ""], [car.since, ""]] : [[st.power, "ch"], [st.speed, "km/h"], [st.zero && n(st.zero), "s"]]).filter((q) => q[0]), tw2 = (268 - 8 * (tl.length - 1)) / (tl.length || 1);
    tl.forEach((q, i) => { const tx = 16 + i * (tw2 + 8), v = String(q[0]); ctx.fillStyle = "rgba(255,255,255,.88)"; rr(ctx, tx, 344, tw2, 56, 16); ctx.fill(); ctx.fillStyle = "#16231c"; let f = q[1] ? 19 : 14; do { ctx.font = (q[1] ? "400 " : "800 ") + f + "px " + (q[1] ? U : T); f -= .5; } while (ctx.measureText(v).width > tw2 - 10 && f > 7); ctx.fillText(v, tx + tw2 / 2, q[1] ? 372 : 377); if (q[1]) { ctx.fillStyle = "#3f4f4d"; ctx.font = "700 12px " + T; ctx.fillText(q[1], tx + tw2 / 2, 389); } });
    ctx.restore();
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = "400 46px " + U; ctx.fillText("MOTORAUTO", W / 2, H - 88); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.font = "600 28px " + T; ctx.fillText("motorauto.fr", W / 2, H - 42);
    shareBlob(await toBlob(cv), "carte-" + car.id + ".png", car.brand + " " + car.model);
  }

  // ------------------------------------------------------------------ résultat d'un duel
  async function duelImage(r) {
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"), accent = css("--accent", "#ef4444");
    ctx.fillStyle = "#0b0f19"; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = "800 54px system-ui"; ctx.fillText("DUEL · " + ({ "100": "0 → 100 km/h", "200": "0 → 200 km/h", "400": "400 m D.A.", "1000": "1000 m D.A." }[r.mode] || "400 m D.A."), W / 2, 120);
    const imgs = await Promise.all([r.a, r.b].map((c) => loadImg(C.safeUrl(c.image))));
    [r.a, r.b].forEach((c, i) => {
      const x = 60 + i * 500, win = r.win === i;
      ctx.save(); rr(ctx, x, 190, 460, 330, 28); ctx.clip(); if (imgs[i]) cover(ctx, imgs[i], x, 190, 460, 330); else { ctx.fillStyle = "#1f2937"; ctx.fillRect(x, 190, 460, 330); } ctx.restore();
      ctx.lineWidth = 8; ctx.strokeStyle = win ? "#fbbf24" : "#374151"; rr(ctx, x, 190, 460, 330, 28); ctx.stroke();
      ctx.fillStyle = "#9ca3af"; ctx.font = "700 28px system-ui"; ctx.fillText(String(c.brand).toUpperCase(), x + 230, 580);
      ctx.fillStyle = "#fff"; ctx.font = "800 40px system-ui"; ctx.fillText(String(c.model).replace(/\s*\(.*$/, "").slice(0, 20), x + 230, 635);
      ctx.fillStyle = win ? "#fbbf24" : "#fff"; ctx.font = "900 120px system-ui"; ctx.fillText((i === 0 ? r.tA : r.tB).toFixed(2).replace(".", ","), x + 230, 800);
      ctx.fillStyle = "#9ca3af"; ctx.font = "600 34px system-ui"; ctx.fillText("secondes", x + 230, 850);
      if (win) { ctx.fillStyle = "#fbbf24"; ctx.font = "800 44px system-ui"; ctx.fillText("🏆 GAGNANT", x + 230, 930); }
    });
    ctx.fillStyle = accent; ctx.font = "900 70px system-ui"; ctx.fillText("VS", W / 2, 380);
    const gap = Math.abs(r.tA - r.tB);
    ctx.fillStyle = "#fff"; ctx.font = "700 44px system-ui"; ctx.fillText(r.win < 0 ? "Égalité parfaite" : `${gap.toFixed(2).replace(".", ",")} s d'écart`, W / 2, 1070);
    ctx.fillStyle = "#6b7280"; ctx.font = "500 24px system-ui"; ctx.fillText("Simulation : boîte, adhérence, aéro, poids (estimation)", W / 2, 1130);
    brand(ctx, W, H, accent);
    shareBlob(await toBlob(cv), "duel.png", "Duel MOTORAUTO");
  }

  // ------------------------------------------------------------------ jauge de ma voiture
  async function gaugeImage(car, name, owner) {
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"), accent = css("--accent", "#ef4444");
    ctx.fillStyle = "#0b0f19"; ctx.fillRect(0, 0, W, H);
    const pw = Number(car.power) || 0, z = Number(car.zero) || 0, maxP = 700;
    const cx = W / 2, cy = 560, R = 380, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, ang = a0 + (a1 - a0) * Math.min(1, pw / maxP);
    ctx.lineCap = "round"; ctx.lineWidth = 34; ctx.strokeStyle = "#1f2937"; ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke();
    ctx.strokeStyle = accent; ctx.beginPath(); ctx.arc(cx, cy, R, a0, ang); ctx.stroke();
    ctx.lineWidth = 8; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * (R - 90), cy + Math.sin(ang) * (R - 90)); ctx.lineTo(cx + Math.cos(ang) * (R + 30), cy + Math.sin(ang) * (R + 30)); ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = "900 190px system-ui"; ctx.fillText(String(pw || "—"), cx, cy + 40);
    ctx.fillStyle = "#9ca3af"; ctx.font = "700 44px system-ui"; ctx.fillText("chevaux", cx, cy + 105);
    ctx.fillStyle = "#fff"; ctx.font = "800 54px system-ui"; ctx.fillText(String(name || "Ma voiture").slice(0, 28), cx, 1010);
    ctx.fillStyle = "#9ca3af"; ctx.font = "600 38px system-ui"; ctx.fillText(owner ? "Garage de " + owner : "", cx, 1065);
    if (z) { ctx.fillStyle = accent; ctx.font = "800 56px system-ui"; ctx.fillText("0-100 en " + String(z).replace(".", ",") + " s", cx, 1160); }
    brand(ctx, W, H, accent);
    shareBlob(await toBlob(cv), "ma-voiture.png", name || "Ma voiture");
  }


  // ------------------------------------------------------------------ « Mon année » (ADD-209)
  const FU = "Unbounded, 'Arial Black', sans-serif", FT = "Inter, system-ui, sans-serif", nfr = (n) => Number(n || 0).toLocaleString("fr-FR");
  const fonts = () => Promise.all([document.fonts.load("400 60px Unbounded"), document.fonts.load("700 40px Inter")]).catch(() => null);
  const line = (ctx, t, x, y, max, z, font) => { let k = z; do { ctx.font = font(k); k -= 2; } while (ctx.measureText(t).width > max && k > 14); ctx.fillText(t, x, y); };
  /** fond commun aux images de pilote : la couleur du thème, avec de grands arcs de compte-tours */
  function stage(ctx, W, H, accent) {
    ctx.fillStyle = accent; ctx.fillRect(0, 0, W, H); const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, "rgba(255,255,255,.16)"); g.addColorStop(.5, "rgba(0,0,0,.12)"); g.addColorStop(1, "rgba(0,0,0,.55)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,.09)"; ctx.lineWidth = 46; [420, 560, 700, 840].forEach((r) => { ctx.beginPath(); ctx.arc(W, H * .06, r, 0, Math.PI * 2); ctx.stroke(); });
  }
  /** récapitulatif de l'année, au format story */
  async function yearCanvas(y) {
    const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d"); await fonts(); stage(ctx, W, H, css("--accent", "#0b6477"));
    const av = await loadImg(C.safeUrl(y.avatar)), car = y.brandCar || y.best, img = car ? await loadImg(C.safeUrl(car.image)) : null; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
    ctx.font = "400 210px " + FU; ctx.fillText(String(y.year), W / 2, 330); ctx.font = "400 46px " + FU; ctx.fillText("Mon année MOTORAUTO", W / 2, 415);
    if (img) { ctx.save(); rr(ctx, 90, 490, 900, 560, 56); ctx.clip(); cover(ctx, img, 90, 490, 900, 560); const v = ctx.createLinearGradient(0, 780, 0, 1050); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.72)"); ctx.fillStyle = v; ctx.fillRect(90, 490, 900, 560); ctx.restore(); ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.font = "700 32px " + FT; ctx.fillText(y.brandCar ? "Ma marque de l'année" : "Ma plus belle carte", 140, 950); line(ctx, y.brandCar ? y.brand : car.brand + " " + car.model, 140, 1012, 800, 54, (k) => "400 " + k + "px " + FU); ctx.textAlign = "center"; }
    const cells = [[y.cards, "cartes"], [y.days, "jours d'affilée"], [y.laps, "chronos"], [y.posts, "posts"], [y.badges, "succès"], [y.wins, "victoires"]].filter((c) => c[0] > 0).slice(0, 4), y0 = img ? 1100 : 620;
    cells.forEach((c, i) => { const x = 90 + (i % 2) * 460, yy = y0 + Math.floor(i / 2) * 250; ctx.fillStyle = "rgba(0,0,0,.24)"; rr(ctx, x, yy, 440, 230, 48); ctx.fill(); ctx.fillStyle = "#fff"; line(ctx, nfr(c[0]), x + 220, yy + 128, 380, 92, (k) => "400 " + k + "px " + FU); ctx.font = "600 34px " + FT; ctx.fillText(c[1], x + 220, yy + 186); });
    const by = 1690; ctx.save(); ctx.beginPath(); ctx.arc(170, by, 66, 0, 7); ctx.clip(); if (av) cover(ctx, av, 104, by - 66, 132, 132); else { ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(104, by - 66, 132, 132); } ctx.restore(); ctx.lineWidth = 6; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.arc(170, by, 66, 0, 7); ctx.stroke();
    ctx.textAlign = "left"; ctx.fillStyle = "#fff"; line(ctx, String(y.name || "Pilote"), 266, by - 2, 700, 46, (k) => "400 " + k + "px " + FU); ctx.font = "600 32px " + FT; ctx.fillText(y.rank ? `${nfr(y.rank)}${y.rank === 1 ? "er" : "e"} sur ${nfr(y.pilots)} pilotes · motorauto.fr` : "motorauto.fr", 266, by + 46);
    return cv;
  }
  async function yearImage(y) { shareBlob(await toBlob(await yearCanvas(y)), "mon-annee-motorauto.png", "Mon année MOTORAUTO"); }
  /** une image déjà dessinée, posée dans une nouvelle story ou un nouveau post */
  async function toStory(cv) { if (window.MALazy) await window.MALazy.load("story"); if (window.MAStoryMaker) window.MAStoryMaker.open({ image: cv }); else C.toast("Chargement impossible : vérifie ta connexion.", "err"); }
  async function toFeed(cv, text) { const b = await new Promise((r) => cv.toBlob(r, "image/jpeg", .92)); window.MAComposer.open({ type: "photo", blob: b, text }); }

  window.MAShare = { yearImage, yearCanvas, toStory, toFeed, kit: { stage, line, fonts, cover, rr, loadImg, FU, FT },  shareLink, carUrl, shareBlob, shareCard, duelImage, gaugeImage, origin };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    // chronos : bouton partager (garage, classement) → partage natif ou lien copié
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-share-lap]"); if (!b) return;
      const d = b.dataset, who = d.pilot ? d.pilot + " a fait " : "J'ai fait ";
      shareLink("Chrono MOTORAUTO", `${who}${d.chrono} sur ${d.track} avec ${d.car} — MOTORAUTO`, origin() + "/#/classement/chronos");
    });
    // fiche voiture : « Partager » (lien vers la page statique avec aperçu) et adversaire du duel
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sheet-share]"), car = b && C.carsById.get(b.dataset.id); if (!car) return;
      shareLink(car.brand + " " + car.model, `${car.brand} ${car.model} : ${car.stats.power} ch, ${car.stats.speed} km/h — fiche MOTORAUTO`, carUrl(car.id));
    });
    document.addEventListener("ma:car-rendered", (e) => {
      const car = e.detail.car, d = document.getElementById("sheet-duel-btn"); if (!d) return;
      const o = C.cars.find((c) => c.id !== car.id && Math.abs(c.stats.power - car.stats.power) < 40 && c.category === car.category) || C.cars[0];
      d.href = "#/duel/" + encodeURIComponent(car.id) + "/" + encodeURIComponent(o.id);
    });
  });
})();
