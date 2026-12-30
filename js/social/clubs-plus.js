/**
 * MOTORAUTO — clubs : classement interne (XP · cartes · chronos).
 */
(function () {
  "use strict";
  let C = null, busy = 0, tab = "xp";
  const T = (x) => (window.MAI18n ? window.MAI18n.t(x) : x);

  async function rankRows(id) {
    const members = window.MAClubs.membersOf(id), uids = members.map((m) => m.uid), nameOf = new Map(members.map((m) => [m.uid, m.name]));
    if (tab === "xp") { const xp = await window.MAClubs.xpMap(); return members.map((m) => ({ n: m.name, uid: m.uid, v: xp(m.uid), u: "XP" })).sort((a, b) => b.v - a.v); }
    if (tab === "cards") {
      const out = [];
      await Promise.all(uids.slice(0, 60).map(async (u) => { try { const s = await C.db.collection("collections_public").doc(u).get(); out.push({ n: nameOf.get(u), uid: u, v: s.exists ? s.data().count || 0 : 0, u: "cartes" }); } catch (_) { out.push({ n: nameOf.get(u), uid: u, v: 0, u: "cartes" }); } }));
      return out.sort((a, b) => b.v - a.v);
    }
    // chronos : meilleur temps de chaque membre sur le circuit le plus roulé par le club
    let laps = []; try { laps = (await window.MA.cols.list("global_laps", { field: "createdAt", limit: 1000 })).map((d) => d.data()); } catch (_) { /* règles */ }
    const set = new Set(uids), mine = laps.filter((l) => set.has(l.pilotUid)), cnt = new Map();
    mine.forEach((l) => cnt.set(l.trackKey || l.track, (cnt.get(l.trackKey || l.track) || 0) + 1));
    const top = Array.from(cnt.entries()).sort((a, b) => b[1] - a[1])[0]; if (!top) return [];
    const best = new Map();
    mine.filter((l) => (l.trackKey || l.track) === top[0]).forEach((l) => { const c = best.get(l.pilotUid); if (!c || l.chronoMs < c.chronoMs) best.set(l.pilotUid, l); });
    return Array.from(best.values()).sort((a, b) => a.chronoMs - b.chronoMs).map((l) => ({ n: nameOf.get(l.pilotUid) || l.pilot, uid: l.pilotUid, v: l.chrono, u: l.track, raw: true }));
  }
  const TABS = [["xp", "XP"], ["cards", "Cartes"], ["laps", "Chronos"]];
  async function render() {
    const box = document.getElementById("club-rankbox"), id = window.MAClubs && window.MAClubs.current(); if (!box || !id) return; const my = ++busy, esc = C.esc;
    const rows = await rankRows(id).catch(() => []); if (my !== busy || !box.isConnected) return;
    const av = new Map(window.MAClubs.membersOf(id).map((m) => [m.uid, m.avatar]));
    box.innerHTML = `<section class="bq-s"><header class="bq-h"><h2>${T("Classement")}</h2></header><div class="fx-quick" role="group" aria-label="${T("Classement")}">${TABS.map(([k, l]) => `<button type="button" class="fx-chip${tab === k ? " on" : ""}" data-cr="${k}" aria-pressed="${tab === k}">${T(l)}</button>`).join("")}</div>
      ${rows.length ? `<ol class="cl-card cl-rk">${rows.slice(0, 10).map((r, i) => `<li><a class="cl-m" href="#/pilote/${encodeURIComponent(r.uid)}"><i>${i + 1}</i>${C.avatarImg(av.get(r.uid), "cl-av")}<span><b data-no-i18n>${esc(r.n || "Pilote")}</b>${r.raw ? `<small data-no-i18n>${esc(r.u)}</small>` : ""}</span><em>${esc(r.raw ? r.v : Number(r.v).toLocaleString("fr-FR"))}${tab === "xp" ? " XP" : ""}</em></a></li>`).join("")}</ol>` : `<p class="pj-lead">${T("Pas encore de données.")}</p>`}</section>`;
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("ma:club", render);
    document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-cr]"); if (b) { tab = b.dataset.cr; render(); } });
  });
})();
