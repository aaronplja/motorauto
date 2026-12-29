/**
 * MOTORAUTO — partager un post, une story ou le résultat d'un pack : copier le lien, envoyer en privé ou dans un canal (plusieurs à la fois), ou passer par une autre application.
 *   MAShareSheet.open({ kind: "post" | "story" | "pack" | "car", id, name, text, img, cards, share })   share : ce qui sera posé dans une story (js/social/story-share.js) ; pack : dans le chat seulement, les cartes (identifiants) voyagent dans « i »
 * Dans le chat, le message porte share = { k, id, n, x, i } ; il s'affiche comme une carte à toucher (js/chat/tk-view.js).
 */
(function () {
  "use strict";
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => C.esc(String(s == null ? "" : s));
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const BUB = '<path d="M20.500 11.800a8 8 0 0 1-8.500 7.700 9 9 0 0 1-3.300-.6L4 20.500l1.300-4A7.300 7.300 0 0 1 3.500 11.800 8 8 0 0 1 12 4a8 8 0 0 1 8.500 7.800z"/>';
  const e = encodeURIComponent;
  /** dessins neutres (pas les logos des marques) + nom écrit dessous */
  const APPS = [
    ["wa", "WhatsApp", "#1f9d55", BUB, (u, t) => "https://wa.me/?text=" + e(t + "\n" + u)],
    ["sms", "SMS", "#2f7de1", '<rect x="3.500" y="5" width="17" height="12.500" rx="4"/><path d="M8 17.500V21l4-3.500M8 11.200h.01M12 11.200h.01M16 11.200h.01"/>', (u, t) => "sms:?&body=" + e(t + "\n" + u)],
    ["mail", "E-mail", "#6b5bd2", '<rect x="3" y="5.500" width="18" height="13" rx="3"/><path d="M4 7.500l8 6 8-6"/>', (u, t) => "mailto:?subject=" + e(t) + "&body=" + e(t + "\n" + u)],
    ["tg", "Telegram", "#2795c9", '<path d="M21 3L10.500 13.500M21 3l-6.500 18-4-7.500L3 9.500z"/>', (u, t) => "https://t.me/share/url?url=" + e(u) + "&text=" + e(t)],
    ["fb", "Facebook", "#3b62b5", '<circle cx="9" cy="9" r="3.200"/><path d="M3 19c.4-3.400 2.800-5.200 6-5.200s5.600 1.800 6 5.200M16 6.200a3 3 0 0 1 0 5.700M18 14.300c1.800.7 2.800 2.300 3 4.700"/>', (u) => "https://www.facebook.com/sharer/sharer.php?u=" + e(u)],
    ["x", "X", "#4a4f55", '<path d="M5 5l14 14M19 5L5 19"/>', (u, t) => "https://twitter.com/intent/tweet?url=" + e(u) + "&text=" + e(t)]
  ];
  const linkOf = (o) => location.origin + "/#/" + (o.kind === "story" ? "story/" : "post/") + encodeURIComponent(o.id);

  function open(o) {
    const thing = o.kind === "car", only = o.kind === "pack" || thing, url = only ? "" : linkOf(o), say = T(o.kind === "story" ? "La story de" : "Le post de") + " " + (o.name || "MOTORAUTO") + " " + T("sur MOTORAUTO"), picks = new Map(); let K = null, q = "", busy = false;
    const app = (k, l, c, ic, tag) => `<${tag || `button type="button"`} class="sh-a" data-sh-app="${k}"><i style="--c:${c}">${svg(ic)}</i><small>${l}</small></${tag ? "a" : "button"}>`;
    const L = window.MAPosts.sheet(T(only ? "Envoyer dans un chat" : "Partager"), `<div class="sh">
      ${thing ? `<div class="sh-it"><img src="${esc(C.safeUrl(o.img) || "")}" alt="" data-fallback="car"><span><b data-no-i18n>${esc(o.name)}</b>${o.sub ? `<small>${esc(T(o.sub))}</small>` : ""}</span></div>` : ""}${o.share && only ? `<button type="button" class="cta-btn btn-ghost w-100" data-sh-app="story">${T("Dans ma story")}</button>` : ""}${only ? "" : `<div class="sh-apps">${o.share ? app("story", T("Ma story"), "var(--accent)", '<circle cx="12" cy="12" r="8.500" stroke-dasharray="4.200 2.600"/><path d="M12 8.500v7M8.500 12h7"/>') : ""}${app("copy", T("Copier le lien"), "var(--accent)", '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>')}${APPS.map((a) => app(a[0], a[1], a[2], a[3], `a target="_blank" rel="noopener noreferrer" href="${esc(a[4](url, say))}"`)).join("")}${navigator.share ? app("more", T("Autres applis"), "#6d7378", '<path d="M12 15V4M8 7.500L12 3.500l4 4M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>') : ""}</div>`}
      ${C.user ? `${only ? "" : `<h3>${T("Envoyer dans le chat")}</h3>`}<input type="search" class="sh-q" placeholder="${T("Chercher un pilote ou un canal")}" aria-label="${T("Chercher un pilote ou un canal")}" autocomplete="off"><div class="sh-list" aria-live="polite"><span class="ma-load" aria-hidden="true"></span></div>` : ""}</div>
      ${C.user ? `<div class="sh-foot"${only ? "" : " hidden"}><input type="text" class="sh-note" maxlength="300" placeholder="${T("Ajouter un message…")}" aria-label="${T("Ajouter un message…")}" autocomplete="off"><button type="button" class="cta-btn fill-btn" data-sh-send${only ? " disabled" : ""}>${T("Envoyer")}</button></div>` : ""}`, "sh-sheet");
    const $ = (s) => L.querySelector(s), key = (c) => c.type + ":" + c.id;
    function rows() {
      const n = C.normalize(q.trim()), ok = (x) => !n || C.normalize(x).includes(n), out = [], had = new Set(), add = (c, name, sub, pic) => { const k = key(c); if (had.has(k) || !ok(name)) return; had.add(k); out.push({ c, k, name, sub, pic }); };
      const dm = (id, name) => add({ type: "private", id }, name, T("Message privé"), `<img src="${esc(K.avatar(id))}" alt="" loading="lazy" data-fallback="avatar">`), art = (t) => `<i>${K.art[t]}</i>`;
      const conv = Array.from(K.convs.values()).filter((v) => !K.blocked(v.other)).sort((a, b) => b.lastAt - a.lastAt); conv.slice(0, n ? 200 : 6).forEach((v) => dm(v.other, K.name({ type: "private", id: v.other })));
      add({ type: "global", id: "global" }, T("Salon général"), T("Tous les pilotes"), art("global")); K.clubs.forEach((k) => add({ type: "club", id: k.id }, k.name, T("Salon du club"), art("club"))); C.MA.unread.channels().forEach((x) => add({ type: "channel", id: x.id }, x.name, T("Canal thématique"), art("channel")));
      conv.slice(6).forEach((v) => dm(v.other, K.name({ type: "private", id: v.other }))); K.people().forEach((p) => dm(p.id, p.username));
      return out.slice(0, 60);
    }
    function draw() {
      if (!L.isConnected || !K) return; const l = rows();
      $(".sh-list").innerHTML = l.map((x) => { const on = picks.has(x.k); return `<button type="button" class="sh-r${on ? " on" : ""}" aria-pressed="${on}" data-sh-to="${esc(x.k)}">${x.pic}<span><b data-no-i18n>${esc(x.name)}</b><small>${esc(x.sub)}</small></span><em aria-hidden="true"></em></button>`; }).join("") || `<p class="sh-none">${T("Aucun résultat.")}</p>`;
      l.forEach((x) => { const b = Array.from(L.querySelectorAll("[data-sh-to]")).find((y) => y.dataset.shTo === x.k); if (b) b.__c = x.c; });
      $(".sh-foot").hidden = !only && !picks.size; if (!busy) $("[data-sh-send]").disabled = !picks.size; $("[data-sh-send]").textContent = T("Envoyer") + (picks.size > 1 ? " (" + picks.size + ")" : "");
    }
    const counted = () => { if (o.kind === "post") window.MAPosts.shared(o.id); };
    async function send() {
      if (busy || !picks.size) return; if (C.MA.mute && C.MA.mute.active && C.MA.mute.active()) { C.toast(C.MA.mute.message(), "err"); return; }
      busy = true; const b = $("[data-sh-send]"); b.disabled = true; b.textContent = T("Envoi…");
      const share = thing ? null : { k: o.kind, id: o.id, n: String(o.name || "").slice(0, 40), x: String(o.text || "").replace(/\s+/g, " ").slice(0, 120), i: only ? o.cards.slice(0, 12).join(",").slice(0, 800) : String(o.img || "").slice(0, 800) }, text = $(".sh-note").value.trim().slice(0, 300);
      const r = await Promise.all(Array.from(picks.entries()).map(([k, c]) => K.room(c).send(thing ? Object.assign({ text }, o.msg) : { text, share }).then(() => { picks.delete(k); return true; }, () => false))), bad = r.filter((x) => !x).length; if (bad < r.length) counted();
      busy = false; if (!bad) { if (L.isConnected) window.MAPosts.closeSheet(); C.toast(T(r.length > 1 ? "Envoyé dans tes conversations." : "Envoyé dans la conversation."), "ok"); return; }
      C.toast(T("Message non envoyé."), "err"); b.disabled = false; draw();
    }
    L.addEventListener("click", async (ev) => {
      const t = ev.target, a = t.closest("[data-sh-app]"), to = t.closest("[data-sh-to]");
      if (a && a.dataset.shApp === "story") { counted(); window.MAStoryShare.start(o.share); }
      else if (a && a.dataset.shApp === "copy") { try { await navigator.clipboard.writeText(url); counted(); C.toast(T("Lien copié."), "ok"); window.MAPosts.closeSheet(); } catch (_) { C.toast(url, "ok"); } }
      else if (a && a.dataset.shApp === "more") { try { await navigator.share({ title: say, text: say, url }); counted(); window.MAPosts.closeSheet(); } catch (_) { /* annulé */ } }
      else if (a) counted();
      else if (to) { const k = to.dataset.shTo; if (picks.has(k)) picks.delete(k); else if (picks.size < 10) picks.set(k, to.__c); else C.toast(T("10 conversations maximum à la fois."), "err"); draw(); }
      else if (t.closest("[data-sh-send]")) send();
    });
    // clavier du téléphone : la fenêtre se cale dans la partie visible, le message et « Envoyer » restent au-dessus des touches
    const vv = window.visualViewport, fit = () => { if (!L.isConnected) { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); return; } const kb = window.innerHeight - vv.height > 120; L.classList.toggle("sh-kb", kb); L.style.setProperty("--vh", Math.round(vv.height) + "px"); L.style.setProperty("--vt", Math.round(vv.offsetTop) + "px"); };
    if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
    if (!C.user) return;
    $(".sh-q").addEventListener("input", (ev) => { q = ev.target.value; if (K) K.allPilots(); draw(); });
    (window.MALazy ? window.MALazy.load("chat") : Promise.resolve()).then(() => { K = window.MATalkKit; if (!K || !K.C) { if (L.isConnected) $(".sh-list").innerHTML = `<p class="sh-none">${T("Chargement impossible : vérifie ta connexion.")}</p>`; return; } K.when("lists", draw); K.when("people", draw); K.allPilots(); draw(); });
  }
  window.MA.register("ShareSheet", { open });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    // vignette d'une story effacée : on retire l'image, la carte reste lisible
    document.addEventListener("error", (ev) => { const i = ev.target; if (i && i.dataset && "gone" in i.dataset) i.remove(); }, true);
  });
})();
