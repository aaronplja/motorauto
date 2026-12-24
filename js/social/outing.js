/**
 * MOTORAUTO — post « Sortie » : une date, une heure facultative et un point GPS, montrés sur une vraie carte (OpenStreetMap).
 *   posts/{id} type « outing » : data { date: "AAAA-MM-JJ", time: "HH:MM" ou "", lat, lng, place, at } + expiresAt (absent : le post reste affiché)
 * Dans le fil, la carte est faite de simples images ; Leaflet (js/vendor/leaflet.js + outing-map.js) n'est chargé que pour choisir un point ou déplacer la carte.
 * Les posts arrivés à échéance disparaissent du site aussitôt, puis functions/posts.js les efface pour de bon.
 */
(function () {
  "use strict";
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => C.esc(String(s == null ? "" : s));
  const PIN = '<svg viewBox="0 0 38 48" aria-hidden="true" focusable="false"><path d="M19 47C9 34 2 27.500 2 18.500a17 17 0 0 1 34 0C36 27.500 29 34 19 47z" fill="#e5383b" stroke="#fff" stroke-width="3"/><circle cx="19" cy="18.500" r="6.500" fill="#fff"/></svg>';
  const CREDIT = '<a class="ot-osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
  const num = (x) => (typeof x === "number" && isFinite(x) ? x : NaN), okPt = (a, b) => Math.abs(a) <= 85 && Math.abs(b) <= 180;
  /** « 2027-01-03 » + « 14:30 » → date de l'appareil (sans heure : minuit) */
  const at = (d, h) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ""), t = /^(\d{2}):(\d{2})$/.exec(h || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3], t ? +t[1] : 0, t ? +t[2] : 0) : null; };
  const eod = (d) => { const x = at(d); if (x) x.setHours(23, 59, 59, 0); return x; };
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const loc = () => { const l = (window.MAI18n && window.MAI18n.lang && (typeof window.MAI18n.lang === "function" ? window.MAI18n.lang() : window.MAI18n.lang)) || "fr"; return l === "en" ? "en-GB" : l; };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const hour = (h) => (loc() === "fr" ? h.replace(":", " h ").replace(/^0/, "").replace(/ 00$/, "") : h);
  /** fin d'affichage : une heure après le départ ; sans heure, à la fin de la journée */
  const endOf = (date, time) => { if (!time) return eod(date); const x = at(date, time); return x && new Date(x.getTime() + 3600000); };

  // ------------------------------------------------------------------ carte en images (aucune bibliothèque)
  function tiles(lat, lng, z) {
    const n = Math.pow(2, z), r = lat * Math.PI / 180, x = (lng + 180) / 360 * n, y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n, W = 660 / 512, H = 330 / 512, out = [];
    for (let i = Math.floor(x - W); i <= Math.floor(x + W); i++) for (let j = Math.floor(y - H); j <= Math.floor(y + H); j++) if (j >= 0 && j < n) out.push(`<img src="https://tile.openstreetmap.org/${z}/${((i % n) + n) % n}/${j}.png" alt="" width="256" height="256" loading="lazy" decoding="async" draggable="false" style="left:${Math.round((i - x) * 256)}px;top:${Math.round((j - y) * 256)}px">`);
    return `<div class="ot-tiles">${out.join("")}</div>`;
  }
  const read = (p) => { const d = p.data || {}, lat = num(d.lat), lng = num(d.lng), day = at(d.date, d.time); return okPt(lat, lng) && day ? { lat, lng, day, date: String(d.date), time: /^\d{2}:\d{2}$/.test(d.time || "") ? d.time : "", place: String(d.place || "").slice(0, 80) } : null; };
  const badge = (o) => `<span class="ot-date"><small>${esc(o.day.toLocaleDateString(loc(), { weekday: "short" }))}</small><b>${o.day.getDate()}</b><small>${esc(o.day.toLocaleDateString(loc(), { month: "short" }))}</small></span>`;
  function card(p) {
    const o = read(p); if (!o) return `<div class="po-item"><div class="po-nocard">${T("Sortie introuvable")}</div></div>`;
    const ll = o.lat.toFixed(6) + "," + o.lng.toFixed(6), over = endOf(o.date, o.time) < new Date(), go = (h, n) => `<a href="${h}" target="_blank" rel="noopener" aria-label="${T("Ouvrir dans")} ${n}" data-no-i18n>${n}</a>`;
    const end = p.uid === (C.user && C.user.uid) && expires(p) ? `<small class="ot-end">${T("Visible jusqu'au")} ${esc(new Date(expires(p)).toLocaleString(loc(), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}</small>` : "";
    return `<div class="ot"><div class="ot-map" data-lat="${o.lat}" data-lng="${o.lng}">${tiles(o.lat, o.lng, 14)}<span class="ot-pin">${PIN}</span>${CREDIT}<button type="button" class="ot-move" data-ot-move>${T("Déplacer la carte")}</button></div>${badge(o)}
      <div class="ot-in"><b>${esc(cap(o.day.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })))}${o.time ? " · " + esc(hour(o.time)) : ""}</b>${over ? `<em>${T("Sortie passée")}</em>` : ""}${o.place ? `<span data-no-i18n>${esc(o.place)}</span>` : ""}
        <small>${T("Ouvrir dans")}</small><div class="ot-go">${go("https://www.google.com/maps/search/?api=1&query=" + ll, "Google Maps")}${go("https://waze.com/ul?ll=" + ll + "&navigate=yes", "Waze")}${go("https://maps.apple.com/?ll=" + ll + "&q=" + encodeURIComponent(o.place || T("Sortie")), "Apple Plans")}</div>${end}</div></div>`;
  }
  const tile = (p) => { const o = read(p); return o ? `<span class="ot-map mini">${tiles(o.lat, o.lng, 12)}<span class="ot-pin">${PIN}</span></span>${badge(o)}` : `<span class="pst-lap"><small>${T("Sortie")}</small></span>`; };
  /** fin d'affichage d'un post en millisecondes (0 : il reste) */
  const expires = (p) => { const e = p && p.expiresAt; return !e ? 0 : e.toMillis ? e.toMillis() : e.seconds ? e.seconds * 1000 : e instanceof Date ? e.getTime() : 0; };

  // ------------------------------------------------------------------ création (écran « Nouveau post »)
  const blank = () => ({ lat: NaN, lng: NaN, place: "", date: "", time: "", until: "event", end: "" });
  const missing = (o) => {
    const today = iso(new Date()), L = []; if (!okPt(o.lat, o.lng)) L.push(T("le point sur la carte")); if (!at(o.date)) L.push(T("la date")); if (o.until === "date" && !at(o.end)) L.push(T("la date de fin"));
    if (L.length) return T("Il manque :") + " " + L.join(", ") + "."; if (o.date < today || endOf(o.date, o.time) <= new Date()) return T("Cette date est déjà passée."); if (o.until === "date" && o.end < today) return T("La date de fin est déjà passée."); return "";
  };
  const data = (o) => { const end = o.until === "event" ? endOf(o.date, o.time) : o.until === "date" ? eod(o.end) : null; return { data: { date: o.date, time: o.time || "", lat: +o.lat.toFixed(6), lng: +o.lng.toFixed(6), place: o.place.trim().slice(0, 80), at: at(o.date, o.time).getTime() }, expiresAt: end }; };
  const zone = (o) => {
    const today = iso(new Date()), opt = (k, a, b) => `<button type="button" role="radio" data-ot-until="${k}" aria-checked="${o.until === k}"><i></i><span><b>${T(a)}</b><small>${T(b)}</small></span></button>`;
    return `<div class="ot-f"><div class="ot-find"><input type="search" data-ot-q autocomplete="off" enterkeyhint="search" placeholder="${T("Adresse, lieu ou point GPS")}" aria-label="${T("Adresse, lieu ou point GPS")}"><button type="button" class="cta-btn fill-btn compact-btn" data-ot-find>${T("Chercher")}</button></div><div class="ot-hits" hidden></div>
      <div class="ot-pick" data-no-swipe><span class="po-spin"></span></div><div class="ot-row"><small data-ot-pos></small><button type="button" class="cta-btn btn-ghost compact-btn" data-ot-me>${T("Ma position")}</button></div>
      <label class="ot-l"><span>${T("Nom du lieu (facultatif)")}</span><input type="text" maxlength="80" autocomplete="off" data-ot-place value="${esc(o.place)}"></label>
      <div class="ot-2"><label class="ot-l"><span>${T("Date")}</span><input type="date" min="${today}" data-ot-date value="${esc(o.date)}"></label><label class="ot-l"><span>${T("Heure (facultatif)")}</span><input type="time" data-ot-time value="${esc(o.time)}"></label></div>
      <div class="ot-u" role="radiogroup" aria-label="${T("Le post reste affiché")}"><p>${T("Le post reste affiché")}</p>${opt("event", "Jusqu'à la sortie", "Il part 1 h après le départ, ou en fin de journée s'il n'y a pas d'heure")}${opt("date", "Jusqu'à une date", "Il part à la fin du jour choisi")}<label class="ot-l"${o.until === "date" ? "" : " hidden"} data-ot-endl><span>${T("Dernier jour")}</span><input type="date" min="${today}" data-ot-end value="${esc(o.end)}"></label>${opt("none", "Sans limite", "Il reste jusqu'à ce que tu le supprimes")}</div>
      <p class="ot-miss" role="status"></p></div>`;
  };
  /** « 45.52, 4.87 » ou un lien Google Maps / Waze / Plans collé dans la recherche */
  function coords(s) { const m = /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/.exec(s) || /(?:ll|q|query|daddr|destination)=(-?\d{1,2}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i.exec(s) || /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(s); return m && okPt(+m[1], +m[2]) ? { lat: +m[1], lng: +m[2] } : null; }
  function mount(box, o, changed) {
    const q = (s) => box.querySelector(s), hits = q(".ot-hits"), pick = q(".ot-pick"); let map = null, found = [], busy = false;
    const tell = () => { q("[data-ot-pos]").textContent = okPt(o.lat, o.lng) ? T("Point placé :") + " " + o.lat.toFixed(5) + ", " + o.lng.toFixed(5) : T("Touche la carte pour placer le point."); q(".ot-miss").textContent = missing(o); changed(); };
    const set = (lat, lng, z) => { o.lat = lat; o.lng = lng; if (map && z) map.go(lat, lng, z); tell(); };
    tell();
    (window.MALazy ? window.MALazy.load("map") : Promise.resolve()).then(() => { if (!pick.isConnected) return; if (!window.MAOutingMap) { pick.innerHTML = `<p class="pc-none">${T("Carte indisponible : vérifie ta connexion.")}</p>`; return; } pick.innerHTML = ""; map = window.MAOutingMap.pick(pick, okPt(o.lat, o.lng) ? o : null, (a, b) => set(a, b), PIN); });
    async function find() {
      const s = q("[data-ot-q]").value.trim(), g = coords(s); hits.hidden = true; if (!s || busy) return; if (g) { set(g.lat, g.lng, 16); return; } busy = true; q("[data-ot-find]").disabled = true;
      try { const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=" + encodeURIComponent(loc()) + "&q=" + encodeURIComponent(s.slice(0, 120))); if (!r.ok) throw new Error(String(r.status)); found = (await r.json()).map((x) => ({ lat: +x.lat, lng: +x.lon, a: String(x.name || x.display_name || "").split(",")[0], b: String(x.display_name || "") })).filter((x) => okPt(x.lat, x.lng)); hits.innerHTML = found.length ? found.map((x, i) => `<button type="button" data-ot-hit="${i}"><b>${esc(x.a)}</b><small>${esc(x.b)}</small></button>`).join("") : `<p class="pc-none">${T("Aucun résultat.")}</p>`; }
      catch (_) { hits.innerHTML = `<p class="pc-none">${T("Recherche indisponible : place le point sur la carte.")}</p>`; }
      hits.hidden = false; busy = false; const b = q("[data-ot-find]"); if (b) b.disabled = false;
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if ("otFind" in d) find();
      else if (d.otHit) { const x = found[+d.otHit]; hits.hidden = true; if (!o.place) { o.place = x.a.slice(0, 80); q("[data-ot-place]").value = o.place; } set(x.lat, x.lng, 16); }
      else if ("otMe" in d) { if (!navigator.geolocation) return; b.disabled = true; navigator.geolocation.getCurrentPosition((g) => { b.disabled = false; if (b.isConnected) set(g.coords.latitude, g.coords.longitude, 16); }, () => { b.disabled = false; C.toast(T("Position indisponible : autorise la localisation ou place le point sur la carte."), "err"); }, { enableHighAccuracy: true, timeout: 12000 }); }
      else if (d.otUntil) { o.until = d.otUntil; box.querySelectorAll("[data-ot-until]").forEach((x) => x.setAttribute("aria-checked", String(x === b))); q("[data-ot-endl]").hidden = o.until !== "date"; tell(); }
    });
    const upd = (e) => { const d = e.target.dataset, v = e.target.value; if ("otPlace" in d) o.place = v; else if ("otDate" in d) o.date = v; else if ("otTime" in d) o.time = v.slice(0, 5); else if ("otEnd" in d) o.end = v; else return; tell(); };
    box.addEventListener("input", upd); box.addEventListener("change", upd); box.addEventListener("keydown", (e) => { if (e.key === "Enter" && "otQ" in e.target.dataset) { e.preventDefault(); e.target.blur(); find(); } });
  }
  window.MA.register("Outing", { card, tile, expires, blank, missing, data, zone, mount, coords });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("click", async (e) => {
      const b = e.target.closest && e.target.closest("[data-ot-move]"); if (!b) return; const m = b.closest(".ot-map"); b.disabled = true;
      if (window.MALazy) await window.MALazy.load("map"); if (!m.isConnected) return; if (!window.MAOutingMap) { b.disabled = false; C.toast(T("Carte indisponible : vérifie ta connexion."), "err"); return; }
      m.innerHTML = ""; m.classList.add("live"); window.MAOutingMap.view(m, +m.dataset.lat, +m.dataset.lng, PIN);
    });
  });
})();
