/**
 * MOTORAUTO — « Ma carte pilote » : ta propre carte à collectionner (pseudo, photo, niveau, titre, chiffres clés, meilleures cartes),
 * générée dans le navigateur, avec le logo MOTORAUTO, à enregistrer ou partager comme image.
 * Bouton « 🪪 Ma carte pilote » à côté de « Progression » dans l'onglet Collection.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  if (!G) return;
  let C = null, busy = false;
  const M = () => window.MACards;
  const css = (n, d) => (getComputedStyle(document.documentElement).getPropertyValue(n) || "").trim() || d;
  const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  const cover = (ctx, img, x, y, w, h) => { const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s; ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h); };
  const fit = (ctx, text, max) => { let t = String(text); while (t.length > 3 && ctx.measureText(t).width > max) t = t.slice(0, -2); return t === String(text) ? t : t + "…"; };
  const RC = { common: "#64748b", rare: "#1d63d8", epic: "#7c2fd0", legendary: "#e08a00", shiny: "#00a3ad", mythic: "#8c1535", special: "#6b7783" };

  function facts() {
    const doc = M().mine(), uid = C.user.uid, owned = (doc && doc.owned) || {}, cars = M().pool();
    const have = cars.filter((c) => (owned[c.id] || 0) > 0), best = have.slice().sort((a, b) => G.ORDER.indexOf(M().rarityOf(a)) - G.ORDER.indexOf(M().rarityOf(b)) || (b.stats.power - a.stats.power)).slice(0, 3);
    let lvl = null; try { lvl = window.MAGame.levelOf(window.MAGame.statsOf(uid).xp).level; } catch (_) { /* facultatif */ }
    const cosm = window.MACosm ? window.MACosm.get(uid) : {}, bt = (doc && doc.bt) || {};
    const high = have.filter((c) => ["legendary", "shiny", "mythic"].indexOf(M().rarityOf(c)) >= 0).length;
    return { name: (C.profile && C.profile.username) || (C.user.displayName) || "Pilote", avatar: (C.profile && C.profile.avatar) || "", total: have.length, of: cars.length, high, wins: Number(bt.w) || 0, streak: Number(bt.best) || 0, best, lvl, frame: cosm.frame && G.FRAMES[cosm.frame] ? G.FRAMES[cosm.frame] : null, title: cosm.title && G.TITLES[cosm.title] ? G.TITLES[cosm.title].name : "", dream: (window.MAProfileExtra && window.MAProfileExtra.mine().dreamCar) || "", city: (window.MAProfileExtra && window.MAProfileExtra.mine().city) || "" };
  }
  /** même dessin que les cartes du jeu : grande photo, ligne courbe, nom, puis les chiffres et les trois plus belles cartes */
  async function draw() {
    const f = facts(), K = window.MAShare.kit, W = 1080, H = 1500, cv = document.createElement("canvas"); cv.width = W; cv.height = H; await K.fonts();
    const ctx = cv.getContext("2d"), accent = css("--accent", "#0b6477"), ring = f.frame ? f.frame.color : accent, U = K.FU, I = K.FT, x0 = 90, y0 = 70, w = 900, h = 1300, uni = (k) => "400 " + k + "px " + U;
    K.stage(ctx, W, H, accent);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24; ctx.fillStyle = "#fffdf8"; rr(ctx, x0, y0, w, h, 110); ctx.fill(); ctx.restore();
    ctx.save(); rr(ctx, x0, y0, w, h, 110); ctx.clip();
    const img = await loadImg(C.safeUrl(f.avatar) || f.avatar); ctx.save(); ctx.beginPath(); ctx.ellipse(W / 2, y0, 1060, 720, 0, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = "#1a2426"; ctx.fillRect(x0, y0, w, 760);
    if (img) cover(ctx, img, x0, y0, w, 740); else { ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.textAlign = "center"; ctx.font = uni(380); ctx.fillText(f.name.charAt(0).toUpperCase(), W / 2, y0 + 500); }
    const g = ctx.createLinearGradient(0, y0, 0, y0 + 190); g.addColorStop(0, "rgba(10,18,20,.62)"); g.addColorStop(1, "rgba(10,18,20,0)"); ctx.fillStyle = g; ctx.fillRect(x0, y0, w, 190); ctx.restore();
    ctx.lineWidth = 20; [[Math.PI, Math.PI / 2 + .006, ring], [Math.PI / 2 - .006, 0, f.frame && f.frame.c2 ? f.frame.c2 : accent]].forEach((a) => { ctx.strokeStyle = a[2]; ctx.beginPath(); ctx.ellipse(W / 2, y0 + 8, 1060, 720, 0, a[0], a[1], true); ctx.stroke(); }); ctx.restore();
    ctx.lineWidth = 26; ctx.strokeStyle = ring; rr(ctx, x0 + 13, y0 + 13, w - 26, h - 26, 98); ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = "700 36px " + I; if (f.lvl) ctx.fillText("Niveau " + f.lvl.n + " · " + f.lvl.name, W / 2, y0 + 92);
    ctx.fillStyle = "#16231c"; K.line(ctx, f.name, W / 2, y0 + 850, 760, 74, uni); const sub = [f.title, f.city].filter(Boolean).join(" · "); ctx.fillStyle = "#3f4f4d"; if (sub) K.line(ctx, sub, W / 2, y0 + 906, 740, 34, (k) => "600 " + k + "px " + I);
    [[f.total, f.total > 1 ? "cartes" : "carte"], [f.streak || f.high, f.streak ? "victoires de suite" : "cartes rares"], [f.wins, f.wins > 1 ? "victoires" : "victoire"]].forEach((s, i) => { const x = W / 2 + (i - 1) * 262; ctx.fillStyle = "#eef1ec"; rr(ctx, x - 122, y0 + 944, 244, 128, 34); ctx.fill(); ctx.fillStyle = "#16231c"; K.line(ctx, Number(s[0]).toLocaleString("fr-FR"), x, y0 + 1010, 210, 48, uni); ctx.fillStyle = "#3f4f4d"; K.line(ctx, s[1], x, y0 + 1050, 216, 27, (k) => "600 " + k + "px " + I); });
    const pics = await Promise.all(f.best.map((c) => loadImg(C.safeUrl(c.image)))); f.best.forEach((c, i) => { const x = W / 2 + (i - (f.best.length - 1) / 2) * 262 - 122, y = y0 + 1094; ctx.save(); rr(ctx, x, y, 244, 138, 34); ctx.clip(); ctx.fillStyle = "#1a2426"; ctx.fillRect(x, y, 244, 138); if (pics[i]) cover(ctx, pics[i], x, y, 244, 138); ctx.restore(); ctx.lineWidth = 9; ctx.strokeStyle = RC[M().rarityOf(c)] || "#6b7783"; rr(ctx, x + 4.5, y + 4.5, 235, 129, 30); ctx.stroke(); });
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = uni(44); ctx.fillText("MOTORAUTO", W / 2, H - 58); ctx.font = "600 26px " + I; ctx.fillText("motorauto.fr", W / 2, H - 20);
    return { cv, name: f.name };
  }
  const T = (s) => (window.MAI18n && window.MAI18n.t ? window.MAI18n.t(s) : s);
  async function open() {
    if (busy || !C || !C.user || !M()) return; busy = true;
    try { if (!M().mine()) await M().load(false); if (window.MAGame) await window.MAGame.loadAll(false).catch(() => null);
      const { cv, name } = await draw(), url = cv.toDataURL("image/png");
      const o = document.createElement("div"); o.className = "tcg-overlay on"; o.dataset.kind = "pilotcard"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", T("Ma carte de pilote"));
      o.innerHTML = `<div class="tcg-stage"><button type="button" class="dc-x" data-x aria-label="${T("Fermer")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button><div class="pk3" style="text-align:center"><h2>${T("Ma carte de pilote")}</h2><img alt="${T("Ma carte de pilote")}" src="${url}" style="max-width:min(78vw,340px);max-height:58vh;border-radius:26px">
        <div class="tcg-actions pc-sh"><button type="button" class="cta-btn fill-btn" data-to="story">${T("Dans ma story")}</button><button type="button" class="cta-btn btn-ghost" data-to="feed">${T("Dans le fil")}</button><button type="button" class="cta-btn btn-ghost" data-share>${T("Image")}</button></div></div></div>`;
      document.body.appendChild(o); document.body.classList.add("tcg-open");
      const close = () => { o.remove(); document.body.classList.remove("tcg-open"); document.removeEventListener("keydown", k); }, k = (e) => { if (e.key === "Escape") close(); };
      document.addEventListener("keydown", k);
      o.addEventListener("click", async (e) => {
        if (e.target === o || e.target.closest("[data-x]")) return close();
        const to = e.target.closest("[data-to]"); if (to) { close(); if (to.dataset.to === "story") window.MAShare.toStory(cv); else window.MAShare.toFeed(cv, T("Ma carte de pilote") + " #motorauto"); return; }
        if (e.target.closest("[data-share]")) { const blob = await new Promise((r) => cv.toBlob(r, "image/png")); if (window.MAShare) window.MAShare.shareBlob(blob, "carte-pilote-" + name.replace(/[^\w-]+/g, "_") + ".png", T("Ma carte pilote MOTORAUTO")); }
      });
    } catch (e) { C.toast("Impossible de créer l'image (photo non autorisée ?). Réessaie.", "err"); }
    finally { busy = false; }
  }
  function inject() {
    const root = document.getElementById("cards-root"); if (!root || root.querySelector("[data-pcard]")) return;
    const anchor = root.querySelector("[data-cplus]") || root.querySelector(".cg-recycle");
    if (anchor) { const b = document.createElement("button"); b.type = "button"; b.className = "cg-recycle"; b.dataset.pcard = "1"; b.textContent = "🪪 Ma carte pilote"; b.addEventListener("click", open); anchor.insertAdjacentElement("beforebegin", b); }
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; let q = 0;
    new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; inject(); }); }).observe(document.body, { childList: true, subtree: true }); inject();
  });
  window.MAPilotCard = { open, draw };
})();
