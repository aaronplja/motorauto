/**
 * MOTORAUTO — chat : fond de conversation, au choix pour chaque conversation ou pour toutes. Gardé sur l'appareil (rien n'est envoyé).
 * Les motifs sont dessinés avec les couleurs du thème : lisibles en clair comme en sombre. « Ma photo » : une image de l'appareil, réduite puis voilée.
 */
(function () {
  "use strict";
  const K = window.MATalkKit, T = K.T, LS = "ma_tk_bg", PH = "ma_tk_bgp", LIST = [["", "Aucun"], ["petrole", "Dégradé"], ["damier", "Damier"], ["route", "Route"], ["vitesse", "Vitesse"], ["compteur", "Compteur"], ["circuit", "Circuit"], ["carbone", "Carbone"]];
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (_) { return d; } }, photo = () => { try { return localStorage.getItem(PH) || ""; } catch (_) { return ""; } };
  const of = (key) => { const m = read(LS, {}); return key in m ? m[key] : m["*"] || ""; };
  const save = (m) => { try { localStorage.setItem(LS, JSON.stringify(m)); return true; } catch (_) { K.C.toast(T("Plus de place sur cet appareil pour garder ce fond."), "err"); return false; } };
  function paint(el, key) { const id = of(key), p = id === "photo" ? photo() : ""; if (id && (id !== "photo" || p)) el.dataset.bg = id; else delete el.dataset.bg; el.style.setProperty("--tkp", /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) ? `url("${p}")` : "none"); }
  function open(key, el) {
    const box = () => `<div class="tb-g">${LIST.concat(photo() ? [["photo", "Ma photo"]] : []).map((x) => `<button type="button" data-tb="${x[0]}" aria-pressed="${of(key) === x[0]}"><i ${x[0] ? `data-bg="${x[0]}"` : ""}><u></u><u></u></i><span>${T(x[1])}</span></button>`).join("")}</div>`;
    const L = window.MAPosts.sheet(T("Fond de la conversation"), `<div class="tb"><div class="tb-b">${box()}</div><button type="button" class="cta-btn btn-ghost" data-tb-file>${T("Choisir une photo")}</button><input type="file" accept="image/*" hidden><label class="tb-all"><input type="checkbox"><span>${T("Pour toutes les conversations")}</span></label></div>`, "tb-sheet"), inp = L.querySelector("input[type=file]"), all = L.querySelector(".tb-all input");
    const pv = () => L.style.setProperty("--tkp", el.style.getPropertyValue("--tkp")); pv();
    const set = (id) => { const m = all.checked ? { "*": id } : Object.assign(read(LS, {}), { [key]: id }); if (!save(m)) return; paint(el, key); L.querySelector(".tb-b").innerHTML = box(); pv(); };
    all.addEventListener("change", () => { if (all.checked) set(of(key)); });
    L.addEventListener("click", (e) => { const b = e.target.closest("[data-tb]"); if (b) set(b.dataset.tb); else if (e.target.closest("[data-tb-file]")) inp.click(); });
    inp.addEventListener("change", async () => {
      const f = inp.files && inp.files[0]; inp.value = ""; if (!f) return;
      try { const b = await K.C.MA.resizeImage(f, 1000, .68), u = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = ko; r.readAsDataURL(b); }); localStorage.setItem(PH, u); el.style.setProperty("--tkp", `url("${u}")`); set("photo"); }
      catch (_) { K.C.toast(T("Cette photo ne peut pas être utilisée comme fond."), "err"); }
    });
  }
  K.bg = { paint, open };
})();
