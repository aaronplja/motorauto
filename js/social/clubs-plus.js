/**
 * MOTORAUTO — clubs : classement interne (XP · cartes · chronos).
 */
(function () {
  "use strict";
  let C = null, busy = false, tab = "xp", timer = 0;
  const ms = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0);
  const staff = (club) => !!C.user && (C.isAdmin || club.ownerUid === C.user.uid || club.viceUid === C.user.uid);

  async function rankRows(id) {
    const members = window.MAClubs.membersOf(id), uids = members.map((m) => m.uid), nameOf = new Map(members.map((m) => [m.uid, m.name]));
    if (tab === "xp") { const xp = await window.MAClubs.xpMap(); return members.map((m) => ({ n: m.name, uid: m.uid, v: xp(m.uid), u: "XP" })).sort((a, b) => b.v - a.v); }
    if (tab === "cards") {
      const out = [];
      await Promise.all(uids.slice(0, 60).map(async (u) => { try { const s = await C.db.collection("collections_public").doc(u).get(); out.push({ n: nameOf.get(u), uid: u, v: s.exists ? s.data().count || 0 : 0, u: "cartes" }); } catch (_) { out.push({ n: nameOf.get(u), uid: u, v: 0, u: "cartes" }); } }));
      return out.sort((a, b) => b.v - a.v);
    }
    // chronos : meilleur temps de chaque membre sur le circuit le plus roulé par le club
    let laps = []; try { laps = (await C.db.collection("global_laps").limit(1500).get()).docs.map((d) => d.data()); } catch (_) { /* règles */ }
    const set = new Set(uids), mine = laps.filter((l) => set.has(l.pilotUid)), cnt = new Map();
    mine.forEach((l) => cnt.set(l.trackKey || l.track, (cnt.get(l.trackKey || l.track) || 0) + 1));
    const top = Array.from(cnt.entries()).sort((a, b) => b[1] - a[1])[0]; if (!top) return [];
    const best = new Map();
    mine.filter((l) => (l.trackKey || l.track) === top[0]).forEach((l) => { const c = best.get(l.pilotUid); if (!c || l.chronoMs < c.chronoMs) best.set(l.pilotUid, l); });
    return Array.from(best.values()).sort((a, b) => a.chronoMs - b.chronoMs).map((l) => ({ n: nameOf.get(l.pilotUid) || l.pilot, uid: l.pilotUid, v: l.chrono, u: l.track, raw: true }));
  }
  async function render() {
    const root = document.getElementById("club-root"), id = window.MAClubs && window.MAClubs.current(); if (!root || !id || document.getElementById("club-plus")) return;
    const club = window.MAClubs.club(id); if (!club) return;
    const box = document.createElement("section"); box.id = "club-plus"; box.className = "club-plus"; box.innerHTML = `<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:64px"></i><i class="skel" style="height:64px"></i><i class="skel" style="height:64px;width:70%"></i></div>`;
    const head = root.querySelector(".club-head"); head ? head.insertAdjacentElement("afterend", box) : root.prepend(box);
    const esc = C.esc, mem = window.MAClubs.isMemberOf(id);
    const rows = await rankRows(id).catch(() => []);
    const unit = { xp: "XP", cards: "cartes", laps: "" };
    box.innerHTML = `<h3 class="panel-section-title">🏆 Classement du club</h3>
      <div class="a11y-row seg-mini" role="tablist"><button type="button" data-cr="xp" aria-pressed="${tab === "xp"}">XP</button><button type="button" data-cr="cards" aria-pressed="${tab === "cards"}">Cartes</button><button type="button" data-cr="laps" aria-pressed="${tab === "laps"}">Chronos</button></div>
      <ol class="club-rank">${rows.length ? rows.slice(0, 10).map((r, i) => `<li><span class="rk">${i + 1}</span><a href="#/pilote/${encodeURIComponent(r.uid)}">${esc(r.n || "Pilote")}</a><b>${esc(String(r.raw ? r.v : Number(r.v).toLocaleString("fr-FR")))}</b><small>${esc(r.raw ? r.u : unit[tab])}</small></li>`).join("") : `<li class="lap-meta">Pas encore de données.</li>`}</ol>`;
  }
  const refresh = () => { const b = document.getElementById("club-plus"); if (b) b.remove(); render(); };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    const obs = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(render, 150); });
    const watch = () => { const r = document.getElementById("club-root"); if (r && !r._plusObs) { r._plusObs = true; obs.observe(r, { childList: true }); } };
    watch(); window.addEventListener("hashchange", () => setTimeout(watch, 200)); setInterval(() => { if (!document.hidden && /^clubs?$/.test(document.body.dataset.page || "")) watch(); }, 2000);
    document.addEventListener("click", async (e) => {
      const cr = e.target.closest("[data-cr]"); if (cr) { tab = cr.dataset.cr; refresh(); }
    });
  });
})();
