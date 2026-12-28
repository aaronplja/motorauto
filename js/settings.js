/**
 * MOTORAUTO — Réglages (#/reglages) : le moteur. Les pages sont décrites dans js/settings-me.js (profil, voiture, compte, confidentialité, données)
 * et js/settings-look.js (apparence, confort, notifications).
 *   S.page(id, { group, title, sub, icon, value, html, forms, after, load })   une page = une adresse #/reglages/<id>
 *   Un interrupteur ou un choix s'enregistre tout de suite (S.on[clé](valeur)) ; en cas d'échec il revient en arrière.
 *   Les textes à taper forment un « formulaire » : une barre « Enregistrer » apparaît dès qu'un champ change.
 *   La recherche lit les libellés des pages : une ligne ajoutée à une page est trouvable sans rien faire d'autre.
 */
(function () {
  "use strict";
  let C = null;
  const PAGES = [], byId = new Map(), on = {}, act = {}, drafts = {};
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.200 3.600-7 8-7s8 2.800 8 7"/>', car: '<path d="M4 16v-3.500l2-5A2 2 0 0 1 7.900 6h8.200A2 2 0 0 1 18 7.500l2 5V16M3 16h18M4 12.500h16"/><circle cx="7.500" cy="16.500" r="1.800"/><circle cx="16.500" cy="16.500" r="1.800"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', sun: '<circle cx="12" cy="12" r="4.500"/><path d="M12 1.500v3M12 19.500v3M4.200 4.200l2.100 2.100M17.700 17.700l2.100 2.100M1.500 12h3M19.500 12h3M4.200 19.800l2.100-2.100M17.700 6.300l2.100-2.100"/>',
    bell: '<path d="M6 10a6 6 0 0 1 12 0c0 6 2.500 7 2.500 7h-17S6 16 6 10zM10 20.500a2.200 2.200 0 0 0 4 0"/>', eye: '<path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>', text: '<path d="M3 19L8.500 5 14 19M5 14.500h7M15 19l3-8 3 8M16 16.500h4"/>',
    data: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>', news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7.500 9h6M7.500 13h6"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.800v.1"/>',
    out: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>', phone: '<rect x="6" y="2.500" width="12" height="19" rx="3"/><path d="M11 18.500h2"/>', lens: '<circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>'
  };

  // ------------------------------------------------------------------ briques
  const kw = (k) => (k ? ` data-kw="${esc(k)}"` : "");
  const label = (t, s, raw) => `<span class="sr-l"><b>${T(t)}</b>${s ? `<small>${raw ? s : T(s)}</small>` : ""}</span>`;
  const H = {
    card: (title, rows, note) => `<section class="sr-c">${title ? `<h2>${T(title)}</h2>` : ""}<div class="sr-b">${rows}</div>${note ? `<p class="sr-n">${T(note)}</p>` : ""}</section>`,
    toggle: (key, t, s, val, words, off) => `<label class="sr-r"${kw(words)} data-row="${esc(key)}">${label(t, s)}<input type="checkbox" role="switch" data-set="${esc(key)}"${val ? " checked" : ""}${off ? " disabled" : ""}><i class="sr-sw" aria-hidden="true"></i></label>`,
    seg: (key, t, s, opts, val, words) => `<div class="sr-r sr-seg" role="group" aria-label="${T(t)}"${kw(words)} data-row="${esc(key)}">${label(t, s)}<div class="sr-o">${opts.map(([v, l]) => `<button type="button" class="fx-chip${v === val ? " on" : ""}" data-pick="${esc(key)}" data-v="${esc(v)}" aria-pressed="${v === val}">${T(l)}</button>`).join("")}</div></div>`,
    link: (href, t, s, value, words, raw) => `<a class="sr-r sr-a" href="${esc(href)}"${kw(words)}>${label(t, s, raw)}${value ? `<em>${value}</em>` : ""}<i class="sr-ch" aria-hidden="true">›</i></a>`,
    act: (key, t, s, btn, o) => `<div class="sr-r"${kw((o || {}).words)} data-row="${esc(key)}">${label(t, s, (o || {}).raw)}<button type="button" class="sr-btn${(o || {}).danger ? " danger" : ""}"${(o || {}).id ? ` id="${o.id}"` : ""}${(o || {}).attr || ""} data-act="${esc(key)}">${T(btn)}</button></div>`,
    field: (name, t, o) => { o = o || {}; const at = `data-f="${esc(name)}" id="sf-${esc(name)}" maxlength="${o.max || 80}" placeholder="${esc(o.ph ? T(o.ph) : "")}"${o.off ? " disabled" : ""}${o.at ? " data-mention-ok" : ""} autocomplete="off"`;
      return `<div class="sr-f"${kw(o.words)} data-row="${esc(name)}"><label for="sf-${esc(name)}">${T(t)}</label>${o.area ? `<textarea ${at} rows="${o.area}"></textarea>` : `<input type="text" ${at}${o.plain ? ' autocapitalize="off" spellcheck="false"' : ""}>`}<p class="sr-h"><span data-hint="${esc(name)}">${o.hint ? T(o.hint) : ""}</span>${o.count ? `<span data-count="${esc(name)}" data-no-i18n></span>` : ""}</p></div>`; }
  };
  const S = { page: (id, d) => { const p = Object.assign({ id }, d); PAGES.push(p); byId.set(id, p); }, on, act, H, I, T, esc, svg, repaint, pop, form: mountForm, get C() { return C; } };
  window.MA.settings = S;

  // ------------------------------------------------------------------ dessin
  const tab = () => { const r = C && C.Router.current(); return r && r.name === "settings" ? r.params.tab : ""; };
  const host = (id) => document.querySelector(`#page-settings [data-set-page="${id}"]`);
  const rowOf = (p) => `<a class="sr-r sr-a" href="#/reglages/${p.id}"${p.id === tab() ? ' aria-current="page"' : ""}><i class="sr-i">${svg(I[p.icon])}</i>${label(p.title, p.sub)}${p.value ? `<em data-v="${p.id}">${p.value()}</em>` : ""}<i class="sr-ch" aria-hidden="true">›</i></a>`;
  const extra = (href, icon, t, s) => `<a class="sr-r sr-a" href="${href}"><i class="sr-i">${svg(I[icon])}</i>${label(t, s)}<i class="sr-ch" aria-hidden="true">›</i></a>`;
  function menu() {
    const g = (k) => PAGES.filter((p) => p.group === k).map(rowOf).join("");
    return H.card("Toi", g("me")) + H.card("Le site", g("site")) + H.card("Et aussi", g("data") + extra("#/nouveautes", "news", "Nouveautés", "Les dernières mises à jour du site") + extra("#/contact", "help", "Aide et contact", "Une question, un bug, une idée"))
      + `<button type="button" class="sr-out" data-act="logout">${svg(I.out)}<span>${T("Se déconnecter")}</span></button>`;
  }
  function hub() {
    const me = C.profile || {}, done = S.steps ? S.steps() : [], n = done.filter((x) => x[2]).length, pct = done.length ? Math.round(100 * n / done.length) : 100, next = done.find((x) => !x[2]);
    return `<section class="sr-me"><a class="sr-av" href="#/reglages/profil" aria-label="${T("Profil")}" style="--p:${pct}%">${C.avatarImg(me.avatar, "")}</a><div><b data-no-i18n>${esc(me.username || "Pilote")}</b><small data-no-i18n>${esc((C.user && C.user.email) || "")}</small>
        ${next ? `<a href="#/reglages/${next[0]}">${T("Profil complété à")} ${pct} % · ${T(next[1])}</a>` : `<span>${T("Profil complet")}</span>`}</div></section>
      <label class="fx-search sr-q">${svg(I.lens)}<input type="search" id="set-q" placeholder="${T("Rechercher un réglage…")}" aria-label="${T("Rechercher un réglage")}" autocomplete="off"></label><div id="set-res" class="sr-c" hidden></div><div id="set-menu">${menu()}</div>
      ${next ? `<div class="sr-todo">${H.card("Compléter mon profil", done.map((x) => `<a class="sr-r sr-a${x[2] ? " done" : ""}" href="#/reglages/${x[0]}"><i class="sr-i">${svg(x[2] ? I.check : I[(byId.get(x[0]) || {}).icon])}</i>${label(x[1], "")}<i class="sr-ch" aria-hidden="true">›</i></a>`).join(""))}</div>` : ""}`;
  }
  function draw(id) {
    if (!C) return; const el = host(id), side = $("set-side"); if (side) side.innerHTML = menu();
    if (!el) return;
    if (id === "apercu") { el.innerHTML = hub(); return; }
    const p = byId.get(id); if (!p) return;
    el.innerHTML = p.html(); (p.forms || []).forEach((f) => bind(f, el)); if (p.after) p.after(el);
  }
  /** redessine la page ouverte (après une réponse du serveur) sans perdre un texte en cours de frappe */
  function repaint(id) { const t = tab(); if (!t || (id && id !== t && t !== "apercu")) return; if (document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-set-page] .sr-f, #set-q")) return; draw(t); }

  // ------------------------------------------------------------------ recherche
  let index = null;
  function build() {
    index = []; const box = document.createElement("div");
    PAGES.forEach((p) => { box.innerHTML = p.html(); index.push({ p: p.id, t: T(p.title), s: T(p.sub || ""), k: "", row: "" });
      box.querySelectorAll(".sr-r, .sr-f").forEach((r) => { const b = r.querySelector("b, label"), s = r.querySelector("small"); if (b) index.push({ p: p.id, t: b.textContent, s: s ? s.textContent : "", k: r.dataset.kw || "", row: r.dataset.row || "" }); }); });
  }
  function find(q) {
    if (!index) build(); const w = C.normalize(q).split(/\s+/).filter(Boolean);
    return index.map((x) => { const t = C.normalize(x.t), all = t + " " + C.normalize(x.s + " " + x.k + " " + T(x.k)); return w.every((y) => all.includes(y)) ? [t.startsWith(w[0]) ? 0 : t.includes(w[0]) ? 1 : 2, x] : null; }).filter(Boolean).sort((a, b) => a[0] - b[0]).slice(0, 10).map((x) => x[1]);
  }
  function search(q) {
    const res = $("set-res"), m = $("set-menu"), v = q.trim(); if (!res) return; const todo = document.querySelector(".sr-todo"); if (todo) todo.hidden = !!v; res.hidden = !v; m.hidden = !!v; if (!v) return;
    const l = find(v); res.innerHTML = l.length ? `<div class="sr-b">${l.map((x) => `<a class="sr-r sr-a" href="#/reglages/${x.p}" data-goto="${esc(x.row)}">${`<span class="sr-l"><b>${esc(x.t)}</b><small>${T(byId.get(x.p).title)}</small></span>`}<i class="sr-ch" aria-hidden="true">›</i></a>`).join("")}</div>` : `<div class="empty-note">${T("Aucun réglage trouvé. Essaie un autre mot.")}</div>`;
  }
  let goto = "";
  function reveal() {
    const el = goto && document.querySelector(`#page-settings .tab-panel:not([hidden]) [data-row="${goto}"]`); goto = ""; if (!el) return;
    el.scrollIntoView({ block: "center" }); el.classList.add("sr-hit"); setTimeout(() => el.classList.remove("sr-hit"), 1800);
  }

  // ------------------------------------------------------------------ formulaires (textes) : brouillon gardé pendant la visite, barre « Enregistrer »
  const FORMS = {}; S.forms = FORMS;
  const dirty = (f) => { const d = drafts[f]; if (!d) return false; const v = FORMS[f].read(); return Object.keys(d).some((k) => d[k] !== v[k]); };
  function bar(f, root) {
    const b = root.querySelector(`[data-bar="${f}"]`); if (b) b.classList.toggle("on", dirty(f));
  }
  function bind(f, root) {
    const F = FORMS[f], v = Object.assign({}, F.read(), drafts[f]);
    root.querySelectorAll("[data-f]").forEach((i) => { const k = i.dataset.f; if (!(k in v)) return; i.value = v[k]; count(root, i); });
    if (!root.querySelector(`[data-bar="${f}"]`)) root.insertAdjacentHTML("beforeend", `<div class="sr-bar" data-bar="${f}" role="status"><span>${T("Modifications non enregistrées")}</span><button type="button" class="cta-btn btn-ghost" data-undo="${f}">${T("Annuler")}</button><button type="button" class="cta-btn fill-btn" data-save="${f}">${T("Enregistrer")}</button></div>`);
    root.dataset.form = f; bar(f, root); if (F.input) F.input(root, v, "");
  }
  function mountForm(f, root) { root.innerHTML = FORMS[f].html(); bind(f, root); }
  function count(root, i) { const c = root.querySelector(`[data-count="${i.dataset.f}"]`); if (c) c.textContent = `${i.value.length} / ${i.maxLength}`; }
  async function save(f, root, btn) {
    const F = FORMS[f], v = Object.assign({}, F.read(), drafts[f]); window.MA.busy(btn, true);
    try { if (await F.save(v, root) !== false) { delete drafts[f]; C.toast(T("Enregistré."), "ok"); bind(f, root); } }
    catch (e) { C.toast(e.message || T("Enregistrement impossible."), "err"); }
    window.MA.busy(btn, false); bar(f, root);
  }

  // ------------------------------------------------------------------ fenêtre au centre
  function pop(title, html, cls) { return window.MAShop.pop(T(title), `<h2>${T(title)}</h2>${html}`, "su-pop sr-pop " + (cls || "")); }

  // ------------------------------------------------------------------ actions
  function flash(row, ok) { if (!row) return; row.classList.remove("ok", "ko"); void row.offsetWidth; row.classList.add(ok ? "ok" : "ko"); setTimeout(() => row.classList.remove("ok", "ko"), 1500); }
  async function change(key, val, row, back) {
    const h = on[key] || on[key.split(":")[0] + ":*"]; if (!h) return;
    try { await h(val, key.split(":")[1]); flash(row, true); index = null; document.querySelectorAll("#page-settings em[data-v]").forEach((x) => { const p = byId.get(x.dataset.v); if (p) x.textContent = p.value(); }); } catch (e) { back(); flash(row, false); C.toast(e.message || T("Enregistrement impossible."), "err"); }
  }
  act.logout = () => { const b = $("logout-btn"); if (b) b.click(); };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("settings", {
      guard: async () => { await ctx.authReady; return ctx.user ? undefined : "/"; },
      enter: async (p) => { index = null; draw(p.tab); const d = byId.get(p.tab); setTimeout(reveal, 260); if (d && d.load) { await d.load(); if (tab() === p.tab) { repaint(p.tab); setTimeout(reveal, 60); } } },
      leave: () => { document.querySelectorAll("#page-settings [data-set-page]").forEach((x) => { x.innerHTML = ""; }); }   // les champs du profil servent aussi à « Personnaliser le profil »
    });
    ["ma:auth", "ma:profile", "ma:cars-changed"].forEach((e) => document.addEventListener(e, () => repaint()));
    const box = (t) => t.closest && t.closest("#page-settings, .sr-host, .sr-pop");
    document.addEventListener("click", async (e) => {
      const t = e.target; if (!box(t)) return; let b;
      if ((b = t.closest("[data-goto]"))) { goto = b.dataset.goto; return; }
      if ((b = t.closest("[data-pick]"))) { const g = b.closest(".sr-o"), old = g.querySelector(".on"), put = (x) => g.querySelectorAll("[data-pick]").forEach((y) => { y.classList.toggle("on", y === x); y.setAttribute("aria-pressed", String(y === x)); }); if (b === old) return; put(b); change(b.dataset.pick, b.dataset.v, b.closest(".sr-r"), () => put(old)); return; }
      const root = t.closest("[data-form]");
      if ((b = t.closest("[data-save]"))) { save(b.dataset.save, root, b); return; }
      if ((b = t.closest("[data-undo]"))) { delete drafts[b.dataset.undo]; bind(b.dataset.undo, root); return; }
      if ((b = t.closest("[data-act]")) && act[b.dataset.act]) { try { await act[b.dataset.act](b); } catch (x) { C.toast(x.message || T("Action impossible."), "err"); } }
    });
    document.addEventListener("change", (e) => { const i = e.target; if (!i.dataset || !i.dataset.set || !box(i)) return; const v = i.type === "checkbox" ? i.checked : i.value; change(i.dataset.set, v, i.closest(".sr-r"), () => { if (i.type === "checkbox") i.checked = !v; }); });
    document.addEventListener("input", (e) => {
      const i = e.target; if (i.id === "set-q") { search(i.value); return; }
      const root = i.dataset && i.dataset.f && i.closest("[data-form]"); if (!root) return;
      const f = root.dataset.form; (drafts[f] = drafts[f] || {})[i.dataset.f] = i.value; count(root, i); bar(f, root); if (FORMS[f].input) FORMS[f].input(root, Object.assign({}, FORMS[f].read(), drafts[f]), i.dataset.f);
    });
    // pastille « thème » de la barre du haut et du pied de page
    document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("#theme-btn, [data-nav-foot=theme]"); if (!b) return; e.preventDefault(); if (ctx.user) ctx.Router.go("/reglages/ambiance"); else S.quick(); });
  });
})();
