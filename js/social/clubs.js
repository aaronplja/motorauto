/**
 * MOTORAUTO — clubs par marque ou par région : liste, création, page du club (bannière, photo, fil, classement, règles) et personnalisation.
 *   clubs/{kind-slug}        { kind: brand|region, key, name, desc, ownerUid, createdAt, image (photo), banner, rules, viceUid, chatEnabled }   (un seul club par marque / région)
 *   club_members/{club_uid}  { clubId, uid, name, avatar, joinedAt }
 *   club_posts/{auto}        { clubId, uid, name, avatar, text, createdAt }
 */
(function () {
  "use strict";
  let C = null, clubs = [], members = [], cur = null, listFx = null, listN = 0, XP = () => 0;
  const REGIONS = ["Auvergne-Rhône-Alpes", "Bourgogne-Franche-Comté", "Bretagne", "Centre-Val de Loire", "Corse", "Grand Est", "Hauts-de-France", "Île-de-France", "Normandie", "Nouvelle-Aquitaine", "Occitanie", "Pays de la Loire", "Provence-Alpes-Côte d'Azur", "Outre-mer", "Belgique", "Suisse", "Luxembourg", "Autre pays"];
  const slug = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0);
  const nf = (n) => Number(n).toLocaleString("fr-FR");
  const isMember = (id) => !!C.user && members.some((m) => m.clubId === id && m.uid === C.user.uid);

  async function loadAll() {
    const [cs, ms] = await Promise.all([C.db.collection("clubs").limit(300).get(), C.db.collection("club_members").limit(2000).get()]);
    clubs = cs.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    members = ms.docs.map((d) => Object.assign({ id: d.id }, d.data()));
  }
  async function xpMap() {
    try { if (window.MAGame) { const d = await window.MAGame.loadAll(); return (uid) => (d.map.get(uid) || { xp: 0 }).xp; } } catch (_) { /* classement sans XP */ }
    return () => 0;
  }
  const membersOf = (id) => members.filter((m) => m.clubId === id);

  const $ = (id) => document.getElementById(id), T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => C.esc(String(s == null ? "" : s));
  const imgOk = (u) => typeof u === "string" && /^https:\/\/firebasestorage\.googleapis\.com\//.test(u);
  const pl = (n, one, many) => nf(n) + " " + T(n > 1 ? many : one), kindOf = (c) => T(c.kind === "brand" ? "Club de marque" : "Club régional"), hubArt = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  const owner = (c) => !!C.user && c.ownerUid === C.user.uid, staff = (c) => owner(c) || (!!C.user && (C.isAdmin || c.viceUid === C.user.uid));
  const skel = () => `<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:170px"></i><i class="skel" style="height:90px"></i><i class="skel" style="height:90px"></i></div>`;
  /** photo du club ; sans photo : le logo de la marque, ou un repère pour une région */
  const face = (c, cls) => `<span class="cl-face ${cls || ""}" ${c.kind === "brand" ? `data-brand="${esc(c.key)}"` : ""}>${imgOk(c.image) ? `<img src="${esc(c.image)}" alt="" loading="lazy">` : c.kind === "brand" ? `<i class="brand-dot" aria-hidden="true">${esc(String(c.key || "").replace(/[^A-Za-zÀ-ÿ0-9]/g, "").slice(0, 2).toUpperCase())}</i>` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></svg>`}</span>`;
  const carPic = (c) => { if (c.kind !== "brand") return ""; const x = C.cars.find((k) => k.brand === c.key && k.image); return x ? C.safeUrl(x.image) || "" : ""; };
  /** bannière ; à défaut une voiture de la marque, sinon les couleurs du thème */
  const coverSrc = (c) => (imgOk(c.banner) ? c.banner : carPic(c)), hueOf = (n) => { let h = 5; for (const x of String(n)) h = (h * 31 + x.charCodeAt(0)) >>> 0; return [204, 14, 152, 34, 268, 344, 186, 226][h % 8]; };
  const cover = (c) => { const u = coverSrc(c); return `<span class="cl-ban${u ? " pic" : ""}" aria-hidden="true">${u ? `<img src="${esc(u)}" alt="" loading="lazy">` : ""}</span>`; };

  // ------------------------------------------------------------------ liste des clubs
  const F0 = { kind: "all", query: "", sort: "xp" }, f = Object.assign({}, F0);
  const rowsOf = () => clubs.map((c) => { const ms = membersOf(c.id); return Object.assign({}, c, { n: ms.length, xp: ms.reduce((s, m) => s + XP(m.uid), 0) }); }).sort((a, b) => b.xp - a.xp || b.n - a.n).map((c, i) => Object.assign(c, { rank: i + 1 }));
  const card = (c) => `<a class="cl-c" href="#/club/${encodeURIComponent(c.id)}">${cover(c)}${face(c)}<span class="cl-t"><b data-no-i18n>${esc(c.name)}</b><small>${kindOf(c)}</small></span><span class="cl-k"><span><b>${nf(c.n)}</b>${T(c.n > 1 ? "membres" : "membre")}</span><span><b>${nf(c.xp)}</b>XP</span><em>${c.rank}<sup>${c.rank === 1 ? T("er") : T("e")}</sup></em></span></a>`;
  async function renderList() {
    const root = $("clubs-root"); if (!root) return; listFx = null; root.innerHTML = skel();
    try { await loadAll(); } catch (_) { root.innerHTML = `<div class="empty-note error">${T("Clubs indisponibles pour le moment.")}</div>`; return; }
    XP = await xpMap(); if (!C.Router.is("clubs")) return;
    const rows = rowsOf(), mine = rows.filter((c) => isMember(c.id)), nm = new Set(members.map((m) => m.uid)).size;
    root.innerHTML = `<div class="bq pj"><section class="bq-w pj-hero"><div class="bq-wt"><small>${T("Les clubs")}</small><b>${nf(rows.length)}</b><p>${pl(nm, "pilote réuni par marque ou par région.", "pilotes réunis par marque ou par région.")}</p><div class="bq-wa"><button type="button" data-club-new>${T("Créer un club")}</button></div></div>${hubArt("clubs")}</section>
      ${mine.length ? `<section class="bq-s"><header class="bq-h"><h2>${T(mine.length > 1 ? "Tes clubs" : "Ton club")}</h2></header><div class="cl-g">${mine.map(card).join("")}</div></section>` : ""}
      <section class="bq-s"><header class="bq-h"><h2>${T("Tous les clubs")}</h2></header><div id="cl-fx"></div><div id="cl-list"></div></section></div>`;
    const draw = () => {
      const q = slug(f.query), l = rows.filter((c) => (f.kind === "all" || c.kind === f.kind) && (!q || slug(c.name + " " + c.key).includes(q)));
      l.sort(f.sort === "name" ? (a, b) => a.name.localeCompare(b.name, "fr") : f.sort === "n" ? (a, b) => b.n - a.n || a.rank - b.rank : (a, b) => a.rank - b.rank); listN = l.length; if (listFx) listFx.paint();
      const box = $("cl-list"); if (box) box.innerHTML = l.length ? `<div class="cl-g">${l.map(card).join("")}</div>` : `<div class="empty-note"><b>${T("Aucun club ici")}</b><span>${T(rows.length ? "Essaie une autre recherche ou retire un filtre." : "Crée le premier !")}</span></div>`;
    };
    listFx = window.MAFilters.mount($("cl-fx"), { search: { id: "cl-q", ph: "Rechercher un club…" }, quick: "kind", noun: ["club", "clubs"], count: () => listN, get: () => f, set: (k, v, quiet) => { f[k] = v; if (!quiet) draw(); }, apply: draw,
      sort: { opts: [["xp", "Classement"], ["n", "Le plus de membres"], ["name", "Nom (A-Z)"]] }, groups: [{ key: "kind", label: "Type", opts: [["all", "Tous"], ["brand", "Par marque"], ["region", "Par région"]] }] });
    draw();
  }
  /** fenêtre « Créer un club » : marque ou région, puis la description ; un club qui existe déjà est proposé à la place */
  function createWin() {
    if (!C.requireLogin()) return;
    if (window.MAMute && window.MAMute.active()) { C.toast(window.MAMute.message(), "err"); return; }
    let kind = "brand", key = "", q = "";
    const brands = Array.from(new Set(C.cars.map((c) => c.brand))).sort((a, b) => a.localeCompare(b, "fr"));
    const o = window.MAShop.pop(T("Créer un club"), `<h2>${T("Créer un club")}</h2><div class="cl-new"></div>`, "wide cl-pop"), box = o.querySelector(".cl-new");
    const list = () => { const n = slug(q), l = (kind === "brand" ? brands : REGIONS).filter((x) => slug(x).includes(n)); return l.map((x) => { const has = clubs.some((c) => c.id === kind + "-" + slug(x)); return `<button type="button" class="cl-o${key === x ? " on" : ""}" ${kind === "brand" ? `data-brand="${esc(x)}"` : ""} data-ck="${esc(x)}" aria-pressed="${key === x}">${kind === "brand" ? `<i class="brand-dot" aria-hidden="true">${esc(x.replace(/[^A-Za-zÀ-ÿ0-9]/g, "").slice(0, 2).toUpperCase())}</i>` : ""}<b data-no-i18n>${esc(x)}</b>${has ? `<small>${T("Existe déjà")}</small>` : ""}</button>`; }).join("") || `<p class="bq-ab">${T("Aucun résultat.")}</p>`; };
    const draw = () => {
      const id = key && kind + "-" + slug(key), has = id && clubs.find((c) => c.id === id);
      box.innerHTML = `<div class="du-ch" role="group" aria-label="${T("Type")}">${[["brand", "Une marque"], ["region", "Une région"]].map(([k, l]) => `<button type="button" class="fx-chip${kind === k ? " on" : ""}" data-kd="${k}" aria-pressed="${kind === k}">${T(l)}</button>`).join("")}</div>
        <label class="du-q"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/></svg><input type="search" id="cn-q" value="${esc(q)}" placeholder="${T(kind === "brand" ? "Chercher une marque…" : "Chercher une région…")}" autocomplete="off" aria-label="${T("Rechercher")}"></label>
        <div class="cl-ol">${list()}</div>
        ${has ? `<p class="bq-ab">${T("Ce club existe déjà.")}</p><a class="cta-btn fill-btn" href="#/club/${encodeURIComponent(id)}" data-x>${T("Voir le club")}</a>` : `<label class="cl-f"><span>${T("Description (facultatif)")}</span><input type="text" id="cn-desc" maxlength="160" placeholder="${T("Ex. Les fans de Peugeot sportives")}"></label><p class="cl-err" id="cn-error" role="alert"></p><button type="button" class="cta-btn fill-btn" data-create ${key ? "" : "disabled"}>${key ? `${T("Créer")} « ${esc(kind === "brand" ? "Club " + key : key)} »` : T("Choisis d'abord")}</button>`}`;
    };
    draw();
    o.addEventListener("input", (e) => { if (e.target.id === "cn-q") { q = e.target.value; o.querySelector(".cl-ol").innerHTML = list(); } });
    o.addEventListener("click", async (e) => {
      const kd = e.target.closest("[data-kd]"); if (kd) { kind = kd.dataset.kd; key = q = ""; draw(); return; }
      const ck = e.target.closest("[data-ck]"); if (ck) { const l = o.querySelector(".cl-ol"), y = l.scrollTop, d = o.querySelector("#cn-desc"), dv = d ? d.value : ""; key = ck.dataset.ck; draw(); o.querySelector(".cl-ol").scrollTop = y; const n = o.querySelector("#cn-desc"); if (n) n.value = dv; return; }
      const b = e.target.closest("[data-create]"); if (!b) return; b.disabled = true; const id = kind + "-" + slug(key);
      try {
        await C.db.collection("clubs").doc(id).set({ kind, key, name: kind === "brand" ? "Club " + key : key, desc: o.querySelector("#cn-desc").value.trim().slice(0, 160), ownerUid: C.user.uid, createdAt: C.FieldValue.serverTimestamp() });
        await join(id, true); o.close(); C.toast(T("Club créé ! Ajoute-lui une photo et une bannière."), "ok"); C.Router.go({ name: "club", params: { id } });
      } catch (ex) { b.disabled = false; o.querySelector("#cn-error").textContent = T("Création impossible") + " : " + ex.message; }
    });
  }

  // ------------------------------------------------------------------ page d'un club
  async function renderClub(id) {
    const root = $("club-root"), title = document.querySelector("#page-club .page-title"); if (!root) return; const again = cur === id && root.querySelector(".fv-m");
    if (!again) root.innerHTML = skel(); cur = id;
    try { await loadAll(); } catch (_) { root.innerHTML = `<div class="empty-note error">${T("Club indisponible.")}</div>`; return; }
    const club = clubs.find((c) => c.id === id); if (cur !== id) return;
    if (!club) { if (title) title.textContent = T("Club introuvable"); root.innerHTML = `<h1 class="fv-title nf-t">${T("Club introuvable")}</h1><div class="empty-note">${T("Ce club n'existe pas ou a été supprimé.")}</div>`; return; }
    if (title) title.textContent = "Club"; XP = await xpMap();
    let posts = []; try { const s = await C.db.collection("club_posts").where("clubId", "==", id).limit(80).get(); posts = s.docs.map((d) => Object.assign({ id: d.id }, d.data())).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || tsMs(b.createdAt) - tsMs(a.createdAt)); } catch (_) { /* règles */ }
    if (cur !== id) return;
    const ms = membersOf(id), mem = isMember(id), me = rowsOf().find((c) => c.id === id), cars = club.kind === "brand" ? C.cars.filter((c) => c.brand === club.key) : [], own = owner(club), pres = ms.find((m) => m.uid === club.ownerUid);
    const team = [[pres, "Président"], [club.viceUid && ms.find((m) => m.uid === club.viceUid), "Modérateur"]].filter((x) => x[0]);
    const canChat = club.chatEnabled && (mem || C.isAdmin);
    const Z = window.MAFicheMag, src = coverSrc(club), top = ms.slice().sort((a, b) => XP(b.uid) - XP(a.uid));
    const chat = `data-cl-go="#/chat/club/${encodeURIComponent(id)}"`, ranked = rowsOf(), at = ranked.findIndex((c) => c.id === id);
    const acts = [mem ? null : ["plus", "Rejoindre", `data-club-join="${esc(id)}"`], canChat ? ["chat", "Discussion", chat] : own && !club.chatEnabled ? ["chat", "Créer la discussion", `data-club-chat-create="${esc(id)}"`] : null, own ? ["tune", "Personnaliser", "data-club-edit"] : null, mem ? ["out", "Quitter", `data-club-join="${esc(id)}"`] : null].filter(Boolean);
    root.innerHTML = `<div class="fv fv-m cl">
      ${Z.hero({ src, art: src ? "" : face(club, "big"), alt: club.name, lead: `${src ? face(club) : ""}<span>${kindOf(club)}${me ? ` · ${me.rank}${me.rank === 1 ? T("er") : T("e")} ${T("au classement")}` : ""}</span>`, title: club.name,
        nums: [[nf(ms.length), "", ms.length > 1 ? "membres" : "membre"], [nf(me ? me.xp : 0), "", "XP"], cars.length ? [nf(cars.length), "", cars.length > 1 ? "fiches" : "fiche"] : [nf(posts.length), "", posts.length > 1 ? "messages" : "message"]], text: club.desc || "", chips: [], acts, share: "data-club-share" })}
      ${top.length ? `<section class="cl-mb" aria-label="${T("Membres")}"><h2 class="sheet-section-head">${T("Membres")}</h2><div class="cl-mr">${top.slice(0, 24).map((m, i) => `<a href="#/pilote/${encodeURIComponent(m.uid)}">${C.avatarImg(m.avatar, "cl-av")}${i < 3 && XP(m.uid) ? `<i>${i + 1}</i>` : ""}<b data-no-i18n>${esc(m.name || "Pilote")}</b><small>${nf(XP(m.uid))} XP</small></a>`).join("")}${top.length > 24 ? `<span class="cl-mo">+${nf(top.length - 24)}</span>` : ""}</div></section>` : ""}
      <div class="cl-cols"><div class="cl-main"><div id="club-week" class="cl-week"></div>
        <section class="bq-s"><header class="bq-h"><h2>${T("Fil du club")}</h2></header>
          ${mem ? `<form id="club-post-form" class="cl-post">${C.avatarImg((C.profile || {}).avatar, "cl-av")}<textarea id="club-post-text" maxlength="500" rows="1" placeholder="${T("Écris au club…")}" aria-label="${T("Message au club")}"></textarea><button type="submit" class="cta-btn fill-btn">${T("Publier")}</button></form>` : `<p class="pj-lead">${T("Rejoins le club pour publier dans son fil.")}</p>`}
          ${posts.length ? `<div class="cl-fil">${posts.map((p) => postHtml(p, club)).join("")}</div>` : `<div class="empty-note"><b>${T("Le fil est vide")}</b><span>${T("Écris le premier message du club.")}</span></div>`}</section></div>
        <aside class="cl-side"><div id="club-rankbox"></div>
          ${team.length ? `<section class="bq-s"><header class="bq-h"><h2>${T("L'équipe")}</h2></header><div class="cl-card">${team.map(([m, r]) => `<a class="cl-m" href="#/pilote/${encodeURIComponent(m.uid)}">${C.avatarImg(m.avatar, "cl-av")}<span><b data-no-i18n>${esc(m.name || "Pilote")}</b><small>${T(r)}</small></span></a>`).join("")}</div></section>` : ""}
          ${club.rules ? `<section class="bq-s"><header class="bq-h"><h2>${T("Règles du club")}</h2></header><div class="cl-card cl-rules" data-no-i18n>${esc(club.rules).replace(/\n/g, "<br>")}</div></section>` : ""}
          ${cars.length ? `<section class="bq-s"><header class="bq-h"><h2>${T("Fiches")} ${esc(club.key)}</h2></header><div class="cl-cars">${cars.filter((c) => c.image).slice(0, 8).map((c) => `<a href="#/voiture/${encodeURIComponent(c.id)}"><img src="${esc(C.safeUrl(c.image) || "")}" alt="" loading="lazy" data-fallback="car"><b data-no-i18n>${esc(String(c.model).replace(/\s*\(.*$/, ""))}</b></a>`).join("")}</div></section>` : ""}
        </aside></div></div>`;
    Z.show({ key: id, page: "page-club", src, hue: src ? null : hueOf(club.name), words: ["Club précédent", "Club suivant", "Suivant"], near: (d) => { if (at < 0 || ranked.length < 2) return null; const c = ranked[(at + d + ranked.length) % ranked.length], u = coverSrc(c); return { path: "/club/" + encodeURIComponent(c.id), src: u, art: u ? "" : face(c), title: c.name }; } });
    root.querySelector("[data-club-share]").onclick = () => Z.share(club.name, "/club/" + encodeURIComponent(id));
    root.querySelectorAll("[data-cl-go]").forEach((b) => { b.onclick = () => { location.hash = b.dataset.clGo; }; });
    const fm = $("club-post-form"); if (fm) fm.addEventListener("submit", post);
    const ta = $("club-post-text"); if (ta) ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(160, ta.scrollHeight) + "px"; });
    document.dispatchEvent(new CustomEvent("ma:club", { detail: { id } }));
  }
  function postHtml(p, club) {
    const st = staff(club), mine = C.user && (C.user.uid === p.uid || C.isAdmin);
    return `<article class="cl-p${p.pinned ? " pin" : ""}"><a href="#/pilote/${encodeURIComponent(p.uid)}" aria-hidden="true" tabindex="-1">${C.avatarImg(p.avatar, "cl-av")}</a><div><header><a href="#/pilote/${encodeURIComponent(p.uid)}"><b data-no-i18n>${esc(p.name || "Pilote")}</b></a><small>${p.pinned ? T("Annonce") + " · " : ""}${window.MACommunity ? window.MACommunity.ago(tsMs(p.createdAt)) : ""}</small></header><p data-no-i18n>${esc(p.text)}</p>
      ${st || mine ? `<footer>${st ? `<button type="button" data-club-pin="${esc(p.id)}" data-pinned="${p.pinned ? 1 : 0}">${T(p.pinned ? "Désépingler" : "Épingler")}</button>` : ""}${mine ? `<button type="button" data-club-post-del="${esc(p.id)}">${T("Supprimer")}</button>` : ""}</footer>` : ""}</div></article>`;
  }

  // ------------------------------------------------------------------ personnaliser le club (président)
  function editWin() {
    const id = cur, get = () => clubs.find((c) => c.id === id), c0 = get(); if (!c0 || !owner(c0)) return; let busy = false;
    const o = window.MAShop.pop(T("Personnaliser le club"), `<h2>${T("Personnaliser le club")}</h2><div class="cl-ed"><div class="cl-pv"></div><input type="file" accept="image/*" hidden data-f="banner"><input type="file" accept="image/*" hidden data-f="image">
      <label class="cl-f"><span>${T("Description")}</span><input type="text" id="ce-desc" maxlength="160" value="${esc(c0.desc || "")}" placeholder="${T("Une phrase pour présenter le club")}"></label>
      <label class="cl-f"><span>${T("Règles du club")}</span><textarea id="ce-rules" maxlength="600" rows="4" placeholder="${T("Respect, pas de pub, sorties en convoi…")}">${esc(c0.rules || "")}</textarea></label>
      <label class="cl-f"><span>${T("Modérateur du club")}</span><select id="ce-vice"><option value="">${T("Aucun")}</option>${membersOf(id).filter((m) => m.uid !== c0.ownerUid).map((m) => `<option value="${esc(m.uid)}" ${c0.viceUid === m.uid ? "selected" : ""}>${esc(m.name || "Pilote")}</option>`).join("")}</select></label>
      <button type="button" class="cta-btn fill-btn" data-save>${T("Enregistrer")}</button><button type="button" class="cl-del" data-del>${T("Supprimer le club")}</button></div>`, "wide cl-pop");
    const pv = o.querySelector(".cl-pv"), draw = () => { const c = get(); pv.innerHTML = `${cover(c)}${face(c, "big")}<div class="cl-pa"><button type="button" class="fx-chip" data-pick="banner">${T(imgOk(c.banner) ? "Changer la bannière" : "Ajouter une bannière")}</button><button type="button" class="fx-chip" data-pick="image">${T(imgOk(c.image) ? "Changer la photo" : "Ajouter une photo")}</button>${imgOk(c.banner) ? `<button type="button" class="fx-chip" data-wipe="banner">${T("Retirer la bannière")}</button>` : ""}${imgOk(c.image) ? `<button type="button" class="fx-chip" data-wipe="image">${T("Retirer la photo")}</button>` : ""}</div>`; };
    const set = async (patch, msg) => { if (busy) return false; busy = true; pv.classList.add("busy"); try { await C.db.collection("clubs").doc(id).update(patch); Object.assign(get(), patch); if (msg) C.toast(T(msg), "ok"); return true; } catch (e) { C.toast(T("Action impossible") + " : " + e.message, "err"); return false; } finally { busy = false; pv.classList.remove("busy"); if (o.isConnected) draw(); } };
    draw();
    o.addEventListener("change", async (e) => {
      const k = e.target.dataset.f, file = e.target.files && e.target.files[0]; if (!k || !file) return; e.target.value = "";
      const st = window.MAFB && window.MAFB.storage; if (!st || !C.user) { C.toast(T("Le stockage de photos n'est pas disponible."), "err"); return; } if (!/^image\//.test(file.type)) { C.toast(T("Choisis un fichier image."), "err"); return; }
      pv.classList.add("busy");
      try { const blob = await (C.resizeImage || window.MA.resizeImage)(file, k === "banner" ? 1600 : 640, 0.86), ref = st.ref("avatars/" + C.user.uid + "/club-" + k + "-" + Date.now() + ".jpg"); await ref.put(blob, { contentType: "image/jpeg" }); await set({ [k]: await ref.getDownloadURL() }, k === "banner" ? "Bannière mise à jour." : "Photo mise à jour."); }
      catch (x) { pv.classList.remove("busy"); C.toast(T("Envoi impossible") + " : " + x.message, "err"); }
    });
    o.addEventListener("click", async (e) => {
      let b; const t = e.target;
      if ((b = t.closest("[data-pick]"))) { o.querySelector(`[data-f="${b.dataset.pick}"]`).click(); return; }
      if ((b = t.closest("[data-wipe]"))) { set({ [b.dataset.wipe]: "" }, b.dataset.wipe === "banner" ? "Bannière retirée." : "Photo retirée."); return; }
      if (t.closest("[data-del]")) { o.close(); delClub(id); return; }
      if (t.closest("[data-save]")) { const v = o.querySelector("#ce-vice").value, m = membersOf(id).find((x) => x.uid === v); if (await set({ desc: o.querySelector("#ce-desc").value.trim().slice(0, 160), rules: o.querySelector("#ce-rules").value.trim().slice(0, 600), viceUid: v, viceName: m ? String(m.name || "Pilote").slice(0, 40) : "" }, "Club mis à jour.")) o.close(); }
    });
    const close = o.close; o.close = () => { close(); if (cur === id && C.Router.is("club")) renderClub(id); };
  }
  async function updateClub(id, patch) {
    try { await C.db.collection("clubs").doc(id).update(patch); const c = clubs.find((x) => x.id === id); if (c) Object.assign(c, patch); renderClub(id); }
    catch (e) { C.toast(T("Action impossible") + " : " + e.message, "err"); }
  }
  async function join(id, silent) {
    if (!C.requireLogin()) return;
    if (window.MAMute && window.MAMute.active() && !isMember(id)) { C.toast(window.MAMute.message(), "err"); return; }
    if (isMember(id) && !silent && !await window.MA.confirm(T("Quitter ce club ?"), { ok: T("Quitter") })) return;
    const ref = C.db.collection("club_members").doc(id + "_" + C.user.uid);
    try {
      if (isMember(id)) { await ref.delete(); members = members.filter((m) => !(m.clubId === id && m.uid === C.user.uid)); }
      else { const d = { clubId: id, uid: C.user.uid, name: C.pilotName().slice(0, 40), avatar: String((C.profile && C.profile.avatar) || "").slice(0, 400), joinedAt: C.FieldValue.serverTimestamp() }; await ref.set(d); members.push(Object.assign({ id: ref.id }, d)); if (!silent) C.toast("Bienvenue dans le club !", "ok"); }
      if (!silent) renderClub(id);
    } catch (e) { C.toast("Action impossible : " + e.message, "err"); }
  }
  async function post(e) {
    e.preventDefault();
    if (window.MAMute && window.MAMute.active()) { C.toast(window.MAMute.message(), "err"); return; }
    const ta = document.getElementById("club-post-text"), text = ta.value.trim().slice(0, 500);
    if (!text || !cur) return;
    try {
      await C.db.collection("club_posts").add({ clubId: cur, uid: C.user.uid, name: C.pilotName().slice(0, 40), avatar: String((C.profile && C.profile.avatar) || "").slice(0, 400), text, createdAt: C.FieldValue.serverTimestamp() });
      renderClub(cur);
    } catch (ex) { C.toast("Publication impossible : " + ex.message, "err"); }
  }
  async function delClub(id) {
    if (!await window.MA.confirm("Supprimer ce club ? (les messages restent en base mais ne sont plus affichés)", { ok: "Supprimer" })) return;
    try { await C.db.collection("clubs").doc(id).delete(); if (window.MALog && C.isAdmin) window.MALog.log("club-delete", { target: id, detail: "club supprimé" }); C.Router.go("/clubs"); } catch (e) { C.toast("Suppression impossible : " + e.message, "err"); }
  }

  window.MAClubs = { face: (c) => face(c), current: () => cur, club: (id) => clubs.find((c) => c.id === id), isMemberOf: (id) => isMember(id), xpMap, membersOf: (id) => membersOf(id), load: loadAll, myClubs: () => clubs.filter((c) => isMember(c.id)) };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("clubs", { enter: () => renderList(), leave: () => { Object.assign(f, F0); } });
    ctx.Router.register("club", { enter: (p) => renderClub(p.id), leave: () => { cur = null; } });
    document.addEventListener("click", async (e) => {
      const t = e.target; if (!t.closest) return; let b;
      if (t.closest("[data-club-new]")) createWin();
      else if (t.closest("[data-club-edit]")) editWin();
      else if ((b = t.closest("[data-club-join]"))) join(b.dataset.clubJoin);
      else if ((b = t.closest("[data-club-chat-create]"))) updateClub(b.dataset.clubChatCreate, { chatEnabled: true, chatName: String((clubs.find((x) => x.id === b.dataset.clubChatCreate) || {}).name || "Club").slice(0, 60) });
      else if ((b = t.closest("[data-club-pin]"))) {
        const on = b.dataset.pinned !== "1"; if (on && document.querySelectorAll("#club-root .cl-p.pin").length >= 3) { C.toast(T("3 annonces épinglées au maximum."), "err"); return; }
        C.db.collection("club_posts").doc(b.dataset.clubPin).update({ pinned: on }).then(() => renderClub(cur)).catch((x) => C.toast(T("Action impossible") + " : " + x.message, "err"));
      } else if ((b = t.closest("[data-club-post-del]")) && await window.MA.confirm(T("Supprimer ce message ?"), { ok: T("Supprimer") })) C.db.collection("club_posts").doc(b.dataset.clubPostDel).delete().then(() => renderClub(cur)).catch((x) => C.toast(T("Suppression impossible") + " : " + x.message, "err"));
    });
    document.addEventListener("ma:auth", () => { if (ctx.Router.is("clubs")) renderList(); else if (cur && ctx.Router.is("club")) renderClub(cur); });
  });
})();
