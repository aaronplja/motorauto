/** MOTORAUTO — carte mobile des sorties (Leaflet) : placer un point (création) ou se déplacer autour (fil). Chargé à la demande, voir LAZY.map dans scripts/build.js. */
(function () {
  "use strict";
  const G = window.L; if (!G) return;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  function base(host, lat, lng, z) {
    const m = G.map(host, { center: [lat, lng], zoom: z, zoomControl: false, fadeAnimation: false }); m.attributionControl.setPrefix(false); G.control.zoom({ position: "topright", zoomInTitle: T("Zoomer"), zoomOutTitle: T("Dézoomer") }).addTo(m);
    G.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>' }).addTo(m);
    if (window.ResizeObserver) { const r = new ResizeObserver(() => { if (host.isConnected) m.invalidateSize(); else { r.disconnect(); m.remove(); } }); r.observe(host); } return m;
  }
  const icon = (pin) => G.divIcon({ className: "ot-mk", html: pin, iconSize: [38, 48], iconAnchor: [19, 46] });
  function pick(host, pt, on, pin) {
    const m = pt ? base(host, pt.lat, pt.lng, 15) : base(host, 46.6, 2.4, 5); let k = null;
    const put = (lat, lng) => { if (k) k.setLatLng([lat, lng]); else { k = G.marker([lat, lng], { icon: icon(pin), draggable: true, keyboard: false }).addTo(m); k.on("dragend", () => { const p = k.getLatLng().wrap(); on(p.lat, p.lng); }); } };
    if (pt) put(pt.lat, pt.lng); m.on("click", (e) => { const p = e.latlng.wrap(); put(p.lat, p.lng); on(p.lat, p.lng); });
    return { go(lat, lng, z) { put(lat, lng); m.setView([lat, lng], z); } };
  }
  function view(host, lat, lng, pin) { const m = base(host, lat, lng, 14); G.marker([lat, lng], { icon: icon(pin), interactive: false, keyboard: false }).addTo(m); }
  window.MA.register("OutingMap", { pick, view });
})();
