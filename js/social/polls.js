/**
 * MOTORAUTO — sondages : dans un post (type « poll ») ou posés sur une story.
 *   posts/{id}    type "poll", text = question, data { o: [2 à 4 réponses], end: date de fin }, compteurs v0…v3
 *   post_votes/{id_uid}               { post, uid, o, createdAt }
 *   stories/{id}  poll { q, o: [2 à 4 réponses], y: hauteur en % }, compteurs v0…v3 ; le sondage dure autant que la story
 *   stories/{id}/votes/{uid}          { uid, o, at }
 * Un vote par pilote, définitif. Les pourcentages s'affichent après le vote et à la fin du sondage ; l'auteur les voit toujours, et peut voter lui aussi.
 */
(function () {
  "use strict";
  const LIFE = [[1, "1 h"], [12, "12 h"], [24, "24 h"], [72, "3 jours"], [168, "7 jours"]], MAXQ = 200, MAXO = 60, SQ = 80, SO = 40;
  let C = null; const mine = new Map(), busy = new Set(), SRC = {};
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => C.esc(String(s == null ? "" : s)), me = () => (C.user ? C.user.uid : "");
  const ms = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : t instanceof Date ? t.getTime() : Number(t) || 0);
  const votes = (d, n) => Array.from({ length: n }, (_, i) => Math.max(0, Number(d["v" + i]) | 0));
  /** pourcentages entiers dont la somme fait toujours 100 */
  function shares(v) {
    const sum = v.reduce((a, b) => a + b, 0); if (!sum) return v.map(() => 0);
    const raw = v.map((n) => n * 100 / sum), out = raw.map(Math.floor); let left = 100 - out.reduce((a, b) => a + b, 0);
    raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach((x) => { if (left > 0 && v[x[1]]) { out[x[1]]++; left--; } }); return out;
  }
  const left = (end) => { const m = Math.max(1, Math.ceil((end - Date.now()) / 60000)); return m < 60 ? m + " min" : m < 2880 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " " + T("jours"); };
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
  /** intérieur d'un sondage : réponses à toucher, ou résultats en pourcentage */
  function inner(kind, id, x) {
    const key = kind + ":" + id, my = mine.has(key) ? mine.get(key) : -1, over = x.end && x.end <= Date.now(), show = over || my >= 0, p = shares(x.v), tot = x.v.reduce((a, b) => a + b, 0), top = Math.max(...x.v);
    const rows = x.o.map((o, i) => (show
      ? `<div class="pl-r${tot && x.v[i] === top ? " top" : ""}${my === i ? " my" : ""}" style="--p:${p[i]}%"><span>${esc(o)}${my === i ? `<i>${CHECK}<em class="sr-only">${T("Ton vote")}</em></i>` : ""}</span><b data-no-i18n>${p[i]} %</b></div>`
      : x.own ? `<button type="button" class="pl-r own" data-pl-vote="${i}" style="--p:${p[i]}%"><span>${esc(o)}</span><b data-no-i18n>${p[i]} %</b></button>`
      : `<button type="button" class="pl-r" data-pl-vote="${i}">${esc(o)}</button>`)).join("");
    return `<div class="pl-o" role="group" aria-label="${T("Réponses du sondage")}">${rows}</div><p class="pl-f"><span>${tot.toLocaleString("fr-FR")} ${T(tot > 1 ? "votes" : "vote")}</span> · <span>${over ? T("Sondage terminé") : T("Fin dans") + " " + left(x.end)}</span></p>`;
  }
  const html = (kind, id, x) => `<div class="pl pl-${kind}" data-poll="${esc(kind + ":" + id)}"${x.style ? ` style="${esc(x.style)}"` : ""}>${x.q ? `<p class="pl-q">${kind === "post" && x.rich ? x.rich : esc(x.q)}</p>` : ""}<div class="pl-b">${inner(kind, id, x)}</div></div>`;
  function paint(kind, id, moved) {
    const x = SRC[kind] && SRC[kind].get(id); if (!x) return;
    document.querySelectorAll("[data-poll]").forEach((el) => {
      if (el.dataset.poll !== kind + ":" + id) return; const b = el.querySelector(".pl-b"); b.innerHTML = inner(kind, id, x);
      if (moved) { b.classList.add("go"); void b.offsetWidth; b.classList.remove("go"); }   // les barres partent de zéro
    });
  }
  async function load(kind, id) {   // mon vote, lu une seule fois
    const key = kind + ":" + id; if (!C.user || mine.has(key)) return;
    try { const d = await SRC[kind].vote(id, me()).get(); mine.set(key, d.exists ? Number(d.data().o) : -1); if (d.exists) paint(kind, id); } catch (_) { /* règles pas encore publiées */ }
  }
  async function vote(kind, id, i) {
    const s = SRC[kind], key = kind + ":" + id, x = s && s.get(id); if (!x || busy.has(key) || !(i >= 0 && i < x.o.length)) return;
    if (!C.user) { C.requireLogin(); return; }
    if (C.MA.mute && C.MA.mute.active && C.MA.mute.active()) { C.toast(C.MA.mute.message(), "err"); return; }
    if (mine.get(key) >= 0 || (x.end && x.end <= Date.now())) { paint(kind, id); return; }
    busy.add(key); mine.set(key, i); s.step(id, i, 1); paint(kind, id, true);
    try {
      const b = C.db.batch(), at = C.FieldValue.serverTimestamp(); b.set(s.vote(id, me()), kind === "post" ? { post: id, uid: me(), o: i, createdAt: at } : { uid: me(), o: i, at });
      b.update(s.ref(id), { ["v" + i]: C.FieldValue.increment(1) }); await b.commit();
    } catch (e) {
      mine.delete(key); s.step(id, i, -1); await load(kind, id); paint(kind, id);   // déjà voté depuis un autre appareil : son vrai vote revient
      if (!(mine.get(key) >= 0)) C.toast(T("Vote refusé : réessaie dans un instant."), "err"); console.warn("Sondage :", e && e.message);
    }
    busy.delete(key);
  }

  // ------------------------------------------------------------------ création (post et story)
  const blank = () => ({ q: "", o: ["", ""], h: 24, y: 66 });
  const clean = (o) => o.map((s) => String(s).trim()).filter(Boolean);
  const valid = (q, o) => { const l = clean(o); return !!String(q).trim() && l.length > 1 && new Set(l.map((s) => s.toLowerCase())).size === l.length; };
  /** champs des réponses ; « max » : longueur d'une réponse */
  const fields = (P, max) => `<div class="pl-in">${P.o.map((v, i) => `<label><input type="text" maxlength="${max}" autocomplete="off" data-pl-o="${i}" value="${esc(v)}" placeholder="${T("Réponse")} ${i + 1}" aria-label="${T("Réponse")} ${i + 1}">${P.o.length > 2 ? `<button type="button" data-pl-del="${i}" aria-label="${T("Retirer cette réponse")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>` : ""}</label>`).join("")}${P.o.length < 4 ? `<button type="button" class="pl-add" data-pl-add>+ ${T("Ajouter une réponse")}</button>` : ""}</div>`;
  const lives = (P) => `<div class="pl-life"><p id="pl-l">${T("Durée du sondage")}</p><div role="group" aria-labelledby="pl-l">${LIFE.map((l) => `<button type="button" data-pl-life="${l[0]}" aria-pressed="${l[0] === P.h}">${T(l[1])}</button>`).join("")}</div></div>`;
  /** branche un bloc de champs sur l'état P ; draw() redessine quand le nombre de réponses change */
  function bind(host, P, draw, change) {
    host.addEventListener("input", (e) => { const k = e.target.dataset.plO; if (k != null) { P.o[k] = e.target.value; change(); } });
    host.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.plDel != null) { P.o.splice(Number(b.dataset.plDel), 1); draw(); change(); }
      else if ("plAdd" in b.dataset) { P.o.push(""); draw(); const l = host.querySelectorAll("[data-pl-o]"); if (l.length) l[l.length - 1].focus(); change(); }
      else if (b.dataset.plLife) { P.h = Number(b.dataset.plLife); b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }
    });
  }
  const zone = (P, text) => `<div class="pl-f1"><textarea class="pl-ask" maxlength="${MAXQ}" rows="2" data-at data-mention-ok placeholder="${T("Pose ta question")}" aria-label="${T("Question du sondage")}">${esc(text.slice(0, MAXQ))}</textarea>${fields(P, MAXO)}${lives(P)}</div>`;

  window.MA.register("Polls", { html, votes, shares, ms, load, paint, blank, clean, valid, fields, bind, zone, MAXQ, MAXO, SQ, SO, source: (k, s) => { SRC[k] = s; } });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("ma:auth", () => mine.clear());
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-pl-vote]"), p = b && b.closest("[data-poll]"); if (!p) return;
      const k = p.dataset.poll, i = k.indexOf(":"); vote(k.slice(0, i), k.slice(i + 1), Number(b.dataset.plVote));
    });
  });
})();
