/**
 * MOTORAUTO — chat : couleur d'accent, couleur des bulles (les siennes, celles des autres) et fond, pour chaque conversation séparément ou pour toutes. Gardé sur l'appareil (rien n'est envoyé).
 * Les motifs sont dessinés avec les couleurs du thème : lisibles en clair comme en sombre. « Ma photo » : une image de l'appareil, réduite puis voilée.
 */
(function () {
  "use strict";
  const K = window.MATalkKit, T = K.T, LS = "ma_tk_bg", PH = "ma_tk_bgp", LIST = [["", "Aucun"], ["petrole", "Dégradé"], ["damier", "Damier"], ["route", "Route"], ["vitesse", "Vitesse"], ["compteur", "Compteur"], ["circuit", "Circuit"], ["carbone", "Carbone"]];
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (_) { return d; } }, photo = () => { try { return localStorage.getItem(PH) || ""; } catch (_) { return ""; } };
  const of = (key) => { const m = read(LS, {}); return key in m ? m[key] : m["*"] || ""; };
  const save = (m) => { try { localStorage.setItem(LS, JSON.stringify(m)); return true; } catch (_) { K.C.toast(T("Plus de place sur cet appareil pour garder ce fond."), "err"); return false; } };
  // ---- couleur des bulles : { clé: { m: "#…" (les miennes), y: "#…" (les autres), a: "#…" (accent de la conversation) } } ; le texte passe en noir ou en blanc selon la couleur
  const BC = "ma_tk_bc", COL = ["#c62828", "#b4480b", "#f2b51d", "#1b7a43", "#0f7470", "#1d5fd1", "#6d3bd1", "#c2255c", "#22262b", "#f4efe6"], HEX = /^#[0-9a-f]{6}$/i;
  let shown = "";
  const colOf = (key) => { const m = read(BC, {}), v = key in m ? m[key] : m["*"]; return v && typeof v === "object" ? v : {}; };
  const ink = (h) => { const l = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }), y = .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; return 1.05 / (y + .05) >= (y + .05) / .058 ? "#ffffff" : "#1a1917"; };
  function tint(el, key) { const c = colOf(key); [["m", "bm"], ["y", "by"]].forEach(([k, d]) => { if (HEX.test(c[k] || "")) { el.dataset[d] = "1"; el.style.setProperty("--" + d, c[k]); el.style.setProperty("--" + d + "o", ink(c[k])); } else { delete el.dataset[d]; el.style.removeProperty("--" + d); el.style.removeProperty("--" + d + "o"); } }); }
  // ---- accent : remplace celui du thème dans cette conversation seulement (et dans les fenêtres ouvertes depuis elle) ; éclairci ou foncé jusqu'à être lisible sur le thème
  const lum = (h) => { const l = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function fit(h, dark, min) { const to = dark ? 255 : 0, bg = dark ? "#26292e" : "#ece8de"; let c = h; for (let k = 0; k < 20 && (ratio(c, bg) < min || ratio(c, ink(c)) < 4.5); k++) c = "#" + [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(v + (to - v) * .1).toString(16).padStart(2, "0"); }).join(""); return c; }
  const ACC = ["--accent", "--accent-ink", "--on-accent"];
  function accent(node, key) {
    const h = colOf(key).a || "", dark = document.documentElement.dataset.tone === "dark"; if (!HEX.test(h)) { ACC.forEach((v) => node.style.removeProperty(v)); node.classList.remove("tk-ac"); return; }
    const a = fit(h, dark, 3), v = [a, fit(h, dark, 4.6), ink(a)]; ACC.forEach((n, i) => node.style.setProperty(n, v[i])); node.classList.add("tk-ac");
  }
  function paint(el, key) { shown = key; accent(el, key); tint(el, key); const id = of(key), p = id === "photo" ? photo() : ""; if (id && (id !== "photo" || p)) el.dataset.bg = id; else delete el.dataset.bg; el.style.setProperty("--tkp", /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) ? `url("${p}")` : "none"); }
  function open(key, el) {
    let who = "m"; const box = () => `<div class="tb-g">${LIST.concat(photo() ? [["photo", "Ma photo"]] : []).map((x) => `<button type="button" data-tb="${x[0]}" aria-pressed="${of(key) === x[0]}"><i ${x[0] ? `data-bg="${x[0]}"` : ""}><u></u><u></u></i><span>${T(x[1])}</span></button>`).join("")}</div>`;
    const cols = () => `<div class="tb-w" role="group" aria-label="${T("Bulles à colorer")}">${[["m", "Tes bulles"], ["y", "Bulles reçues"]].map((x) => `<button type="button" class="fx-chip${who === x[0] ? " on" : ""}" data-tw="${x[0]}" aria-pressed="${who === x[0]}">${T(x[1])}</button>`).join("")}</div><div class="tb-p" aria-hidden="true"><span>${T("On roule dimanche ?")}</span><span>${T("Je suis partant !")}</span></div>${pal(who)}`;
    const pal = (w) => { const c = colOf(key)[w] || "", own = c && !COL.includes(c); return `<div class="tb-c" data-pal="${w}"><button type="button" class="th" data-tc="" aria-pressed="${!c}" aria-label="${T("Couleur du thème")}" title="${T("Couleur du thème")}"></button>${COL.map((h) => `<button type="button" data-tc="${h}" style="--k:${h}" aria-pressed="${c === h}" aria-label="${T("Couleur")} ${h}"></button>`).join("")}<label class="ot" aria-pressed="${!!own}" title="${T("Autre couleur")}"><input type="color" value="${HEX.test(c) ? c : "#1d5fd1"}" aria-label="${T("Autre couleur")}"></label></div>`; };
    const L = window.MAPosts.sheet(T("Personnaliser la conversation"), `<div class="tb"><h3>${T("Couleur d'accent")}</h3><p class="tb-s">${T("Boutons, liens et icônes, dans cette conversation seulement.")}</p><div class="tb-a">${pal("a")}</div><h3>${T("Couleur des bulles")}</h3><div class="tb-k">${cols()}</div><h3>${T("Fond")}</h3><div class="tb-b">${box()}</div><button type="button" class="cta-btn btn-ghost" data-tb-file>${T("Choisir une photo")}</button><input type="file" accept="image/*" hidden><label class="tb-all"><input type="checkbox"><span>${T("Pour toutes les conversations")}</span></label></div>`, "tb-sheet"), inp = L.querySelector("input[type=file]"), all = L.querySelector(".tb-all input");
    /** les aperçus prennent les couleurs choisies */
    L.style.setProperty("--tha", getComputedStyle(document.documentElement).getPropertyValue("--accent"));
    const pv = () => { accent(L, key); L.style.setProperty("--tkp", el.style.getPropertyValue("--tkp")); const c = colOf(key), you = "color-mix(in srgb, var(--accent) 13%, var(--bg-surface))"; [["--pm", c.m || "var(--accent)"], ["--pmo", c.m ? ink(c.m) : "var(--on-accent, #fff)"], ["--py", c.y || you], ["--pyo", c.y ? ink(c.y) : "var(--color-ink)"]].forEach((x) => L.style.setProperty(x[0], x[1])); }; pv();
    const put = (k, all_, v) => { const m = all_ ? { "*": v } : Object.assign(read(k, {}), { [key]: v }); try { localStorage.setItem(k, JSON.stringify(m)); return true; } catch (_) { return false; } };
    const color = (w, h, live) => { const c = Object.assign({}, colOf(key)); if (h) c[w] = h; else delete c[w]; if (!put(BC, all.checked, c)) return; accent(el, key); tint(el, key); if (!live) { if (w === "a") L.querySelector(".tb-a").innerHTML = pal("a"); else L.querySelector(".tb-k").innerHTML = cols(); } pv(); }, palOf = (n) => n.closest("[data-pal]").dataset.pal;
    const set = (id) => { const m = all.checked ? { "*": id } : Object.assign(read(LS, {}), { [key]: id }); if (!save(m)) return; paint(el, key); L.querySelector(".tb-b").innerHTML = box(); pv(); };
    all.addEventListener("change", () => { if (all.checked) { put(BC, true, colOf(key)); set(of(key)); } });
    L.addEventListener("input", (e) => { if (e.target.type === "color") color(palOf(e.target), e.target.value, true); });
    L.addEventListener("change", (e) => { if (e.target.type === "color") color(palOf(e.target), e.target.value); });
    L.addEventListener("click", (e) => { const b = e.target.closest("[data-tb]"), c = e.target.closest("[data-tc]"), w = e.target.closest("[data-tw]"); if (b) set(b.dataset.tb); else if (c) color(palOf(c), c.dataset.tc); else if (w) { who = w.dataset.tw; L.querySelector(".tb-k").innerHTML = cols(); } else if (e.target.closest("[data-tb-file]")) inp.click(); });
    inp.addEventListener("change", async () => {
      const f = inp.files && inp.files[0]; inp.value = ""; if (!f) return;
      try { const b = await K.C.MA.resizeImage(f, 1000, .68), u = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = ko; r.readAsDataURL(b); }); localStorage.setItem(PH, u); el.style.setProperty("--tkp", `url("${u}")`); set("photo"); }
      catch (_) { K.C.toast(T("Cette photo ne peut pas être utilisée comme fond."), "err"); }
    });
  }
  /** menus et fenêtres de la conversation affichée */
  K.bg = { paint, open, skin: (n) => accent(n, shown) };
})();
