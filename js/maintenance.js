/**
 * MOTORAUTO — mode « travaux ».
 * L'administrateur (Administration › Mode travaux, ou pastille en bas à gauche) bloque le site aux visiteurs :
 * une page « Site en travaux » (image + message au choix) couvre tout, avec un seul bouton « Connexion administrateur ».
 * Réglage partagé dans Firestore : config/maintenance { on, message, image }.
 * La page de travaux couvre tout l'écran (barres comprises) : les visiteurs ne voient et ne touchent rien du site.
 * Un administrateur connu sur l'appareil ne la voit pas du tout (pas de flash au chargement).
 */
(function () {
  "use strict";
  const KEY = "ma_maint", ADM = "ma_maint_adm";
  const knownAdmin = () => { try { return localStorage.getItem(ADM) === "1"; } catch (e) { return false; } };
  const setAdminHint = (v) => { try { if (v) localStorage.setItem(ADM, "1"); else localStorage.removeItem(ADM); } catch (e) { /* stockage ou API indisponible : sans effet */ } };
  let C = null, authDone = false, state = { on: false, message: "", image: "" }, unsub = null;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const okUrl = (u) => /^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "";
  const DEFAULT_MSG = "Le site est en travaux. Nous revenons très vite avec du nouveau.";
  const SVG = `<svg viewBox="0 0 200 160" width="200" height="160" aria-hidden="true"><rect x="20" y="130" width="160" height="12" rx="6" fill="currentColor" opacity=".25"/><path d="M100 18 L150 130 H50 Z" fill="#f5a623"/><path d="M89 62 H111 L116 82 H84 Z M80 98 H120 L124 118 H76 Z" fill="#fff"/><rect x="40" y="130" width="120" height="10" rx="3" fill="#2b2b2b"/></svg>`;

  // style injecté une seule fois
  function css() {
    if (document.getElementById("ma-maint-css")) return;
    const s = document.createElement("style"); s.id = "ma-maint-css";
    s.textContent = `
      body.ma-maint-on{overflow:hidden}
      body.ma-maint-on .modal-layer{z-index:9600!important}
      #ma-maint{position:fixed;inset:0;z-index:9500;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--bg-core,#fff);color:var(--color-ink);text-align:center;overflow:auto}
      #ma-maint .mm-box{max-width:560px;width:100%;display:flex;flex-direction:column;align-items:center;gap:16px}
      #ma-maint .mm-img{max-width:min(420px,86vw);max-height:42vh;border-radius:16px;object-fit:contain}
      #ma-maint .mm-svg{color:var(--color-ink)}
      #ma-maint h1{margin:0;font-size:clamp(1.6rem,5vw,2.4rem);letter-spacing:.02em}
      #ma-maint p{margin:0;color:var(--color-secondary);line-height:1.55;white-space:pre-line}
      #ma-maint .mm-admin{margin-top:18px;font-size:.9rem;font-weight:700;background:#f5a623!important;color:#111827!important;border:0!important;border-radius:999px;padding:10px 20px;cursor:pointer}
      #ma-maint .mm-note{font-size:.8rem;color:var(--color-muted)}
      #ma-maint-pill{position:fixed;left:12px;bottom:calc(var(--bar-h,64px) + 28px + env(safe-area-inset-bottom,0px));z-index:900;border:1px solid #f5a623;background:#111827;color:#fff;border-radius:999px;padding:7px 13px;font:inherit;font-size:.78rem;font-weight:600;line-height:1.2;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.28);max-width:calc(100vw - 24px)}
      #ma-maint-pill:hover{background:#1f2937}
      @media (max-width:720px){#ma-maint-pill{display:none}}`;
    document.head.appendChild(s);
  }

  function showOverlay() {
    css();
    let el = document.getElementById("ma-maint");
    const img = okUrl(state.image);
    const html = `<div class="mm-box">
      ${img ? `<img class="mm-img" src="${esc(img)}" alt="Site en travaux">` : `<div class="mm-svg">${SVG}</div>`}
      <h1>Site en travaux</h1>
      <p>${esc(state.message || DEFAULT_MSG)}</p>
      <button type="button" class="cta-btn btn-ghost compact-btn mm-admin" id="ma-maint-login">Connexion administrateur</button>
      <div class="mm-note" id="ma-maint-note" hidden>Ce compte n'est pas administrateur.</div>
    </div>`;
    if (!el) { el = document.createElement("div"); el.id = "ma-maint"; el.setAttribute("role", "alert"); document.body.appendChild(el); }
    if (el.dataset.sig !== html) { el.innerHTML = html; el.dataset.sig = html; }
    document.body.classList.add("ma-maint-on");
    const b = document.getElementById("ma-maint-login");
    if (b) b.onclick = () => {
      document.body.classList.add("ma-maint-login"); document.dispatchEvent(new CustomEvent("ma:login", { detail: { mode: "login" } }));
    };
  }
  function hideOverlay() {
    const el = document.getElementById("ma-maint"); if (el) el.remove();
    document.body.classList.remove("ma-maint-on");
  }

  function pill() {
    let p = document.getElementById("ma-maint-pill");
    const want = !!(C && C.isAdmin && state.on);
    if (want && !p) { css(); p = document.createElement("button"); p.type = "button"; p.id = "ma-maint-pill"; p.textContent = "Site fermé aux visiteurs · Gérer"; p.onclick = () => { location.hash = "#/admin/travaux"; }; document.body.appendChild(p); }
    else if (!want && p) p.remove();
  }

  function apply() {
    try { localStorage.setItem(KEY, JSON.stringify({ on: !!state.on, message: state.message, image: state.image })); } catch (e) { /* stockage ou API indisponible : sans effet */ }
    const admin = !!(C && C.isAdmin);
    if (admin) setAdminHint(true); else if (authDone && C && !C.user) setAdminHint(false);
    if (!authDone && state.on) { pill(); return; } // on attend de savoir si le visiteur est admin (l'écran de travaux en cache reste affiché)
    if (state.on && !admin) {
      showOverlay();
      const n = document.getElementById("ma-maint-note"); if (n) n.hidden = !(C && C.user);
    } else hideOverlay();
    pill();
  }

  async function save(patch) {
    const next = Object.assign({}, state, patch);
    const data = { on: !!next.on, message: String(next.message || "").slice(0, 400), image: okUrl(next.image).slice(0, 500), by: C.user.uid };
    await C.db.collection("config").doc("maintenance").set(data);
    state = { on: data.on, message: data.message, image: data.image };
    apply();
  }

  window.MAMaint = { state: () => Object.assign({}, state), save, DEFAULT: DEFAULT_MSG };

  // affichage immédiat depuis le dernier état connu (évite d'entrevoir le site avant la lecture Firestore)
  try { const c = JSON.parse(localStorage.getItem(KEY) || "null"); if (c && c.on) { state = { on: true, message: c.message || "", image: c.image || "" }; if (!knownAdmin()) { document.addEventListener("DOMContentLoaded", () => { if (state.on && !(C && C.isAdmin)) showOverlay(); }); if (document.readyState !== "loading" && document.body) showOverlay(); } } } catch (e) { /* stockage ou API indisponible : sans effet */ }

  window.addEventListener("pagehide", () => { if (unsub) { try { unsub(); } catch (_) { /* ignoré */ } unsub = null; } });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    if (unsub) unsub();
    unsub = C.db.collection("config").doc("maintenance").onSnapshot((s) => {
      const d = s.exists ? s.data() : {};
      state = { on: !!d.on, message: d.message || "", image: d.image || "" };
      apply();
    }, () => apply());
    Promise.resolve(C.authReady).then(() => { authDone = true; apply(); }, () => { authDone = true; apply(); });
    document.addEventListener("ma:auth", () => { authDone = true; setTimeout(apply, 50); });
    apply();
  });
})();
