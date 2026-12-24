/** MOTORAUTO — chat, affichage d'un message (texte, photo, vocal, voiture, carte, échange, bataille, réactions). Rien n'est lu ni écrit ici. */
(function () {
  "use strict";
  const K = window.MATalkKit, MA = window.MA, esc = MA.esc, T = K.T, url = (u) => MA.safeUrl(u, { allowData: true });
  const ic = (d, w) => `<svg viewBox="0 0 24 24" width="${w || 22}" height="${w || 22}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  K.ic = {
    back: ic('<path d="M15 5l-7 7 7 7"/>'), search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>'), close: ic('<path d="M6 6l12 12M18 6L6 18"/>', 18), down: ic('<path d="M6 9l6 6 6-6"/>'), plus: ic('<path d="M12 5v14M5 12h14"/>'),
    photo: ic('<rect x="3" y="4" width="18" height="16" rx="4"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l5-4 4 3 3-2.500 4 3.500"/>'), smile: ic('<circle cx="12" cy="12" r="9"/><path d="M8.500 14.500s1.200 2 3.500 2 3.500-2 3.500-2M9 9.500h.01M15 9.500h.01"/>'), mic: ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'),
    send: ic('<path d="M12 19V5M6 11l6-6 6 6"/>'), reply: ic('<path d="M10 7L4 12.500 10 18M4.500 12.500H14a6 6 0 0 1 6 6"/>', 20), copy: ic('<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', 20), flag: ic('<path d="M5 21V4M5 4.500h12l-2 4 2 4H5"/>', 20), block: ic('<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>', 20), trash: ic('<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>', 20), pin: ic('<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>', 20), more: ic('<path d="M5 12h.01M12 12h.01M19 12h.01"/>', 20), user: ic('<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c0-3.800 3.300-6.500 7.500-6.500s7.500 2.700 7.500 6.500"/>', 20), bolt: ic('<path d="M13 3L5 13.500h6L10 21l8-10.500h-6z"/>'), play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.500v13l11-6.500z" fill="currentColor"/></svg>', pause: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" fill="currentColor"/></svg>'
  };
  // pastilles du salon général (globe) et des clubs (blason) : mêmes dessins que l'ancienne liste, couleurs du thème
  K.art = {
    global: '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><circle cx="24" cy="24" r="14.500"/><path d="M9.500 24h29M24 9.500c5 4 7 9 7 14.500s-2 10.500-7 14.500c-5-4-7-9-7-14.500s2-10.500 7-14.500zM12.500 16.500h23M12.500 31.500h23"/></g></svg>',
    club: '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"><path d="M12 13h24v11c0 7.500-5 12-12 15-7-3-12-7.500-12-15z"/><path d="M24 13v26M12 25h24" /></g></svg>',
    channel: '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M20.500 12l-4 24M31.500 12l-4 24M12.500 19.500h24M11.500 28.500h24"/></g></svg>'
  };
  const linkify = (t) => esc(t).replace(/ ([?!;:»])/g, "\u00a0$1").replace(/https?:\/\/[^\s<]+/g, (u) => { const m = /[.,;:!?)]+$/.exec(u), tail = m ? m[0] : "", x = tail ? u.slice(0, -tail.length) : u; return `<a href="${x}" target="_blank" rel="noopener noreferrer">${x}</a>${tail}`; });
  const onlyEmoji = (t) => t.length <= 14 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\s)+$/u.test(t) && !/[0-9#*]/.test(t);
  const sec = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
  K.sec = sec;

  function attach(m, peer) {
    if (m.battleId) return `<button type="button" class="tk-card" data-tk="battle" data-id="${esc(m.battleId)}"><span><small>${T("Bataille de cartes")}</small><b>${T("Répondre à l'invitation")}</b></span></button>`;
    if (m.tradeId) return trade(m);
    if (m.share && m.share.k === "pack") {   // résultat d'un pack : les cartes en éventail, toutes les cartes au toucher (js/chat/tk-main.js)
      const ids = String(m.share.i || "").split(",").filter(Boolean).slice(0, 12), P = window.MAPosts; if (!ids.length || !P) return "";
      return `<button type="button" class="tk-pack" data-tk="pack" data-cards="${esc(ids.join(","))}" data-name="${esc(m.share.x || "Pack")}"><span class="tk-fan n${Math.min(3, ids.length)}">${ids.slice(0, 3).map((c) => `<i>${P.cardEl(c)}</i>`).join("")}</span><span><small>${T("Pack ouvert")}</small><b data-no-i18n>${esc(m.share.x || "Pack")}</b><em>${ids.length} ${T(ids.length > 1 ? "cartes" : "carte")}</em></span></button>`;
    }
    if (m.share && /^[0-9]{13}_[a-z0-9]{8}$/.test(String(m.share.id || ""))) {   // post ou story partagés
      const s = m.share, st = s.k === "story", re = st && !!m.text && !!peer && s.n === (m.uid === K.me() ? peer : K.myName()),   // réponse depuis la story elle-même
         im = url(s.i), who = `${im ? `<img src="${esc(im)}" alt="" loading="lazy" decoding="async" data-gone>` : ""}<span><small>${T(!st ? "Post" : re ? (m.uid === K.me() ? "Réponse à sa story" : "Réponse à ta story") : "Story")}</small><b data-no-i18n>${esc(s.n || "Pilote")}</b>${s.x ? `<em data-no-i18n>${esc(s.x)}</em>` : ""}</span>`;
      return st ? `<button type="button" class="tk-card share" data-ps-open="${esc(s.id)}">${who}</button>` : `<a class="tk-card share" href="#/post/${esc(s.id)}">${who}</a>`;
    }
    if (!m.carId) return "";
    const img = url(m.carImage), card = !!m.cardRarity;
    return `<a class="tk-card" href="${card ? "index.html?carte=" + encodeURIComponent(m.carId) + "#/jouer/collection" : "#/voiture/" + encodeURIComponent(m.carId)}">${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async" data-fallback="car">` : ""}<span><small>${card ? T("Carte") + " · " + esc(m.cardRarity) : T("Fiche véhicule")}</small><b data-no-i18n>${esc(m.carName || m.carId)}</b></span></a>`;
  }
  const TRADE = { open: "En attente de réponse", accepted: "Échange réalisé", declined: "Refusé", cancelled: "Annulé" };
  function trade(m) {
    const st = m.tradeStatus || "open", mine = m.uid === K.me(), id = esc(m.tradeId);
    return `<div class="tk-trade" data-st="${esc(st)}"><header><b>${T("Proposition d'échange")}</b><small>${esc(T(TRADE[st] || st))}</small></header>
      <div class="tk-swap"><span><small>${T(mine ? "Tu donnes" : "Tu reçois")}</small><b data-no-i18n>${esc(m.tradeGiveName || "—")}</b></span><i aria-hidden="true">⇄</i><span><small>${T(mine ? "Tu reçois" : "Tu donnes")}</small><b data-no-i18n>${esc(m.tradeWantName || "—")}</b></span></div>
      ${m.tradeNote ? `<p data-no-i18n>« ${esc(m.tradeNote)} »</p>` : ""}${st !== "open" ? "" : mine ? `<div class="tk-acts"><button type="button" data-tk="trade" data-do="cancel" data-id="${id}">${T("Annuler ma proposition")}</button></div>` : `<div class="tk-acts"><button type="button" class="on" data-tk="trade" data-do="yes" data-id="${id}">${T("Accepter")}</button><button type="button" data-tk="trade" data-do="no" data-id="${id}">${T("Refuser")}</button></div>`}</div>`;
  }
  const voice = (m) => { const u = url(m.audioUrl); return u ? `<div class="tk-voice" data-src="${esc(u)}" data-ms="${Number(m.audioMs) || 0}"><button type="button" data-tk="voice" aria-label="${T("Écouter le message vocal")}">${K.ic.play}</button><span class="tk-wave" aria-hidden="true"><i></i></span><small>${sec(Number(m.audioMs) || 0)}</small></div>` : ""; };
  const photo = (src, cls, id) => `<button type="button" class="tk-photo ${cls || ""}" ${id ? `data-tk="photo" data-src="${esc(src)}"` : "disabled"} aria-label="${T("Voir la photo en grand")}"><img src="${esc((id && K.localImg.get(src)) || src)}" alt="" decoding="async"></button>`;
  const quote = (q) => `<button type="button" class="tk-quote" data-tk="quote" data-uid="${esc(q.uid)}" data-q="${esc(q.text)}"><b data-no-i18n>${esc(q.pilot)}</b><span data-no-i18n>${esc(q.text)}</span></button>`;

  /** o : { first, last } place dans la série de messages d'un même pilote ; group : salon (noms et photos affichés) */
  K.msgHtml = (m, o, group) => {
    const mine = m.uid === K.me(), t = K.time(K.at(m)), img = url(m.mediaUrl), txt = m.text && !m.tradeId ? String(m.text) : "", big = txt && !img && !m.replyTo && onlyEmoji(txt);
    const rx = Object.entries(m.reactions || {}).filter(([, u]) => Array.isArray(u) && u.length), meta = `<time>${t}${mine && m.wait ? '<i class="tk-wait"></i>' : ""}</time>`;
    return `<article class="tk-m ${mine ? "me" : "them"}${o.first ? " first" : ""}${o.last ? " last" : ""}${group && !mine ? " g" : ""}" data-id="${esc(m.id)}">
      ${group && !mine ? (o.last ? `<img class="tk-av" src="${esc(K.avatar(m.uid, m.avatar))}" alt="" loading="lazy" decoding="async" data-fallback="avatar" data-uid="${esc(m.uid)}" data-tk="pilot">` : "<i></i>") : ""}
      <div class="tk-c">${group && !mine && o.first ? `<header><button type="button" class="msg-author" data-no-i18n data-tk="pilot" data-uid="${esc(m.uid)}">${esc(m.pilot || "Pilote")}</button>${MA.admins.tag(m.uid)}${window.MATitles ? window.MATitles.slot(m.uid) : ""}</header>` : ""}
        <div class="tk-b${img ? " pic" : ""}${img && !txt && !m.replyTo ? " bare" : ""}${big ? " big" : ""}">${m.replyTo ? quote(m.replyTo) : ""}${img ? photo(img, "", 1) : ""}${attach(m, group ? "" : o.peer)}${voice(m)}${txt ? `<p class="tk-txt" data-no-i18n>${linkify(txt)}&#8203;</p>` : ""}${meta}</div>
        ${rx.length ? `<div class="tk-rx">${rx.map(([e, u]) => `<button type="button" class="${u.includes(K.me()) ? "on" : ""}" data-tk="react" data-emo="${esc(e)}" aria-label="${esc(e)} ${u.length}">${esc(e)}<span>${u.length}</span></button>`).join("")}</div>` : ""}</div>
      <button type="button" class="tk-dots" data-tk="menu" aria-label="${T("Actions sur le message")}">${K.ic.more}</button></article>`;
  };
  /** « en train d'écrire » : trois points, avec le nom dans un salon */
  K.typeHtml = (names, group) => `<div class="tk-type" role="status"><span class="tk-dots3" aria-hidden="true"><i></i><i></i><i></i></span>${group ? `<small><span data-no-i18n>${names.slice(0, 2).map(esc).join(", ")}</span> ${T(names.length > 1 ? "écrivent…" : "écrit…")}</small>` : `<span class="sr-only">${T("écrit…")}</span>`}</div>`;
  K.upHtml = (u) => `<article class="tk-m me first last up" data-up="${esc(u.id)}"><div class="tk-c"><div class="tk-b pic${u.text ? "" : " bare"}">${photo(u.url, "wait")}<span class="tk-prog" style="--p:${Math.round(u.p * 100)}"></span>${u.text ? `<p class="tk-txt" data-no-i18n>${linkify(u.text)}</p>` : ""}</div></div></article>`;
  K.skeleton = () => `<div class="tk-skel" aria-busy="true" aria-label="${T("Chargement des messages")}">${[62, 40, 70, 34, 54, 46].map((w, i) => `<i class="${i % 3 === 1 ? "r" : ""}" style="width:${w}%;height:${i % 2 ? 44 : 60}px"></i>`).join("")}</div>`;
})();
