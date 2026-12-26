/**
 * MOTORAUTO — statistiques de fréquentation ANONYMES : un compteur par jour (site_stats/AAAA-MM-JJ), aucune donnée personnelle.
 *   { views, visitors, pages: {page: n}, cars: {id: n}, vIn, vOut, uIn, uOut, pIn: {page: n}, pOut: {page: n} }   (…In = connectés, …Out = non connectés)  — écrit par le site, lu uniquement par l'administrateur.
 * Les chiffres se lisent dans Administration › Chiffres (js/admin/bo-home.js).
 */
(function () {
  "use strict";
  let C = null, lastKey = "";
  const day = (d) => { const x = d || new Date(); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  const clean = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "").slice(0, 40);
  function pageOf(h) {
    const m = /^#?\/?([^/?#]*)(?:\/([^/?#]*))?/.exec(h || "") || [];
    return { page: clean(m[1]) || "accueil", id: m[1] === "voiture" ? clean(decodeURIComponent(m[2] || "")) : "" };
  }
  async function track() {
    if (!C || !C.db) return;
    const on = !!C.user, side = on ? "In" : "Out", h = location.hash, { page, id } = pageOf(h), key = page + "/" + id + side;
    if (key === lastKey || /^admin$/.test(page)) return; lastKey = key;
    const once = (k) => { try { if (localStorage.getItem(k)) return false; localStorage.setItem(k, "1"); return true; } catch (_) { return false; } };
    const first = once("motorauto_seen_" + day()), firstSide = once("motorauto_seen_" + day() + side);
    const inc = C.FieldValue.increment, data = { views: inc(1), pages: { [page]: inc(1) }, updatedAt: C.FieldValue.serverTimestamp() };
    if (first) data.visitors = inc(1);
    if (id) data.cars = { [id]: inc(1) };
    const more = { ["v" + side]: inc(1), ["p" + side]: { [page]: inc(1) } }; if (firstSide) more["u" + side] = inc(1);
    const ref = C.db.collection("site_stats").doc(day());
    try { await ref.set(Object.assign({}, data, more), { merge: true }); }
    catch (_) { try { await ref.set(data, { merge: true }); } catch (_e) { /* compteur facultatif */ } }   // règles pas encore publiées : on garde au moins le total
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    // on attend de savoir si la personne est connectée avant de compter sa première page
    let known = false; const start = () => { if (known) return; known = true; setTimeout(track, 300); };
    document.addEventListener("ma:auth", start); setTimeout(start, 5000);
    window.addEventListener("hashchange", () => { if (known) setTimeout(track, 400); });
  });
})();
