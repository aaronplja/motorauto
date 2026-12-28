/**
 * MOTORAUTO — carnet d'entretien du garage : vidanges, courroie, freins… avec rappels (date ou kilométrage).
 *   users/{uid}/maintenance/{auto} { carName, type, dateMs, km, note, nextDateMs, nextKm, createdAt }
 */
(function () {
  "use strict";
  let C = null, items = [], loaded = false;
  const TYPES = ["Vidange", "Courroie / chaîne de distribution", "Filtres (air, habitacle, carburant)", "Freins (plaquettes, disques)", "Pneus", "Embrayage", "Batterie", "Liquide de refroidissement", "Contrôle technique", "Assurance", "Autre"];
  const DAY = 86400000, T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const fmt = (ms) => (ms ? new Date(ms).toLocaleDateString(window.MAI18n ? window.MAI18n.locale() : "fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—");
  const inputDate = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const col = () => C.db.collection("users").doc(C.user.uid).collection("maintenance");

  async function load(force) {
    if (!C.user) { items = []; loaded = false; return; }
    if (loaded && !force) return;
    const s = await col().limit(300).get();
    items = s.docs.map((d) => Object.assign({ id: d.id }, d.data())).sort((a, b) => (b.dateMs || 0) - (a.dateMs || 0));
    loaded = true;
  }

  // km le plus récent connu par voiture
  function latestKm(carName) { return Math.max(0, ...items.filter((i) => i.carName === carName && i.km).map((i) => i.km)); }
  function reminders() {
    const out = [], now = Date.now();
    // on ne rappelle que le dernier entretien de chaque type et voiture
    const seen = new Set();
    items.forEach((i) => {
      const k = i.carName + "|" + i.type;
      if (seen.has(k)) return; seen.add(k);
      if (i.nextDateMs) { const left = i.nextDateMs - now; if (left < 30 * DAY) out.push({ i, level: left < 0 ? "late" : "soon", text: left < 0 ? `en retard de ${Math.ceil(-left / DAY)} j` : `dans ${Math.ceil(left / DAY)} j (${fmt(i.nextDateMs)})` }); }
      if (i.nextKm) { const left = i.nextKm - latestKm(i.carName); if (left < 1500) out.push({ i, level: left <= 0 ? "late" : "soon", text: left <= 0 ? `dépassé de ${-left} km` : `dans ~${left} km (à ${i.nextKm} km)` }); }
    });
    return out.sort((a, b) => (a.level === "late" ? 0 : 1) - (b.level === "late" ? 0 : 1));
  }
  function reminderHtml() {
    const r = reminders(), esc = C.esc;
    if (!r.length) return "";
    return `<div class="reminder-box" role="status"><b>Rappels d'entretien</b><ul>${r.map((x) => `<li><b>${esc(x.i.type)}</b> — ${esc(x.i.carName || "ma voiture")} : <span class="due ${x.level}">${esc(x.text)}</span></li>`).join("")}</ul></div>`;
  }

  function render() {
    const root = document.getElementById("maint-root"), esc = C.esc;
    if (!root) return;
    if (!C.user) { root.innerHTML = `<div class="empty-note">Connecte-toi pour tenir ton carnet d'entretien.</div>`; return; }
    const last = items[0], nrem = reminders().length;
    root.innerHTML = `<div class="bq su-v">${window.MA.rankHero({ small: "Carnet d'entretien", big: String(items.length), text: last ? `${T("Dernier")} : <b>${esc(T(last.type))}</b>, ${fmt(last.dateMs)}` : T("Note ta dernière vidange ou ta courroie : le rappel se fait tout seul."), art: "garages", actions: `<button type="button" data-mt-new>${T("Ajouter")}</button>${last ? `<button type="button" id="maint-pdf">${T("Exporter en PDF")}</button>` : ""}` })}
      ${nrem ? reminderHtml() : ""}
      ${items.length ? `<section class="bq-s"><header class="bq-h"><h2>${T("Mon carnet")}</h2></header><div class="maint-list">${items.map((i) => `
        <div class="maint-row"><div class="m-main"><b>${esc(T(i.type))}</b><small>${esc(i.carName || "")}</small><small>${fmt(i.dateMs)}${i.km ? " · " + i.km.toLocaleString("fr-FR") + " km" : ""}${i.note ? " · " + esc(i.note) : ""}</small>
          ${(i.nextDateMs || i.nextKm) ? `<em class="m-next">${T("Prochain")} : ${i.nextDateMs ? fmt(i.nextDateMs) : ""}${i.nextDateMs && i.nextKm ? " " + T("ou") + " " : ""}${i.nextKm ? i.nextKm.toLocaleString("fr-FR") + " km" : ""}</em>` : ""}</div>
          <button type="button" class="m-del" data-maint-del="${esc(i.id)}" aria-label="${T("Supprimer cette ligne")}">${BIN}</button></div>`).join("")}</div></section>` : ""}</div>`;
    root.querySelector("[data-mt-new]").addEventListener("click", form);
    const pdf = document.getElementById("maint-pdf"); if (pdf) pdf.addEventListener("click", exportPdf);
    root.querySelectorAll("[data-maint-del]").forEach((b) => b.addEventListener("click", () => del(b.dataset.maintDel)));
  }
  const BIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';
  /** formulaire « Ajouter » : une fenêtre au centre, le carnet reste derrière */
  function form() {
    const esc = C.esc, cars = (C.app.getMyCars() || []).map((c) => c.name).filter(Boolean);
    const dl = `<datalist id="maint-cars">${cars.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>`;
    window.MAShop.pop(T("Ajouter un entretien"), `<h2>${T("Ajouter un entretien")}</h2><form class="maint-form" id="maint-form" novalidate>${dl}
        <div class="input-stack"><label for="mt-car">Voiture</label><input type="text" id="mt-car" list="maint-cars" maxlength="80" required placeholder="Ex. 106 S16 bleue" value="${esc(cars[0] || "")}"></div>
        <div class="input-stack"><label for="mt-type">Entretien</label><select id="mt-type" class="custom-select">${TYPES.map((t) => `<option>${esc(t)}</option>`).join("")}</select></div>
        <div class="input-stack"><label for="mt-date">Date</label><input type="date" id="mt-date" value="${inputDate(Date.now())}" required></div>
        <div class="input-stack"><label for="mt-km">Kilométrage</label><input type="number" id="mt-km" min="0" max="2000000" inputmode="numeric" placeholder="Ex. 148000"></div>
        <div class="input-stack"><label for="mt-next-date">Prochain avant le <small>(rappel)</small></label><input type="date" id="mt-next-date"></div>
        <div class="input-stack"><label for="mt-next-km">Prochain à <small>(km, rappel)</small></label><input type="number" id="mt-next-km" min="0" max="2000000" inputmode="numeric" placeholder="Ex. 158000"></div>
        <div class="input-stack wide"><label for="mt-note">Note (prix, garage, référence d'huile…)</label><input type="text" id="mt-note" maxlength="160"></div>
        <div class="wide"><div class="form-feedback error-txt" id="mt-error" role="alert"></div><button type="submit" class="cta-btn fill-btn">Ajouter au carnet</button></div>
      </form>`, "su-pop");
    document.getElementById("maint-form").addEventListener("submit", add);
  }

  /** carnet imprimable : une page propre ouverte dans un nouvel onglet, « Enregistrer au format PDF » dans la boîte d'impression */
  function exportPdf() {
    const esc = C.esc, cars = Array.from(new Set(items.map((i) => i.carName || "Ma voiture")));
    const pilot = (C.profile && C.profile.username) || "";
    const body = cars.map((n) => {
      const rows = items.filter((i) => (i.carName || "Ma voiture") === n).sort((a, b) => (a.dateMs || 0) - (b.dateMs || 0));
      return `<h2>${esc(n)}</h2><table><thead><tr><th>Date</th><th>Entretien</th><th>Km</th><th>Détail</th><th>Prochain</th></tr></thead><tbody>${rows.map((i) => `<tr><td>${fmt(i.dateMs)}</td><td>${esc(i.type)}</td><td>${i.km ? i.km.toLocaleString("fr-FR") : ""}</td><td>${esc(i.note || "")}</td><td>${i.nextDateMs ? fmt(i.nextDateMs) : ""}${i.nextDateMs && i.nextKm ? " / " : ""}${i.nextKm ? i.nextKm.toLocaleString("fr-FR") + " km" : ""}</td></tr>`).join("")}</tbody></table>`;
    }).join("");
    const w = window.open("", "_blank");
    if (!w) { C.toast("Autorise les fenêtres pop-up pour exporter le PDF.", "err"); return; }
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Carnet d'entretien${pilot ? " — " + esc(pilot) : ""}</title><style>
      body{font:14px/1.45 system-ui,sans-serif;color:#111;margin:32px}h1{margin:0 0 4px;font-size:24px}h2{margin:28px 0 8px;font-size:18px;border-bottom:2px solid #dc2626;padding-bottom:4px}
      .meta{color:#555;margin-bottom:12px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f3f4f6}tr{page-break-inside:avoid}
      footer{margin-top:28px;color:#777;font-size:12px}@media print{button{display:none}}</style></head><body>
      <h1>Carnet d'entretien</h1><div class="meta">${pilot ? esc(pilot) + " · " : ""}édité le ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })} · MOTORAUTO</div>${body}
      <footer>Document déclaratif établi par le propriétaire depuis son carnet MOTORAUTO ; il ne remplace pas les factures.</footer>
      <button id="pr" type="button" style="margin-top:16px;padding:8px 14px">Imprimer / Enregistrer en PDF</button></body></html>`);
    w.document.close();
    // pas de script en ligne dans la fenêtre (CSP) : l'impression est déclenchée d'ici
    try { const b = w.document.getElementById("pr"); if (b) b.addEventListener("click", () => w.print()); } catch (_) { /* fenêtre fermée */ }
    setTimeout(() => { try { w.focus(); w.print(); } catch (_) { /* fenêtre fermée */ } }, 400);
  }

  async function add(e) {
    e.preventDefault();
    const err = document.getElementById("mt-error"); err.textContent = "";
    const carName = document.getElementById("mt-car").value.trim().slice(0, 80);
    const dateMs = new Date(document.getElementById("mt-date").value).getTime();
    const num = (id) => { const n = parseInt(document.getElementById(id).value, 10); return Number.isFinite(n) && n >= 0 ? n : 0; };
    const nd = document.getElementById("mt-next-date").value;
    if (!carName) { err.textContent = "Indique la voiture."; return; }
    if (!Number.isFinite(dateMs)) { err.textContent = "Indique la date de l'entretien."; return; }
    const doc = { carName, type: document.getElementById("mt-type").value, dateMs, km: num("mt-km"), note: document.getElementById("mt-note").value.trim().slice(0, 160), nextDateMs: nd ? new Date(nd).getTime() : 0, nextKm: num("mt-next-km"), createdAt: C.FieldValue.serverTimestamp() };
    try { await col().add(doc); loaded = false; await load(true); window.MAShop.close(); render(); renderOverview(); C.toast("Entretien ajouté au carnet.", "ok"); }
    catch (ex) { err.textContent = "Enregistrement impossible : " + ex.message; }
  }
  function del(id) {
    const keep = items.slice();
    window.MA.undoable({ label: "Ligne du carnet supprimée.", hide: () => { items = items.filter((i) => i.id !== id); render(); renderOverview(); }, restore: () => { items = keep; render(); renderOverview(); }, commit: () => col().doc(id).delete() });
  }
  function renderOverview() { const b = document.getElementById("garage-reminders"); if (b) b.innerHTML = reminderHtml(); }

  let toasted = false;
  async function afterAuth() {
    loaded = false; items = [];
    if (!C.user) return;
    try { await load(true); } catch (_) { return; }
    const n = reminders().length;
    if (n && !toasted) { toasted = true; C.toast(`${n} rappel${n > 1 ? "s" : ""} d'entretien à voir dans ton garage.`); }
    if (C.Router.is("garage")) { renderOverview(); if (C.Router.is("garage", { tab: "suivi" })) render(); }
  }

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx); C.app = window.MAApp;
    ctx.Router.register("garage", { enter: async (p) => {
      try { await load(); } catch (e) { /* règles non publiées */ }
      renderOverview();
      if (p.tab === "suivi") render();
    } });
    document.addEventListener("ma:auth", afterAuth);
  });
})();
