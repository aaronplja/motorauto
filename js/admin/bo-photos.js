/**
 * MOTORAUTO — Administration › Photos du site : toutes les photos données par un lien, à voir, remplacer ou retirer au même endroit.
 *   voitures (motorauto_catalog/{id}, images), circuits (config/circuitPhotos), logos (config/brand_logos), cartes spéciales (special_cards).
 * « Vérifier les liens » essaie chaque photo affichée par le filtre et garde celles qui ne s'ouvrent plus.
 */
(function () {
  "use strict";
  const B = window.MABO, G = window.MAGameCore, esc = B.esc, C = () => B.ctx(), db = () => C().db, far = (u) => /^https:\/\//i.test(u || "");
  const st = { query: "", kind: "car", state: "all", n: 40 }, bad = new Set(), good = new Set(); let fx = null, count = 0, scan = 0, note = "";
  const KIND = { car: "Voitures", circuit: "Circuits", logo: "Logos", special: "Cartes spéciales" };
  const cars = () => C().cars.concat(C().pending || []), images = (c) => (c.images && c.images.length ? c.images : [c.image]).filter(Boolean);
  /** { kind, id, i, url, name, sub, find } */
  function items() {
    const out = [];
    if (st.kind === "car") cars().forEach((c) => images(c).forEach((u, i) => { if (far(u)) out.push({ kind: "car", id: c.id, i, url: u, name: B.carName(c), sub: (i ? "Photo " + (i + 1) : "Photo principale") + (c.years ? " · " + c.years : ""), find: B.carName(c) + " " + (c.years || "") }); }));
    if (st.kind === "circuit") { const m = B.get("circuits") || {}; G.CIRCUIT_CARDS.forEach((r) => { if (m[r[0]]) out.push({ kind: "circuit", id: r[0], i: 0, url: m[r[0]], name: r[1], sub: "Circuit", find: "circuit " + r[1] }); }); }
    if (st.kind === "logo") { const m = (B.get("logos") || {}).map || {}; Object.keys(m).sort().forEach((k) => { if (far(m[k])) out.push({ kind: "logo", id: k, i: 0, url: m[k], name: k, sub: "Logo de marque", find: k + " logo png fond transparent" }); }); }
    if (st.kind === "special") (B.get("specials") || []).forEach((c) => { if (far(c.image)) out.push({ kind: "special", id: c.id, i: 0, url: c.image, name: c.name || c.id, sub: c.edition || "Carte spéciale", find: c.name || "" }); });
    return out;
  }
  function render(h) {
    h.innerHTML = `<div class="bo-fx"></div><div class="bo-tools"><button type="button" class="cta-btn btn-ghost" data-p-scan>Vérifier les liens</button></div><p class="bo-info" id="bo-pnote" aria-live="polite">${esc(note)}</p><div class="bo-pg" id="bo-plist"></div>`;
    fx = window.MAFilters.mount(h.querySelector(".bo-fx"), { search: { id: "bo-photos-q", ph: "Voiture, circuit, marque…" }, quick: "kind", noun: ["photo", "photos"], count: () => count, get: () => st, set: (k, v, q) => { st[k] = v; st.n = 40; if (k === "kind") stop(""); if (!q) list(); }, apply: () => list(), def: { kind: "car" },
      groups: [{ key: "kind", label: "Photos", silent: true, opts: Object.keys(KIND).map((k) => [k, KIND[k]]) }, { key: "state", label: "État", opts: [["all", "Toutes"], ["bad", "Liens cassés"]] }] });
    list(); Promise.all(["circuits", "logos", "specials"].map((k) => B.load(k).catch(() => null))).then(() => { if (st.kind !== "car") list(); });
  }
  const shown = () => { const q = st.query.trim(); return items().filter((x) => (st.state === "all" || bad.has(x.url)) && (!q || window.MA.matchText(x.name, q))); };
  function list() {
    const box = document.getElementById("bo-plist"); if (!box) return; const l = shown(); count = l.length; fx.paint();
    box.innerHTML = l.slice(0, st.n).map((x) => `<button type="button" class="bo-pc${x.kind === "logo" ? " lg" : ""}${bad.has(x.url) ? " bad" : ""}" data-p="${esc(x.kind + "|" + x.id + "|" + x.i)}"><img src="${esc(x.url)}" alt="" loading="lazy" decoding="async"><b>${esc(x.name)}</b><small>${bad.has(x.url) ? "Lien cassé" : esc(x.sub)}</small></button>`).join("") + (l.length > st.n ? `<button type="button" class="cta-btn btn-ghost bo-more" data-pmore>Afficher la suite (${l.length - st.n})</button>` : "")
      || B.empty(st.state === "bad" ? "Aucun lien cassé" : "Aucune photo", st.state === "bad" ? "Touche « Vérifier les liens » pour les tester." : "Essaie une autre recherche.");
  }
  // ---- essai des liens
  const stop = (t) => { scan++; note = t; const p = document.getElementById("bo-pnote"); if (p) p.textContent = t; const b = document.querySelector("[data-p-scan]"); if (b) b.textContent = "Vérifier les liens"; };
  const opens = (u) => new Promise((ok) => { const i = new Image(), t = setTimeout(() => ok(true), 15000); i.onload = () => { clearTimeout(t); ok(true); }; i.onerror = () => { clearTimeout(t); ok(false); }; i.src = u; });   // trop lent : dans le doute, le lien reste bon
  async function check(btn) {
    if (btn.textContent === "Arrêter") { stop("Vérification arrêtée."); return; }
    const my = ++scan, l = items().filter((x) => !good.has(x.url)), say = (n) => { note = `${B.nf(n)} / ${B.nf(l.length)} vérifiées, ${B.pl(l.filter((x) => bad.has(x.url)).length, "lien cassé", "liens cassés")}.`; const p = document.getElementById("bo-pnote"); if (p) p.textContent = note; };
    btn.textContent = "Arrêter"; for (let i = 0; i < l.length; i += 16) { if (my !== scan) return; await Promise.all(l.slice(i, i + 16).map(async (x) => { if (await opens(x.url)) { good.add(x.url); bad.delete(x.url); } else bad.add(x.url); })); if (my === scan) say(Math.min(l.length, i + 16)); }
    if (my !== scan) return; const n = l.filter((x) => bad.has(x.url)).length; stop(n ? `${B.pl(n, "lien cassé", "liens cassés")}.` : "Toutes les photos s'ouvrent."); if (n) { st.state = "bad"; list(); }
  }
  // ---- une photo
  async function save(x, u) {
    if (x.kind === "car") { const c = cars().find((k) => k.id === x.id), l = images(c).slice(); if (u) l[x.i] = u; else l.splice(x.i, 1); await C().setCarPhotos(x.id, l); }
    else if (x.kind === "circuit") { await B.tool("circuitPhoto", { id: x.id, url: u }); const m = Object.assign({}, B.get("circuits")); if (u) m[x.id] = u; else delete m[x.id]; B.put("circuits", m); window.MA.circBook.put(x.id, u); }
    else if (x.kind === "logo") { const L = B.get("logos"), m = Object.assign({}, L.map); if (u) m[x.id] = u; else delete m[x.id]; await db().collection("config").doc("brand_logos").set({ map: m }); L.map = m; window.MABrandLogos.setRemote(m); }
    else { await db().collection("special_cards").doc(x.id).update({ image: u }); (B.get("specials") || []).find((c) => c.id === x.id).image = u; }
    B.log("photo-edit", { target: x.id, targetName: x.name, detail: u ? "photo remplacée" : "photo retirée" });
  }
  function open(x) {
    const page = x.kind === "car" ? "#/voiture/" + encodeURIComponent(x.id) : x.kind === "circuit" ? "#/catalogue/circuits" : "", first = x.kind === "car" && x.i > 0;
    const w = B.pop(x.name, `<form id="bo-px"><img class="bo-shot" alt="Photo actuelle" src="${esc(x.url)}"><label class="bo-f"><span>Adresse de la photo</span><input type="url" name="u" inputmode="url" autocomplete="off" value="${esc(x.url)}" placeholder="https://…" required></label></form>
      <div class="bo-acts"><button type="button" class="bo-act" data-file>${B.ico("photo")}<span><b>Prendre une photo de l'appareil</b></span></button>${first ? `<button type="button" class="bo-act" data-first>${B.ico("star")}<span><b>Mettre en photo principale</b></span></button>` : ""}<a class="bo-act" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(x.find)}">${B.ico("lens")}<span><b>Chercher une autre photo</b></span></a>${page ? `<a class="bo-act" href="${page}">${B.ico("out")}<span><b>Voir sur le site</b></span></a>` : ""}<button type="button" class="bo-act red" data-rm>${B.ico("trash")}<span><b>Retirer la photo</b>${x.kind === "circuit" ? "<small>Le circuit et sa carte disparaissent du site</small>" : ""}</span></button></div>`, {
      foot: `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-px" class="cta-btn fill-btn">Enregistrer</button>`,
      input: (e) => { if (e.target.name === "u" && far(e.target.value.trim())) w.querySelector(".bo-shot").src = e.target.value.trim(); },
      click: async (e) => {
        const f = e.target.closest("[data-file]"), r = e.target.closest("[data-rm]"), p = e.target.closest("[data-first]");
        if (f) { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.onchange = async () => { const u = i.files[0] && await B.run(f, () => C().uploadPhoto(i.files[0])); if (u && u !== true) { w.querySelector("[name=u]").value = u; w.querySelector(".bo-shot").src = u; } }; i.click(); }
        else if (p) { const l = images(cars().find((k) => k.id === x.id)).slice(); l.unshift(l.splice(x.i, 1)[0]); if (await B.run(p, () => C().setCarPhotos(x.id, l), "Photo principale changée.")) end(); }
        else if (r && await B.ask("Retirer cette photo du site ?", "Retirer") && await B.run(r, () => save(x, ""), "Photo retirée.")) end();
      },
      submit: async (e) => { const u = e.target.elements.u.value.trim(); if (!far(u) || u.length > 600) { C().toast("Le lien doit commencer par https://", "err"); return; } if (await B.run(w.querySelector("[type=submit]"), async () => { if (!await opens(u)) throw new Error("Ce lien ne mène pas à une image."); await save(x, u); }, "Photo remplacée.")) { good.add(u); end(); } } });
    const end = () => { bad.delete(x.url); B.closePop(); list(); };
  }
  document.addEventListener("click", (e) => {
    const t = e.target; if (!t.closest || !t.closest("#bo-view") || B.at() !== "photos") return; const p = t.closest("[data-p]"), s = t.closest("[data-p-scan]");
    if (s) check(s); else if (t.closest("[data-pmore]")) { st.n += 60; list(); } else if (p) { const x = items().find((k) => k.kind + "|" + k.id + "|" + k.i === p.dataset.p); if (x) open(x); }
  });
  document.addEventListener("ma:route", (e) => { if (!(e.detail && e.detail.name === "admin" && /\/photos/.test(location.hash))) { scan++; note = ""; } });
  B.act("Modifier une photo du site", "image lien remplacer retirer casse", "photo", () => { location.hash = "#/admin/photos"; });
  B.view("photos", { group: "Au quotidien", order: 3.5, icon: "photo", title: "Photos du site", desc: "Voitures, circuits, logos, cartes", lead: "Toutes les photos ajoutées par un lien. Touche une photo pour la remplacer ou la retirer.", words: "photo image lien casse remplacer voiture circuit logo carte", render });
})();
