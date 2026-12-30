/**
 * MOTORAUTO — garage du profil : une seule rangée qui se fait glisser, avec toutes les voitures du pilote et toutes leurs informations.
 * La voiture actuelle (réglages du profil : nom, photo, modifications) est la première ; si elle est aussi publiée, les deux fiches n'en font qu'une.
 * Même fichier : les flèches des rangées à glisser sur ordinateur (vitrine et garage).
 */
(function () {
  "use strict";
  const MA = window.MA;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const lines = (s) => String(s || "").split("\n").map((x) => x.trim()).filter(Boolean);
  const num = (v) => String(v).replace(".", ",");

  /** les voitures publiées et la voiture actuelle du profil, sans doublon : la voiture actuelle d'abord */
  function merge(data, list, safe) {
    const name = data.currentCar && data.currentCar !== "Projet Principal" && data.currentCar !== "Non renseignée" ? data.currentCar : "";
    const photo = safe(data.carPhoto), mods = lines(data.mods), cars = list.map((c) => Object.assign({}, c, { photos: (c.photos || []).filter((u) => safe(u)), mods: lines(c.mods) }));
    if (!name && !mods.length && !(photo && !cars.length)) return cars;
    const k = norm(name), i = k ? cars.findIndex((c) => { const n = norm(c.name); return n && (n === k || (" " + n + " ").includes(" " + k + " ") || (" " + k + " ").includes(" " + n + " ")); }) : -1;
    if (i < 0) return [{ id: "", name: name || T("Projet en cours"), photos: photo ? [photo] : [], mods, now: true }].concat(cars);
    const c = cars.splice(i, 1)[0], seen = new Set(c.mods.map(norm));
    return [Object.assign(c, { now: true, photos: c.photos.length ? c.photos : photo ? [photo] : [], mods: c.mods.concat(mods.filter((m) => !seen.has(norm(m)))) })].concat(cars);
  }

  function card(c, o) {
    const drive = c.drive && window.MATrack && window.MATrack.DRIVES[c.drive] ? T(window.MATrack.DRIVES[c.drive][0]) : "", base = c.catalogId && o.base(c.catalogId);
    const nums = [[c.power, "ch"], [c.zero && num(c.zero) + " s", "0 à 100"], [c.speed, "km/h"]].filter((x) => x[0]), info = [c.year, c.engine, drive].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("");
    const href = c.id ? `#/voiture-pilote/${encodeURIComponent(c.id)}` : "", pic = `<img src="${esc(c.photos[0] || o.none)}" alt="${esc(c.name || T("Voiture"))}" data-fallback="car" loading="lazy" decoding="async" draggable="false">${c.photos.length > 1 ? `<em>${c.photos.length} ${T("photos")}</em>` : ""}`;
    return `<article class="pgc${c.now ? " now" : ""}" role="listitem">
      ${href ? `<a class="pgc-ph" href="${href}" tabindex="-1" aria-hidden="true">${pic}</a>` : `<div class="pgc-ph">${pic}</div>`}
      <div class="pgc-b">
        ${c.now ? `<p class="pgc-now">${T("Voiture actuelle")}</p>` : ""}
        <h3 data-no-i18n>${href ? `<a href="${href}">${esc(c.name || T("Voiture"))}</a>` : esc(c.name)}</h3>
        ${info ? `<p class="pgc-i" data-no-i18n>${info}</p>` : ""}
        ${nums.length ? `<dl class="pgc-n">${nums.map((n) => `<div><dd data-no-i18n>${esc(n[0])}</dd><dt>${T(n[1])}</dt></div>`).join("")}</dl>` : ""}
        ${c.description ? `<p class="pgc-d" data-no-i18n>${esc(c.description)}</p>` : ""}
        ${c.mods.length ? `<div class="pgc-m"><b>${T("Modifications")}</b><ul data-no-i18n>${c.mods.slice(0, 4).map((m) => `<li>${esc(m)}</li>`).join("")}</ul>${c.mods.length > 4 ? `<details><summary>${T("Voir tout")} (${c.mods.length})</summary><ul data-no-i18n>${c.mods.slice(4, 24).map((m) => `<li>${esc(m)}</li>`).join("")}</ul></details>` : ""}</div>` : ""}
        ${base ? `<p class="pgc-s">${T("Basée sur")} <a href="#/voiture/${encodeURIComponent(c.catalogId)}" data-no-i18n>${esc(base)}</a></p>` : ""}
        <div class="pgc-f">${href ? `<a class="pgc-go" href="${href}">${T("Voir la fiche")}</a>${window.MASocial ? window.MASocial.badge("com", c.id) : ""}` : ""}${o.admin && c.id ? `<button type="button" class="pgc-go" data-action="mycar-edit" data-id="${esc(c.id)}">${T("Modifier (admin)")}</button>` : ""}</div>
      </div></article>`;
  }

  /** o : { safe(url), base(id), none, admin, mine } */
  function render(data, list, o) {
    const box = document.getElementById("pub-profile-cars"); if (!box) return;
    const cars = merge(data || {}, list || [], o.safe), sec = box.closest(".pn-p"), hp = cars.reduce((s, c) => s + (Number(c.power) || 0), 0);
    if (sec) { sec.querySelector("[data-sld-n]").textContent = cars.length ? `${cars.length} ${T(cars.length > 1 ? "voitures" : "voiture")}${hp && cars.length > 1 ? ", " + hp.toLocaleString("fr-FR") + " " + T("ch") : ""}` : ""; }
    box.innerHTML = (cars.length ? `<div class="sld sld-g${cars.length === 1 ? " one" : ""}" role="list" tabindex="0" aria-label="${T("Garage")}">${cars.map((c) => card(c, o)).join("")}</div>` : `<div class="empty-note">${T("Aucune voiture dans ce garage.")}</div>`)
      + (cars.some((c) => c.mods.length) ? `<p class="pgc-legal">${T("Pièces et modifications : en cas de problème, la responsabilité incombe au garagiste ayant réalisé le montage, pas à l'équipe MOTORAUTO.")}</p>` : "")
      + (o.mine ? `<a class="cta-btn btn-ghost w-100" href="#/garage/voitures">${T(cars.length ? "Gérer mes voitures" : "Ajouter une voiture")}</a>` : "");
    arrows(sec);
  }

  // ---- rangées à glisser : les flèches n'apparaissent que s'il reste quelque chose à voir
  function arrows(sec) {
    const s = sec && sec.querySelector(".sld"), nav = sec && sec.querySelector(".sld-a"); if (!nav) return;
    const max = s ? s.scrollWidth - s.clientWidth : 0; nav.hidden = max < 8; if (!s) return;
    nav.children[0].disabled = s.scrollLeft < 8; nav.children[1].disabled = s.scrollLeft > max - 8;
    if (!s.dataset.on) { s.dataset.on = "1"; let t = 0; s.addEventListener("scroll", () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => arrows(sec)); }, { passive: true }); }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-sld]"), s = b && b.closest(".pn-p").querySelector(".sld"); if (!s) return;
    const calm = document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.scrollBy({ left: Number(b.dataset.sld) * Math.max(240, s.clientWidth * .8), behavior: calm ? "auto" : "smooth" });
  });
  window.addEventListener("resize", () => document.querySelectorAll("#public-profile-modal .pn-p").forEach(arrows));
  document.addEventListener("ma:profile-ready", () => document.querySelectorAll("#public-profile-modal .pn-p").forEach(arrows));
  MA.pgarage = { render, merge, arrows };
})();
