/**
 * MOTORAUTO — couleur de ma page de profil : automatique (tirée de la bannière), unie ou en dégradé. Tout le monde voit le choix du pilote.
 * Ouverte par le menu du profil et par Réglages › Profil ; enregistrée dans profile_extra/{uid} (js/social/profile-extra.js), appliquée par js/catalogue/fiche-mag.js,
 * qui ajuste la couleur juste ce qu'il faut pour que les textes restent lisibles sur chaque thème.
 */
(function () {
  "use strict";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ONE = ["#c62828", "#e4572e", "#f2b51d", "#6a994e", "#1b7a43", "#0f7470", "#1d9bd1", "#1d5fd1", "#3a3fa8", "#6d3bd1", "#c2255c", "#e58fb0", "#7a4a2b", "#5c6b73", "#22262b"];
  const TWO = [["#0b6477", "#3a3fa8"], ["#c62828", "#f2b51d"], ["#e4572e", "#c2255c"], ["#6d3bd1", "#c2255c"], ["#1d5fd1", "#1fc8c0"], ["#1b7a43", "#b5c92a"], ["#3a3fa8", "#1d9bd1"], ["#22262b", "#5c6b73"], ["#22262b", "#c62828"], ["#f2b51d", "#f6d98a"], ["#e58fb0", "#b9a5f0"], ["#7a4a2b", "#e0a15a"]];
  const DIR = [[90, "De gauche à droite", "M4 12h15M14 7l5 5-5 5"], [125, "En diagonale", "M6 6l12 12M18 9v9H9"], [180, "De haut en bas", "M12 4v15M7 14l5 5 5-5"], [55, "En diagonale, vers le haut", "M6 18L18 6M9 6h9v9"]];
  const ctx = () => window.MAApp.ctx();
  function open() {
    const C = ctx(), X = window.MAProfileExtra, F = window.MAFicheMag; if (!C.user) { C.requireLogin(); return; }
    const p = C.profile || {}, now = X.color(C.user.uid), ban = C.safeUrl(p.carPhoto) || "";
    let kind = now ? (now.b ? "two" : "one") : "auto", s = Object.assign({ a: "#0b6477", b: "#3a3fa8", dir: 125, ban: false }, now ? { a: now.a, b: now.b || "#3a3fa8", dir: now.dir, ban: now.ban } : {});
    const w = window.MAShop.pop(T("Couleur de ma page"), `<h2>${T("Couleur de ma page")}</h2><div class="pcl">
      <div class="pcl-v"><div class="pcl-c"><i></i></div><img src="${esc(C.safeUrl(p.avatar) || window.MA.FALLBACK_AVATAR || "")}" alt="" data-fallback="avatar"><div class="pcl-l"><span>${T("Aperçu")}</span><b data-no-i18n>12</b></div></div>
      <div class="pcl-s" role="group" aria-label="${T("Style")}">${[["auto", "Automatique"], ["one", "Unie"], ["two", "Dégradé"]].map((x) => `<button type="button" data-kd="${x[0]}">${T(x[1])}</button>`).join("")}</div>
      <p class="tb-s" data-z="auto">${T("La page prend les couleurs de ta bannière.")}</p>
      <div data-z="one"><h3>${T("Couleur")}</h3><div class="pcl-g">${ONE.map((c) => `<button type="button" data-one="${c}" style="--k:${c}" aria-label="${T("Couleur")} ${c}"></button>`).join("")}<label class="ot" title="${T("Autre couleur")}"><input type="color" data-in="a" aria-label="${T("Autre couleur")}"></label></div></div>
      <div data-z="two"><h3>${T("Dégradé")}</h3><div class="pcl-g">${TWO.map((c) => `<button type="button" data-two="${c.join(",")}" style="--k:linear-gradient(125deg, ${c[0]}, ${c[1]})" aria-label="${T("Dégradé")} ${c.join(" ")}"></button>`).join("")}</div>
        <div class="pcl-2"><label data-lb="a">${T("Départ")}<input type="color" data-in="a" aria-label="${T("Départ")}"></label><label data-lb="b">${T("Arrivée")}<input type="color" data-in="b" aria-label="${T("Arrivée")}"></label></div>
        <div class="pcl-d" role="group" aria-label="${T("Sens du dégradé")}">${DIR.map((d) => `<button type="button" data-dr="${d[0]}" aria-label="${T(d[1])}" title="${T(d[1])}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d[2]}"/></svg></button>`).join("")}</div></div>
      <label class="pcl-t" data-z="one two"><input type="checkbox" data-ban>${T("Remplacer la photo de bannière par la couleur")}</label>
      <button type="button" class="cta-btn fill-btn w-100" data-ok>${T("Enregistrer")}</button></div>`, "pcl-pop"), box = w.querySelector(".pcl"), view = w.querySelector(".pcl-v"), cov = w.querySelector(".pcl-c");
    const val = () => (kind === "auto" ? null : { a: s.a, b: kind === "two" ? s.b : "", dir: s.dir, ban: s.ban });
    function paint() {
      box.querySelectorAll("[data-z]").forEach((z) => { z.hidden = !z.dataset.z.split(" ").includes(kind); });
      const on = (q, f) => box.querySelectorAll(q).forEach((b) => b.setAttribute("aria-pressed", String(!!f(b)))); on("[data-kd]", (b) => b.dataset.kd === kind); on("[data-one]", (b) => b.dataset.one === s.a); on("[data-two]", (b) => b.dataset.two === s.a + "," + s.b); on("[data-dr]", (b) => Number(b.dataset.dr) === s.dir);
      box.querySelectorAll("[data-in]").forEach((i) => { i.value = s[i.dataset.in]; }); box.querySelectorAll("[data-lb]").forEach((l) => l.style.setProperty("--k", s[l.dataset.lb])); box.querySelector("[data-ban]").checked = s.ban;
      const v = val(), pg = document.getElementById("public-profile-modal"), cs = getComputedStyle(pg); if (v) F.paint(view, F.custom(v)); else { view.className = "pcl-v"; view.removeAttribute("style"); [["--fv-q", "var(--accent)"], ["--fv-p", "color-mix(in srgb, var(--accent) 80%, #000)"], ["--fv-o", "var(--on-accent, #fff)"], ["--fv-c", "var(--accent)"], ["--fv-g", "var(--accent)"], ["--fv-gp", "var(--accent)"]].forEach((x) => view.style.setProperty(x[0], x[1])); const l = cs.getPropertyValue("--fv-l"); if (l && !now) { [["--fv-q", "--fv-l"], ["--fv-p", "--fv-p"], ["--fv-c", "--fv-c"], ["--fv-g", "--fv-g"]].forEach((x) => view.style.setProperty(x[0], cs.getPropertyValue(x[1]))); view.style.setProperty("--fv-o", "#fff"); } }
      cov.classList.toggle("grad", !!(v && (v.ban || !ban)) || !ban); cov.firstElementChild.style.backgroundImage = ban ? `url("${ban}")` : "";
    }
    box.addEventListener("click", async (e) => {
      const g = (a) => e.target.closest(`[data-${a}]`), k = g("kd"), o = g("one"), t = g("two"), d = g("dr"), ok = g("ok");
      if (k) kind = k.dataset.kd; else if (o) s.a = o.dataset.one; else if (t) [s.a, s.b] = t.dataset.two.split(","); else if (d) s.dir = Number(d.dataset.dr);
      else if (ok) {
        window.MA.busy(ok, true); try { await X.saveColor(val()); w.close(); C.toast(T("Couleur enregistrée."), "ok"); } catch (x) { window.MA.busy(ok, false); C.toast(T("Enregistrement impossible") + " : " + (x.code || x.message), "err"); } return;
      } else return; paint();
    });
    box.addEventListener("input", (e) => { const i = e.target.dataset.in; if (i) { s[i] = e.target.value; paint(); } else if ("ban" in e.target.dataset) { s.ban = e.target.checked; paint(); } });
    paint();
  }
  window.MA.pageColor = { open };
})();
