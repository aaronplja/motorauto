/**
 * MOTORAUTO — suivi des erreurs du navigateur.
 *   client_errors/{empreinte}  { msg, src, page, ua, kind, n, last, done?, doneN? }
 * Chaque visiteur envoie au plus quelques erreurs distinctes par session (une écriture +1 par erreur). L'administrateur les lit dans
 * Administration › Erreurs, les marque « résolues » (elles reviennent si elles se reproduisent) ou les supprime.
 */
(function () {
  "use strict";
  const MAX = 10, sentIds = new Set(), pending = [];
  let C = null;
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const IGNORE = /ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:|safari-extension:|Non-Error promise rejection|Load failed$|NetworkError when attempting|The operation is insecure/i;
  const clip = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").slice(0, n);
  function shape(kind, err, extra) {
    const msg = clip(err && err.message ? err.message : err, 200), stack = String((err && err.stack) || ""), m = (extra && extra.src) || ((stack.match(/(?:\/|\()([\w.\-]+\.js)(?:\?[^:\s)]*)?:(\d+)(?::\d+)?\)?/) || []).slice(1, 3).join(":") || "");
    if (!msg || IGNORE.test(msg) || IGNORE.test(stack.slice(0, 300))) return null;
    return { kind: clip(kind, 24), msg, src: clip(m, 80), page: clip((location.hash || "#/").slice(0, 60), 60), ua: clip((navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/[\d.]+/) || [""])[0] + " " + ((/Mobile|Android|iPhone/.test(navigator.userAgent)) ? "mobile" : "bureau"), 60) };
  }
  function send(e) {
    const id = hash(e.kind + "|" + e.msg + "|" + e.src);
    if (sentIds.has(id) || sentIds.size >= MAX) return;
    sentIds.add(id);
    if (!C || !C.db) { pending.push(e); sentIds.delete(id); return; }
    C.db.collection("client_errors").doc(id).set(Object.assign({}, e, { n: C.FieldValue.increment(1), last: C.FieldValue.serverTimestamp() }), { merge: true }).catch(() => {});
  }
  function report(kind, err, extra) { try { const e = shape(kind, err, extra); if (e) send(e); } catch (_) { /* ne jamais casser le site à cause du suivi */ } }
  window.addEventListener("error", (ev) => { if (ev.error || ev.message) report("js", ev.error || ev.message, { src: ev.filename ? String(ev.filename).split("/").pop().split("?")[0] + ":" + (ev.lineno || 0) : "" }); });
  // UX-203 : une action de l'utilisateur qui échoue sans message dédié affiche un message unique « Action impossible, réessaie. »
  let lastGesture = 0, lastToast = 0;
  ["click", "submit", "keydown"].forEach((t) => document.addEventListener(t, () => { lastGesture = Date.now(); }, { capture: true, passive: true }));
  function userFacing(err) {
    try {
      const now = Date.now(); if (now - lastGesture > 3000 || now - lastToast < 10000) return;
      const msg = String((err && err.message) || err || ""); if (!msg || IGNORE.test(msg) || /aborted|cancel/i.test(msg)) return;
      lastToast = now; if (window.MA && window.MA.toast) window.MA.toast(navigator.onLine === false ? "Hors connexion : réessaie au retour du réseau." : "Action impossible, réessaie.", "err");
    } catch (_) { /* ne jamais casser le site à cause du suivi */ }
  }
  window.addEventListener("unhandledrejection", (ev) => { report("promesse", ev.reason); userFacing(ev.reason); });
  window.MAErrors = { report };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    pending.splice(0).forEach(send);
  });
})();
