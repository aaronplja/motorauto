/**
 * MOTORAUTO — Administration › Voitures : toutes les fiches, les photos manquantes, les logos de marques et les recherches sans résultat.
 *   motorauto_catalog/{id} : fiches ajoutées ou modifiées en ligne (elles passent devant celles des fichiers du site)
 *   config/brand_logos { map: { marque: url } }       search_misses/{mot} { q, n, last }
 * « Photos » et « Logos » se remplissent à la chaîne : coller le lien, Entrée, et le curseur passe à la ligne suivante.
 */
(function () {
  "use strict";
  const B = window.MABO, esc = B.esc, C = () => B.ctx(), db = () => C().db;
  const st = { tab: "all", query: "", kind: "all", brand: "all", category: "all", sort: "name", n: 40 }, done = new Set(); let fx = null, count = 0, more = 40, q2 = "", all2 = false;
  B.source("misses", () => B.docs(db().collection("search_misses").orderBy("n", "desc").limit(60)));
  const all = () => C().cars.concat(C().pending || []), online = () => window.MAApp.onlineIds(), byId = (id) => C().carsById.get(id) || (C().pending || []).find((c) => c.id === id);
  const pend = (id) => (C().pending || []).some((c) => c.id === id);
  // une fiche « sans photo » : pas d'image, l'image générique, ou un fichier du site qui n'existe pas encore
  const generic = (u) => !u || u === window.MA.FALLBACK_CAR || /images\.unsplash\.com\/photo-1503376780353/.test(u), local = (u) => /^(img|assets)\//.test(u), probe = new Map();
  const imgs = (c) => (c.images && c.images.length ? c.images : [c.image]).filter(Boolean), needs = (c) => !c.special && !imgs(c).some((u) => !generic(u) && (!local(u) || probe.get(u) !== false));
  const ok = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); i.src = u; });
  B.source("photos", async () => {
    const known = window.MA_IMG instanceof Set ? window.MA_IMG : null;   // liste des photos du site, préparée par le build
    const todo = []; all().forEach((c) => { const l = imgs(c); if (l.some((u) => !generic(u) && !local(u))) return; l.filter(local).forEach((u) => { if (probe.has(u)) return; if (known && u.startsWith("img/")) probe.set(u, known.has(u.slice(4))); else todo.push(u); }); });
    for (let i = 0; i < todo.length; i += 24) await Promise.all(todo.slice(i, i + 24).map(async (u) => probe.set(u, await ok(u))));
    return all().filter(needs).map((c) => c.id);
  });

  const TABS = [["all", "Fiches"], ["photo", "Photos"], ["circ", "Circuits"], ["logo", "Logos"], ["miss", "Recherches"]];
  function render(host) {
    host.innerHTML = `<div class="bo-tools"><button type="button" class="cta-btn fill-btn" data-c-new>${B.ico("plus")}<span>Ajouter une voiture</span></button><button type="button" class="cta-btn btn-ghost" data-action="admin-open-import">${B.ico("dl")}<span>Importer</span></button></div>
      <div class="x-seg" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" class="${st.tab === k ? "on" : ""}" aria-selected="${st.tab === k}" data-ctab="${k}">${l}</button>`).join("")}</div><div class="bo-sub"></div>`;
    ({ all: cars, photo: photos, circ: circuits, logo: logos, miss: misses })[st.tab](host.querySelector(".bo-sub"));
  }

  // ---- toutes les fiches
  function cars(h) {
    h.innerHTML = `<div class="bo-fx"></div><div class="bo-list" id="bo-clist"></div>`;
    fx = window.MAFilters.mount(h.querySelector(".bo-fx"), { search: { id: "bo-cars-q", ph: "Marque, modèle, moteur…" }, quick: "kind", noun: ["fiche", "fiches"], count: () => count, get: () => st, set: (k, v, q) => { st[k] = v; st.n = 40; if (!q) list(); }, apply: () => list(), sort: { opts: [["name", "Nom (A-Z)"], ["power", "Puissance"], ["views", "Les plus vues"]] },
      groups: [{ key: "kind", label: "Afficher", opts: [["all", "Toutes"], ["online", "Ajoutées ou modifiées ici"], ["nophoto", "Sans photo"], ["draft", "En préparation"]] }, { key: "category", label: "Catégorie", opts: [["all", "Toutes"], ["Berline", "Berline"], ["Coupé", "Coupé et sport"], ["Break", "Break"], ["Supercar", "Supercar"], ["Le Mans", "Le Mans"]] }, { key: "brand", label: "Marque", type: "logos", opts: () => [["all", "Toutes"]].concat(Array.from(new Set(all().map((c) => c.group || c.brand).filter(Boolean))).sort((a, b) => a.localeCompare(b, "fr")).map((g) => [g, g])) }] });
    list(); B.load("photos").then(() => { if (st.kind === "nophoto") list(); }).catch(() => {}); B.load("views").then(() => { if (st.sort === "views") list(); }).catch(() => {});
  }
  function list() {
    const box = document.getElementById("bo-clist"); if (!box) return; const on = online(), no = new Set(B.get("photos") || []), v = B.get("views") || new Map();
    let l = all().filter((c) => (st.kind === "all" || (st.kind === "online" ? on.has(c.id) : st.kind === "draft" ? pend(c.id) : no.has(c.id))) && (st.category === "all" || c.category === st.category) && (st.brand === "all" || (c.group || c.brand) === st.brand));
    if (st.query.trim()) l = window.MA.searchCars(l, st.query); else l.sort(st.sort === "power" ? (a, b) => ((b.stats || {}).power || 0) - ((a.stats || {}).power || 0) : st.sort === "views" ? (a, b) => (v.get(b.id) || 0) - (v.get(a.id) || 0) : (a, b) => B.carName(a).localeCompare(B.carName(b), "fr"));
    count = l.length; fx.paint();
    box.innerHTML = l.slice(0, st.n).map((c) => `<button type="button" class="bo-row" data-car="${esc(c.id)}">${B.thumb(c.image)}<span><b>${esc(B.carName(c))} ${pend(c.id) ? `<em class="bo-tag m">En préparation</em>` : on.has(c.id) ? `<em class="bo-tag a">En ligne</em>` : ""}</b><small>${esc([c.years, c.stats && c.stats.power ? c.stats.power + " ch" : "", v.get(c.id) ? B.pl(v.get(c.id), "vue") : ""].filter(Boolean).join(" · "))}</small></span>${B.ico("next")}</button>`).join("") + (l.length > st.n ? `<button type="button" class="cta-btn btn-ghost bo-more" data-cmore>Afficher plus de fiches</button>` : "") || B.empty("Aucune fiche", "Essaie une autre recherche ou un autre filtre.");
  }
  /** fiche d'une voiture : les gestes utiles, sans ouvrir l'éditeur */
  function car(id) {
    const c = byId(id); if (!c) { C().toast("Cette voiture n'est plus au catalogue.", "err"); return; } const on = online().has(id), n = (B.get("views") || new Map()).get(id), act = (a, i, t, s, cls) => `<button type="button" class="bo-act ${cls || ""}" data-a="${a}">${B.ico(i)}<span><b>${t}</b>${s ? `<small>${s}</small>` : ""}</span></button>`;
    B.pop(B.carName(c), `<div class="bo-hero">${B.thumb(c.image)}</div><p class="bo-meta">${esc([c.years, c.category, c.stats && c.stats.power ? c.stats.power + " ch" : "", n ? B.pl(n, "vue") : ""].filter(Boolean).join(" · "))}</p>
      <div class="bo-acts">${act("edit", "pen", "Modifier la fiche")}${act("link", "photo", "Ajouter une photo par lien", "Coller une adresse https")}${act("file", "photo", "Ajouter une photo de l'appareil")}${act("day", "star", "Mettre à l'affiche", "Voiture du jour ou de la semaine")}<a class="bo-act" href="#/voiture/${encodeURIComponent(id)}">${B.ico("out")}<span><b>Voir sur le site</b></span></a>${on ? act("del", "trash", "Supprimer", "Retire la version en ligne", "red") : ""}</div>`, { click: async (e) => {
      const b = e.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a;
      if (a === "edit") { B.closePop(); edit(id); } else if (a === "file") { B.closePop(); window.MAApp.photoFile(id); } else if (a === "link") photo(c); else if (a === "day") { B.closePop(); B.preFeature = id; location.hash = "#/admin/affiche"; C().toast("Choisis le jour ou la semaine.", "ok"); }
      else if (a === "del") { B.closePop(); await window.MAApp.deleteCar(id); if (B.at() === "catalogue") B.again(); }
    } });
  }
  function photo(c) {
    const w = B.pop("Photo de " + B.carName(c), `<form id="bo-ph"><label class="bo-f"><span>Adresse de la photo</span><input type="url" name="u" inputmode="url" autocomplete="off" placeholder="https://…" required></label><img class="bo-shot" alt="Aperçu" hidden></form><a class="bo-link" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(B.carName(c) + " " + (c.years || ""))}">Chercher une photo ${B.ico("out")}</a>`, { focus: "[name=u]", foot: `<button type="button" class="cta-btn btn-ghost" data-bo-x>Annuler</button><button type="submit" form="bo-ph" class="cta-btn fill-btn">Ajouter</button>`,
      input: (e) => { const u = e.target.value.trim(), i = w.querySelector(".bo-shot"); i.hidden = !/^https:\/\//i.test(u); if (!i.hidden) { i.onerror = () => { i.hidden = true; }; i.src = u; } },
      submit: async (e) => { if (await B.run(w.querySelector("[type=submit]"), async () => { if (!await C().quickAddPhoto(c.id, e.target.elements.u.value.trim())) throw new Error("La photo n'a pas été enregistrée."); })) { B.drop("photos"); B.closePop(); if (B.at() === "catalogue") B.again(); } } });
  }
  const edit = (id) => { const c = byId(id); if (c) window.MAApp.openEditor(c); else C().toast("Cette voiture n'est plus au catalogue.", "err"); };
  const newCar = (d) => { const has = d && (d.brand || d.model); window.MAApp.openEditor(null, has ? { id: C().normalize(`${d.brand} ${d.model}`).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60), brand: d.brand, model: d.model, years: d.years || "", category: "Berline", phases: [], records: [], related: [], images: [] } : null); };

  // ---- saisie à la chaîne : photos et logos
  const line = (key, img, name, sub, find, ph, extra) => `<div class="bo-lrow${done.has(key) ? " ok" : ""}" data-key="${esc(key)}"><span class="bo-lim">${img}</span><div><b>${esc(name)}</b><small>${esc(sub)}</small></div><a class="bo-link" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(find)}">Chercher</a><label><input type="url" inputmode="url" autocomplete="off" placeholder="${ph}" aria-label="Lien de l'image pour ${esc(name)}" ${done.has(key) ? "disabled" : ""}></label><button type="button" class="cta-btn fill-btn" data-ladd ${done.has(key) ? "disabled" : ""}>${done.has(key) ? "Fait" : "Ajouter"}</button>${extra || ""}<p class="bo-err" hidden></p></div>`;
  const head = (ph, sw, label) => `<label class="fx-search">${window.MAFilters.ico("lens")}<input type="search" id="bo-lq" placeholder="${ph}" aria-label="${ph}" value="${esc(q2)}" autocomplete="off"></label>${sw ? `<label class="bo-ck"><input type="checkbox" id="bo-lall" ${all2 ? "checked" : ""}><span>${label}</span></label>` : ""}<p class="bo-info" id="bo-lcount" aria-live="polite"></p><div class="bo-lines"></div>`;
  const moreBtn = (n) => (n > more ? `<button type="button" class="cta-btn btn-ghost bo-more" data-lmore>Afficher la suite (${n - more})</button>` : "");
  function photos(h) {
    B.use(h, ["photos"], () => { if (!h.querySelector(".bo-lines")) h.innerHTML = head("Rechercher une voiture…"); drawPhotos(h); });
  }
  function drawPhotos(h) {
    const ids = new Set((B.get("photos") || []).concat(Array.from(done))), l = all().filter((c) => ids.has(c.id) && (!q2.trim() || window.MA.matchText(B.carName(c), q2))).sort((a, b) => B.carName(a).localeCompare(B.carName(b), "fr")), left = (B.get("photos") || []).filter((id) => !done.has(id)).length;
    h.querySelector("#bo-lcount").textContent = left ? `${B.pl(left, "voiture")} sans photo.` : "Toutes les voitures ont une photo.";
    h.querySelector(".bo-lines").innerHTML = l.slice(0, more).map((c) => line(c.id, B.thumb(c.image), B.carName(c), [c.years, c.category].filter(Boolean).join(" · "), B.carName(c) + " " + (c.years || ""), "Coller le lien, puis Entrée")).join("") + moreBtn(l.length);
  }
  /** circuits : comme les voitures, un circuit (et sa carte) reste invisible tant qu'il n'a pas de photo */
  const ROWS = window.MAGameCore.CIRCUIT_CARDS, land = (k) => { try { return new Intl.DisplayNames("fr", { type: "region" }).of(k.toUpperCase()); } catch (_) { return ""; } };
  function circuits(h) { B.use(h, ["circuits"], () => { if (!h.querySelector(".bo-lines")) h.innerHTML = `<p class="bo-lead">Un circuit et sa carte apparaissent sur le site dès qu'ils ont une photo. Les packs suivent en 5 minutes au plus.</p>` + head("Rechercher un circuit…", true, "Afficher aussi les circuits qui ont une photo"); drawCircuits(h); }); }
  function drawCircuits(h) {
    const m = B.get("circuits"), none = ROWS.filter((r) => !m[r[0]]).length, l = ROWS.filter((r) => (all2 || q2.trim() || !m[r[0]] || done.has(r[0])) && (!q2.trim() || window.MA.matchText(r[1], q2))).sort((a, b) => a[1].localeCompare(b[1], "fr"));
    h.querySelector("#bo-lcount").textContent = none ? `${B.pl(none, "circuit")} sans photo.` : "Tous les circuits ont une photo.";
    h.querySelector(".bo-lines").innerHTML = l.slice(0, more).map((r) => line(r[0], m[r[0]] ? B.thumb(m[r[0]]) : `<i class="bo-lg">${B.ico("photo")}</i>`, r[1], [land(r[2]), m[r[0]] ? "en ligne" : "invisible"].filter(Boolean).join(" · "), "circuit " + r[1], m[r[0]] ? "Remplacer : coller un autre lien" : "Coller le lien, puis Entrée", m[r[0]] ? `<button type="button" class="cta-btn btn-ghost" data-ldel>Retirer</button>` : "")).join("") + moreBtn(l.length);
  }
  async function saveCircuit(id, u) { await B.tool("circuitPhoto", { id, url: u }); const m = Object.assign({}, B.get("circuits")); if (u) m[id] = u; else delete m[id]; B.put("circuits", m); window.MA.circBook.put(id, u); B.log("circuit-photo", { target: id, targetName: (ROWS.find((r) => r[0] === id) || [])[1] || id }); }
  const paintSub = (h) => ({ photo: drawPhotos, circ: drawCircuits, logo: drawLogos })[st.tab](h);
  const key = (b) => window.MABrandLogos.key(b);
  B.source("logos", async () => { const m = await window.MABrandLogos.load(true); let files = []; try { files = await fetch(new URL("assets/brands/index.json", document.baseURI).href).then((r) => (r.ok ? r.json() : [])); } catch (_) { files = []; } return { map: Object.assign({}, m), files: new Set(files) }; });
  function brands() { const m = new Map(); all().forEach((c) => { if (c.special || !c.brand) return; const k = key(c.brand); if (!k) return; const o = m.get(k) || { k, name: String(c.brand).split(/\s*[/&]\s*/)[0].trim(), n: 0 }; o.n++; m.set(k, o); }); return Array.from(m.values()).sort((a, b) => a.name.localeCompare(b.name, "fr")); }
  function logos(h) { B.use(h, ["logos"], () => { if (!h.querySelector(".bo-lines")) h.innerHTML = head("Rechercher une marque…", true, "Afficher aussi les marques qui ont un logo"); drawLogos(h); }); }
  function drawLogos(h) {
    const { map, files } = B.get("logos"), url = (b) => map[b.k] || (files.has(b.k) ? new URL("assets/brands/" + b.k + ".svg", document.baseURI).href : ""), l = brands(), none = l.filter((b) => !url(b)).length, s = l.filter((b) => (all2 || q2.trim() || !url(b) || done.has("logo:" + b.k)) && (!q2.trim() || window.MA.matchText(b.name, q2)));
    h.querySelector("#bo-lcount").textContent = none ? `${B.pl(none, "marque")} sans logo.` : "Toutes les marques ont un logo.";
    h.querySelector(".bo-lines").innerHTML = s.slice(0, more).map((b) => line("logo:" + b.k, url(b) ? `<i class="bo-lg" style="background-image:url('${esc(url(b))}')"></i>` : `<i class="bo-lg">${esc(b.name.slice(0, 2).toUpperCase())}</i>`, b.name, B.pl(b.n, "voiture") + (map[b.k] ? " · logo par lien" : files.has(b.k) ? " · logo du site" : ""), b.name + " logo png fond transparent", url(b) ? "Remplacer : coller un autre lien" : "Coller le lien, puis Entrée", map[b.k] ? `<button type="button" class="cta-btn btn-ghost" data-ldel>Retirer</button>` : "")).join("") + moreBtn(s.length);
  }
  async function saveLogo(k, u) { const L = B.get("logos"), next = Object.assign({}, L.map); if (u) next[k] = u; else delete next[k]; await db().collection("config").doc("brand_logos").set({ map: next }); L.map = next; window.MABrandLogos.setRemote(next); B.log("brand-logo", { target: k, detail: u ? "logo ajouté" : "logo retiré" }); }
  async function addLine(row) {
    const k = row.dataset.key, i = row.querySelector("input"), er = row.querySelector(".bo-err"), u = i.value.trim(), bad = (t) => { er.textContent = t; er.hidden = false; i.focus(); }; er.hidden = true;
    if (!/^https:\/\//i.test(u) || u.length > 500) { bad("Le lien doit commencer par https://"); return; }
    const logo = k.startsWith("logo:"), ci = k.startsWith("ci-"), r = await B.run(row.querySelector("[data-ladd]"), async () => { if (!await ok(u)) return { bad: 1 }; if (logo) await saveLogo(k.slice(5), u); else if (ci) await saveCircuit(k, u); else if (!await C().quickAddPhoto(k, u, { noReload: true })) return { bad: 2 }; return {}; });
    if (!r) return; if (r.bad) { bad(r.bad === 1 ? "Ce lien ne mène pas à une image." : "La photo n'a pas été enregistrée."); return; }
    done.add(k); row.classList.add("ok"); i.disabled = true; const b = row.querySelector("[data-ladd]"); b.disabled = true; b.textContent = "Fait"; row.querySelector(".bo-lim").innerHTML = logo ? `<i class="bo-lg" style="background-image:url('${esc(u)}')"></i>` : B.thumb(u); if (!logo && !ci) { photosAdded = true; added.add(String(k).replace(/^car:/, "")); }
    const c = document.getElementById("bo-lcount"); if (c) c.textContent = c.textContent.replace(/^\d+/, (n) => Math.max(0, n - 1));
    let n = row.nextElementSibling; while (n && n.querySelector && !n.querySelector("input:not(:disabled)")) n = n.nextElementSibling; const f = n && n.querySelector && n.querySelector("input:not(:disabled)"); if (f) { f.focus(); n.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }
  let photosAdded = false; const added = new Set(); const flush = () => { if (!photosAdded) return; photosAdded = false; done.clear(); B.drop("photos"); const ids = Array.from(added); added.clear(); C().reloadCatalog(ids).catch(() => {}); };

  // ---- recherches sans résultat
  function misses(h) {
    B.use(h, ["misses"], () => { const l = B.get("misses"); h.innerHTML = l.length ? `<p class="bo-lead">Ce que les visiteurs ont cherché sans rien trouver. Un mot fréquent est souvent une voiture à ajouter.</p><div class="bo-list">${l.map((m) => `<div class="bo-row static" data-miss="${esc(m.id)}"><em class="bo-n flat">${B.nf(m.n)}</em><span><b>${esc(m.q)}</b><small>${m.last ? B.when(m.last) : ""}</small></span><button type="button" class="cta-btn btn-ghost" data-madd>Créer</button><button type="button" class="bo-ib" data-mdel aria-label="Effacer « ${esc(m.q)} »">${B.ico("x")}</button></div>`).join("")}</div><button type="button" class="cta-btn btn-ghost bo-more" data-mall>Tout effacer</button>` : B.empty("Aucune recherche ratée", "Les visiteurs trouvent ce qu'ils cherchent."); });
  }
  document.addEventListener("click", async (e) => {
    const t = e.target; if (!t.closest || !t.closest("#bo-view") || B.at() !== "catalogue") return; const h = document.querySelector("#bo-view .bo-sub");
    if (t.closest("[data-c-new]")) { newCar(); return; }
    const k = t.closest("[data-ctab]"); if (k) { flush(); st.tab = k.dataset.ctab; q2 = ""; all2 = false; more = 40; B.again(); return; }
    if (t.closest("[data-cmore]")) { st.n += 40; list(); return; } if (t.closest("[data-lmore]")) { more += 40; paintSub(h); return; }
    const c = t.closest("[data-car]"); if (c) { car(c.dataset.car); return; }
    const a = t.closest("[data-ladd]"); if (a) { addLine(a.closest(".bo-lrow")); return; }
    const d = t.closest("[data-ldel]"); if (d) { const r = d.closest(".bo-lrow"), cid = r.dataset.key; if (cid.startsWith("ci-")) { if (await B.ask("Retirer la photo de ce circuit ?\nLe circuit et sa carte disparaissent du site.", "Retirer") && await B.run(d, () => saveCircuit(cid, ""), "Photo retirée.")) { done.delete(cid); drawCircuits(h); } return; } if (await B.ask("Retirer ce logo ?", "Retirer") && await B.run(d, () => saveLogo(r.dataset.key.slice(5), ""), "Logo retiré.")) { done.delete(r.dataset.key); drawLogos(h); } return; }
    const m = t.closest("[data-miss]"); if (m) { const x = (B.get("misses") || []).find((y) => y.id === m.dataset.miss); if (t.closest("[data-madd]")) { const w = x.q.split(" "); newCar({ brand: w[0].charAt(0).toUpperCase() + w[0].slice(1), model: w.slice(1).join(" ") }); } if (t.closest("[data-mdel]")) { if (await B.run(null, () => db().collection("search_misses").doc(x.id).delete())) { B.put("misses", B.get("misses").filter((y) => y !== x)); misses(h); } } return; }
    const ma = t.closest("[data-mall]"); if (ma && await B.ask("Effacer toutes les recherches de la liste ?", "Tout effacer")) { const l = B.get("misses"); if (await B.run(ma, () => Promise.all(l.map((x) => db().collection("search_misses").doc(x.id).delete())), "Liste effacée.")) { B.put("misses", []); misses(h); } }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches && e.target.matches(".bo-lrow input")) { e.preventDefault(); addLine(e.target.closest(".bo-lrow")); } });
  document.addEventListener("input", (e) => { if (e.target.id !== "bo-lq") return; q2 = e.target.value; more = 40; paintSub(document.querySelector("#bo-view .bo-sub")); });
  document.addEventListener("change", (e) => { if (e.target.id === "bo-lall") { all2 = e.target.checked; paintSub(document.querySelector("#bo-view .bo-sub")); } });
  document.addEventListener("ma:route", (e) => { if (!(e.detail && e.detail.name === "admin" && /\/catalogue/.test(location.hash))) flush(); });
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#import-paste-go")) { const t = document.getElementById("import-paste").value; if (t.trim()) window.MAApp.previewImport(t); else C().toast("Colle d'abord le tableau.", "err"); } });
  const openTab = (t) => { st.tab = t; q2 = ""; if (B.at() === "catalogue") B.again(); else location.hash = "#/admin/catalogue"; };
  Object.assign(B, { car, edit, newCar, photos: () => openTab("photo"), circuitPhotos: () => openTab("circ") });
  B.act("Ajouter une voiture", "nouvelle fiche creer vehicule", "plus", () => newCar()); B.act("Ajouter les photos manquantes", "image sans photo", "photo", () => openTab("photo")); B.act("Photos des circuits", "circuit carte image sans photo", "photo", () => openTab("circ")); B.act("Logos de marques", "logo marque", "photo", () => openTab("logo"));
  B.view("catalogue", { group: "Au quotidien", order: 3, icon: "car", title: "Voitures et circuits", desc: "Fiches, photos, circuits, logos, import", lead: "Toutes les fiches du catalogue. Touche une voiture pour la modifier, lui ajouter une photo ou la mettre à l'affiche.", words: "circuit catalogue vehicule fiche image photo logo import csv recherche", sub: () => B.pl((C().cars.length + C().pending.length), "fiche"), render });
})();
