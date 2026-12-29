/**
 * MOTORAUTO — Échanges (#/jouer/echanges) : Pilotes, Marché, Souhaits, Mes échanges.
 * Ce fichier tient les données communes, les onglets, la fenêtre de proposition et les propositions reçues ou envoyées ;
 * le marché est dans exchange-market.js, les souhaits dans exchange-wish.js.
 * Aucune carte ne bouge ici : tout passe par le serveur (proposeTrade, respondTrade, cancelTrade, marketList, marketBuy, marketCancel).
 *   trades/{id}         { fromUid, fromName, toUid, toName, give, want, message, status: open|accepted|declined|cancelled }
 *   card_listings/{id}  { uid, name, cardId, label, rar, price, status: open|sold|cancelled }
 *   wishlists/{uid}     { ids }        collections_public/{uid}  { owned }
 */
(function () {
  "use strict";
  const G = window.MAGameCore, MC = () => window.MACards, MAX_OPEN = 5, MAX_LOT = 5, WISH_MAX = 40, FRESH = 60000;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  let C = null, tab = "", seq = 0, win = null, winBack = null, pending = null;
  const D = { trades: [], others: [], users: new Map(), wishes: new Map(), at: 0, ready: false, err: "" };   // données partagées par les quatre onglets
  const esc = (s) => C.esc(s), tsMs = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0), $ = (id) => document.getElementById(id);
  const RC = { common: "#64748b", rare: "#1d63d8", epic: "#7c2fd0", legendary: "#e08a00", shiny: "#00a3ad", mythic: "#8c1535" };
  const IC = (n) => (window.MAEmoji ? window.MAEmoji.icon(n) : "");   // dessins communs : js/emoji-icons.js
  const I = { pilots: IC("people"), market: IC("cart"), wish: IC("star_o"), mine: IC("refresh"), x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>' };
  const ico = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;

  // ------------------------------------------------------------------ cartes
  const card = (id) => MC().cardObj(id), rar = (id) => { const c = card(id); return c ? MC().rarityOf(c) : "common"; }, rank = (id) => G.ORDER.indexOf(rar(id));
  const nameOf = (id) => { const c = card(id); return c ? String(c.model || id).replace(/\s*\(.*$/, "") : T("Carte retirée"); };
  const text = (id) => { const c = card(id); return c ? `${c.brand || ""} ${c.model || ""}` : ""; };
  const face = (id) => { const c = card(id); return c ? MC().cardHtml(c, { cls: "tcg-mini" }) : `<span class="x-gone">${T("Carte retirée")}</span>`; };
  const owned = () => (MC().mine() || {}).owned || {}, has = (id) => owned()[id] || 0;
  /** mes doublons qui peuvent partir : au moins deux exemplaires, non verrouillés ; les plus rares d'abord */
  const spares = () => Object.keys(owned()).filter((id) => owned()[id] > 1 && card(id) && !G.isLocked(MC().mine(), id)).sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
  const myWishes = () => MC().myWish().filter((id) => card(id));
  const user = (uid) => D.users.get(uid) || {}, who = (uid, fb) => user(uid).username || fb || T("Pilote");
  const openMine = () => D.trades.filter((t) => t.status === "open" && t.fromUid === C.user.uid), incoming = () => D.trades.filter((t) => t.status === "open" && t.toUid === (C.user || {}).uid);
  const plural = (n, a, b) => `${n} ${T(n > 1 ? b : a)}`;
  const mark = (id) => (has(id) ? `<em class="x-own">${T("Tu l'as")} ×${has(id)}</em>` : `<em class="x-own new">${T("Nouvelle pour toi")}</em>`);

  // ------------------------------------------------------------------ chargement
  async function load(force) {
    const uid = C.user.uid, me = ++seq;
    const mine = (f) => C.db.collection("trades").where(f, "==", uid).limit(60).get().then((s) => s.docs.map((d) => Object.assign({ id: d.id }, d.data())));
    const all = (n) => C.db.collection(n).limit(400).get();
    const old = force || Date.now() - D.at > FRESH;
    const [, , , a, b, us, cs, ws] = await Promise.all([MC().load(force), MC().loadSpecials(), MC().loadRarOv().catch(() => {}), mine("toUid"), mine("fromUid"), old ? all("users") : null, old ? all("collections_public") : null, old ? all("wishlists").catch(() => null) : null]);
    if (me !== seq || !C.user || C.user.uid !== uid) return false;   // une demande plus récente est partie, ou le compte a changé
    D.trades = a.concat(b).sort((x, y) => tsMs(y.updatedAt || y.createdAt) - tsMs(x.updatedAt || x.createdAt));
    if (old) {
      D.users = new Map(); us.forEach((d) => D.users.set(d.id, d.data()));
      D.wishes = new Map(); if (ws) ws.forEach((d) => D.wishes.set(d.id, d.data().ids || []));
      D.others = []; cs.forEach((d) => { if (d.id === uid || !D.users.has(d.id)) return; const o = d.data().owned || {}; D.others.push({ uid: d.id, owned: o, dups: Object.keys(o).filter((k) => o[k] > 1 && card(k)) }); });
      D.at = Date.now();
    }
    D.ready = true; D.err = ""; return true;
  }
  /** ce qui est possible avec un pilote, dans les deux sens */
  function matchOf(o) {
    const mine = spares(), wl = new Set(D.wishes.get(o.uid) || []), my = new Set(myWishes());
    const want = o.dups.filter((id) => !has(id)).sort((a, b) => my.has(b) - my.has(a) || rank(a) - rank(b)), give = mine.slice().sort((a, b) => wl.has(b) - wl.has(a) || rank(a) - rank(b));
    return { o, uid: o.uid, give, want, asks: give.filter((id) => wl.has(id) && !(o.owned[id] > 0)), has: want.filter((id) => my.has(id)) };
  }
  /** proposition toute prête : ce qu'il cherche contre ce que je cherche, sinon deux cartes de rareté proche */
  function suggest(m) {
    const want = m.has[0] || m.want[0]; if (!want || !m.give.length) return null;
    const near = m.give.slice().sort((a, b) => Math.abs(rank(a) - rank(want)) - Math.abs(rank(b) - rank(want)) || has(b) - has(a))[0];
    return { give: m.asks[0] || near, want };
  }

  // ------------------------------------------------------------------ fenêtre au centre (une seule à la fois)
  function popup(kind, label, html, onClick) {
    closeWin(); winBack = document.activeElement;
    win = document.createElement("div"); win.className = "dc-pop x-pop"; win.dataset.kind = kind;
    win.innerHTML = `<div class="x-win" role="dialog" aria-modal="true" aria-label="${esc(label)}"><button type="button" class="dc-x" data-x-close aria-label="${T("Fermer")}">${ico("x")}</button>${html}</div>`;
    document.body.appendChild(win); document.documentElement.classList.add("fx-lock");
    win.addEventListener("click", (e) => { if (win && win.dataset.busy) return; if (e.target === win || e.target.closest("[data-x-close]")) { closeWin(); return; } if (onClick) onClick(e); });
    win.querySelector(".dc-x").focus({ preventScroll: true }); return win;
  }
  function closeWin() { if (!win) return; win.remove(); win = null; document.documentElement.classList.remove("fx-lock"); if (winBack && winBack.isConnected) winBack.focus({ preventScroll: true }); winBack = null; }
  document.addEventListener("keydown", (e) => {
    if (!win || document.querySelector(".ma-confirm")) return;
    if (e.key === "Escape" && !win.dataset.busy) { e.stopPropagation(); e.preventDefault(); closeWin(); return; }
    if (e.key !== "Tab") return;
    const l = Array.from(win.querySelectorAll("a[href], button:not([disabled]), input")).filter((x) => x.offsetParent), a = l[0], z = l[l.length - 1]; if (!a) return;
    if (!win.contains(document.activeElement)) { e.preventDefault(); a.focus(); } else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }, true);
  window.addEventListener("hashchange", closeWin);
  /** action serveur : le bouton attend, une seule à la fois, puis tout est relu */
  let working = false;
  async function run(btn, wait, fn) {
    if (working) return null; working = true;
    const old = btn && btn.innerHTML; if (btn) { btn.disabled = true; btn.innerHTML = `<i class="x-spin" aria-hidden="true"></i><span>${T(wait)}</span>`; } if (win) win.dataset.busy = "1";
    let r = null, ko = null; try { r = await fn(); } catch (e) { ko = e; }
    if (win) delete win.dataset.busy;
    if (ko) { C.toast(ko.message || T("Action impossible pour l'instant."), "err"); if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
    working = false; return ko ? null : r || true;
  }
  async function refresh() { try { await load(true); } catch (_) { /* l'écran garde les données d'avant */ } document.dispatchEvent(new CustomEvent("ma:cards")); if (here()) paint(); }

  // ------------------------------------------------------------------ fenêtre « proposer un échange »
  function compose(uid, pre) {
    const o = D.others.find((x) => x.uid === uid);
    if (!o) { C.toast(T("Ce pilote n'a pas encore de doublon à échanger."), "err"); return; }
    const m = matchOf(o), s = suggest(m), p = pre || {}, left = Math.max(0, MAX_OPEN - openMine().length), max = Math.min(MAX_LOT, left);
    const ok = (l, id) => (id && l.includes(id) ? [id] : []), st = { side: "want", q: "", give: ok(m.give, p.give || (s && s.give)), want: ok(m.want, p.want || (s && s.want)) };
    if (!m.want.length || !m.give.length) { popup("none", T("Échange"), `<div class="x-empty"><b>${esc(who(uid))}</b><p>${!m.give.length ? T("Tu n'as aucun doublon à donner pour l'instant. Une carte devient un doublon dès que tu en possèdes deux exemplaires.") : T("Ses doublons sont des cartes que tu possèdes déjà.")}</p><button type="button" class="cta-btn fill-btn" data-x-close>${T("Fermer")}</button></div>`); return; }
    const asks = new Set(m.asks), my = new Set(m.has);
    const w = popup("compose", T("Proposer un échange"), `<header class="x-wh">${C.avatarImg(user(uid).avatar, "x-av")}<div><small>${T("Échange avec")}</small><h2 data-no-i18n>${esc(who(uid))}</h2></div></header>
      <div class="x-pairs" aria-live="polite"></div><div class="x-seg" role="tablist"><button type="button" role="tab" data-side="want">${T("Ses doublons")} <i>${m.want.length}</i></button><button type="button" role="tab" data-side="give">${T("Tes doublons")} <i>${m.give.length}</i></button></div>
      <label class="fx-search">${window.MAFilters.ico("lens")}<input type="search" placeholder="${T("Rechercher une carte…")}" aria-label="${T("Rechercher une carte")}" autocomplete="off"></label>
      <div class="x-pick"></div><footer><input type="text" class="x-msg" maxlength="140" placeholder="${T("Un petit mot (facultatif)")}" aria-label="${T("Message")}"><button type="button" class="cta-btn fill-btn" data-send></button></footer>`, async (e) => {
      const sd = e.target.closest("[data-side]"); if (sd) { st.side = sd.dataset.side; draw(true); return; }
      const c = e.target.closest("[data-id]");
      if (c) { const id = c.dataset.id, l = st[c.dataset.of || st.side], i = l.indexOf(id);
        if (i >= 0) l.splice(i, 1); else if (max === 1) l.splice(0, l.length, id); else if (l.length < max) l.push(id); else { C.toast(`${max} ${T("cartes au maximum de chaque côté.")}`, "err"); return; }
        draw(false); return; }
      const b = e.target.closest("[data-send]"); if (!b) return;
      const n = Math.min(st.give.length, st.want.length), msg = w.querySelector(".x-msg").value.trim(); if (!n || st.give.length !== st.want.length) return;
      const r = await run(b, "Envoi en cours…", async () => { let done = 0, why = ""; for (let i = 0; i < n; i++) { try { await window.MAGameAPI.call("proposeTrade", { toUid: uid, give: st.give[i], want: st.want[i], message: msg }); done++; } catch (ex) { why = ex.message; break; } } if (!done) throw new Error(why); return { done, why }; });
      if (!r) return;
      closeWin(); C.toast(r.done === n ? (n > 1 ? `${n} ${T("propositions envoyées.")}` : T("Proposition envoyée.")) : `${r.done} / ${n} : ${r.why}`, r.done === n ? "ok" : "err"); refresh();
    });
    let shown = 24;
    function draw(reset) {
      if (reset) shown = 24;
      const n = Math.max(1, st.give.length, st.want.length), slot = (k, i) => { const id = st[k][i]; return id ? `<button type="button" class="x-slot" data-id="${esc(id)}" data-of="${k}" aria-label="${T("Retirer")} ${esc(nameOf(id))}">${face(id)}<i>${ico("x")}</i></button>` : `<span class="x-slot empty">${ico("plus")}</span>`; };
      w.querySelector(".x-pairs").innerHTML = Array.from({ length: n }, (_, i) => `<div class="x-pair"><div><small>${T("Tu donnes")}</small>${slot("give", i)}</div><span aria-hidden="true">${ico("mine")}</span><div><small>${T("Tu reçois")}</small>${slot("want", i)}</div></div>`).join("");
      w.querySelectorAll("[data-side]").forEach((b) => { const on = b.dataset.side === st.side; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
      const src = m[st.side].filter((id) => !st.q || window.MA.matchText(text(id), st.q)), hot = st.side === "give" ? asks : my, box = w.querySelector(".x-pick"), top = reset ? 0 : box.scrollTop;
      box.innerHTML = src.slice(0, shown).map((id) => { const on = st[st.side].includes(id); return `<button type="button" class="x-c${on ? " on" : ""}" data-id="${esc(id)}" aria-pressed="${on}" aria-label="${esc(nameOf(id))}">${face(id)}<small class="mi-n" data-no-i18n>${esc(nameOf(id))}</small>${on ? `<i class="x-tick">${ico("check")}</i>` : ""}${hot.has(id) ? `<em>${st.side === "give" ? T("Il la cherche") : T("Dans tes souhaits")}</em>` : ""}</button>`; }).join("") || `<p class="x-none">${T("Aucune carte trouvée.")}</p>`;
      if (src.length > shown) box.insertAdjacentHTML("beforeend", `<span class="x-more" aria-hidden="true"></span>`);
      box.scrollTop = top;
      const k = Math.min(st.give.length, st.want.length), b = w.querySelector("[data-send]"), eq = st.give.length === st.want.length; b.disabled = !k || !eq || !max;
      b.textContent = !max ? T("5 propositions déjà en attente") : !eq ? T("Complète la dernière paire") : k > 1 ? `${T("Envoyer")} ${k} ${T("propositions")}` : k ? T("Envoyer la proposition") : T("Choisis deux cartes");
    }
    w.querySelector("input[type=search]").addEventListener("input", (e) => { st.q = e.target.value.trim(); draw(true); });
    w.querySelector(".x-pick").addEventListener("scroll", (e) => { const b = e.target; if (b.querySelector(".x-more") && b.scrollTop + b.clientHeight > b.scrollHeight - 300) { shown += 24; draw(false); } }, { passive: true });
    draw(true);
  }

  // ------------------------------------------------------------------ onglet Pilotes
  const pf = { query: "", kind: "all", sort: "best", n: 12 }; let pfx = null, pCount = 0;
  function pilotRows() {
    const q = pf.query.trim();
    let l = D.others.map(matchOf).filter((m) => m.want.length);
    if (pf.kind === "asks") l = l.filter((m) => m.asks.length); else if (pf.kind === "has") l = l.filter((m) => m.has.length);
    l.forEach((m) => { m.show = m.want; m.hit = false; });
    if (q) l = l.filter((m) => { const hit = m.want.filter((id) => window.MA.matchText(text(id), q)); if (hit.length) { m.show = hit; m.hit = true; return true; } return window.MA.matchText(who(m.uid), q); });
    const score = (m) => (m.asks.length && m.has.length ? 3 : m.has.length ? 2 : m.asks.length ? 1 : 0);
    return l.sort(pf.sort === "name" ? (a, b) => who(a.uid).localeCompare(who(b.uid), "fr") : pf.sort === "many" ? (a, b) => b.want.length - a.want.length : (a, b) => score(b) - score(a) || b.want.length - a.want.length);
  }
  function pilots(host) {
    host.innerHTML = window.MA.rankHero({ small: "Tes doublons à échanger", big: String(spares().length), text: T("Choisis un pilote, puis une de ses cartes en double contre une des tiennes."), art: "echanges", actions: `<a href="#/jouer/boutique">${T("Ouvrir la boutique")}</a>` }) + `<div id="x-pf"></div><div id="x-list" class="x-rows"></div>`;
    pfx = window.MAFilters.mount($("x-pf"), { search: { id: "x-pq", ph: "Un pilote ou une carte…" }, noun: ["pilote", "pilotes"], count: () => pCount, def: { sort: "best" },
      get: () => pf, set: (k, v, quiet) => { pf[k] = v; pf.n = 12; if (!quiet) pilotList(); }, apply: () => pilotList(),
      groups: [{ key: "kind", label: "Correspondances", opts: [["all", "Tous"], ["has", "Ont une carte que tu cherches"], ["asks", "Cherchent une de tes cartes"]] }, { key: "sort", label: "Trier par", opts: [["best", "Meilleures correspondances"], ["many", "Le plus de cartes pour toi"], ["name", "Nom (A-Z)"]] }] });
    pilotList();
  }
  function pilotList() {
    const box = $("x-list"); if (!box) return;
    const l = pilotRows(), dup = spares().length; pCount = l.length; if (pfx) pfx.paint();
    const why = !D.others.some((o) => o.dups.length) ? T("Aucun autre pilote n'a de doublon pour l'instant.") : pf.query || pf.kind !== "all" ? T("Essaie une autre recherche ou retire un filtre.") : T("Les doublons des autres pilotes sont des cartes que tu possèdes déjà.");
    box.innerHTML = (dup ? "" : `<p class="x-info">${T("Tu n'as pas encore de doublon à donner : ouvre des packs pour en obtenir.")} <a href="#/jouer/boutique">${T("Ouvrir la boutique")}</a></p>`) + (l.length ? l.slice(0, pf.n).map((m) => `<article class="x-row">
        <header><a href="#/pilote/${encodeURIComponent(m.uid)}" class="x-who">${C.avatarImg(user(m.uid).avatar, "x-av")}<span><b data-no-i18n>${esc(who(m.uid))}</b><small>${plural(m.want.length, "carte pour toi", "cartes pour toi")}</small></span></a><button type="button" class="cta-btn fill-btn" data-x-with="${esc(m.uid)}"${m.hit ? ` data-want="${esc(m.show[0])}"` : ""} ${dup ? "" : "disabled"}>${T("Proposer")}</button></header>
        ${m.asks.length || m.has.length ? `<p class="x-hits">${m.has.length ? `<span class="a">${T("A dans tes souhaits :")} <b data-no-i18n>${esc(nameOf(m.has[0]))}</b>${m.has.length > 1 ? " +" + (m.has.length - 1) : ""}</span>` : ""}${m.asks.length ? `<span>${T("Cherche ta")} <b data-no-i18n>${esc(nameOf(m.asks[0]))}</b>${m.asks.length > 1 ? " +" + (m.asks.length - 1) : ""}</span>` : ""}</p>` : ""}
        <div class="x-strip">${m.show.slice(0, 8).map((id) => `<button type="button" class="x-c" data-x-with="${esc(m.uid)}" data-want="${esc(id)}" aria-label="${esc(nameOf(id))}" ${dup ? "" : "disabled"}>${face(id)}<small class="mi-n" data-no-i18n>${esc(nameOf(id))}</small></button>`).join("")}${m.show.length > 8 ? `<button type="button" class="x-c x-plus" data-x-with="${esc(m.uid)}" ${dup ? "" : "disabled"}>+${m.show.length - 8}</button>` : ""}</div></article>`).join("") + (l.length > pf.n ? `<button type="button" class="cta-btn btn-ghost x-next" data-x-next>${T("Voir plus de pilotes")}</button>` : "") : empty(T("Aucun échange possible"), why));
  }
  const empty = (t, s, btn) => `<div class="empty-note"><b>${t}</b><span>${s || ""}</span>${btn || ""}</div>`;

  // ------------------------------------------------------------------ onglet Mes échanges
  let allEnd = false;
  const sec = (title, n, html) => `<section class="bq-s"><header class="bq-h"><h2>${T(title)}</h2>${n === "" ? "" : `<span class="x-n" data-no-i18n>${n}</span>`}</header>${html}</section>`;
  function trades(host) {
    const inn = incoming(), out = openMine(), end = D.trades.filter((t) => t.status !== "open").slice(0, 30), show = allEnd ? end : end.slice(0, 4), ok = D.trades.filter((t) => t.status === "accepted").length;
    host.innerHTML = window.MA.rankHero({ small: inn.length ? "À toi de répondre" : "Échanges réussis", big: String(inn.length || ok), text: `${out.length} / ${MAX_OPEN} ${T("propositions en attente")}`, art: "echanges", actions: `<button type="button" data-x-tab="pilots">${T("Trouver un échange")}</button>` })
      + sec("Reçues", inn.length || "", inn.length ? `<div class="x-rows">${inn.map(tradeCard).join("")}</div>` : `<p class="x-lead">${T("Quand un pilote te propose un échange, il apparaît ici.")}</p>`)
      + (out.length ? sec("Envoyées", out.length, `<div class="x-rows">${out.map(tradeCard).join("")}</div>`) : "")
      + (end.length ? sec("Terminés", end.length, `<div class="x-rows">${show.map(tradeCard).join("")}</div>${end.length > show.length ? `<button type="button" class="cta-btn btn-ghost x-next" data-x-allend>${T("Voir plus")}</button>` : ""}`) : "");
  }
  function tradeCard(t) {
    const sent = t.fromUid === C.user.uid, uid = sent ? t.toUid : t.fromUid, give = sent ? t.give : t.want, get = sent ? t.want : t.give, open = t.status === "open";
    const st = { accepted: T("Échange réalisé"), declined: T("Refusé"), cancelled: T("Annulé") }[t.status] || "", when = tsMs(t.updatedAt || t.createdAt);
    return `<article class="x-row x-trade${open ? "" : " done"}"><header><a href="#/pilote/${encodeURIComponent(uid)}" class="x-who">${C.avatarImg(user(uid).avatar, "x-av")}<span><b data-no-i18n>${esc(who(uid, sent ? t.toName : t.fromName))}</b><small>${when ? new Date(when).toLocaleDateString((window.MAI18n && window.MAI18n.locale()) || "fr-FR", { day: "numeric", month: "long" }) : ""}</small></span></a>${st ? `<em class="x-st ${esc(t.status)}">${st}</em>` : `<a class="x-chat" href="#/chat/dm/${encodeURIComponent(uid)}">${T("Discuter")}</a>`}</header>
      <div class="x-pair"><div><small>${T(open ? "Tu donnes" : "Donnée")}</small>${face(give)}<b data-no-i18n>${esc(nameOf(give))}</b></div><span aria-hidden="true">${ico("mine")}</span><div><small>${T(open ? "Tu reçois" : "Reçue")}</small>${face(get)}<b data-no-i18n>${esc(nameOf(get))}</b>${open ? mark(get) : ""}</div></div>
      ${t.message ? `<p class="x-quote" data-no-i18n>${esc(t.message)}</p>` : ""}
      ${!open ? "" : sent ? `<footer><button type="button" class="cta-btn btn-ghost" data-x-cancel="${esc(t.id)}">${T("Annuler ma proposition")}</button></footer>` : `<footer><button type="button" class="cta-btn btn-ghost" data-x-no="${esc(t.id)}">${T("Refuser")}</button><button type="button" class="cta-btn fill-btn" data-x-yes="${esc(t.id)}" ${has(give) > 1 ? "" : "disabled"}>${has(give) > 1 ? T("Accepter") : T("Tu n'as plus de doublon")}</button></footer>`}</article>`;
  }

  // ------------------------------------------------------------------ onglets et affichage
  const TABS = [["pilots", "Pilotes"], ["market", "Marché"], ["wish", "Souhaits"], ["mine", "Mes échanges"]];
  const here = () => C.Router.is("play", { tab: "echanges" });
  const views = { pilots, mine: trades };   // marché et souhaits s'y ajoutent dans leurs fichiers
  /** une seule rangée d'onglets, en pastilles : chaque onglet montre ensuite tout son contenu à la suite */
  function bar() { const n = D.ready ? incoming().length : 0; return `<div class="fx-quick x-nav" role="tablist" aria-label="${T("Échanges")}">${TABS.map(([k, l]) => `<button type="button" role="tab" data-x-tab="${k}" class="fx-chip${tab === k ? " on" : ""}" aria-selected="${tab === k}">${T(l)}${k === "mine" && n ? ` <i data-no-i18n>${n}</i>` : ""}</button>`).join("")}</div>`; }
  function paint() {
    const root = $("exchange-root"); if (!root) return;
    if (!C.user) { root.innerHTML = empty(T("Échange tes doublons"), T("Connecte-toi pour échanger, acheter et vendre des cartes avec les autres pilotes."), `<button type="button" class="cta-btn fill-btn" data-action="open-auth">${T("Me connecter")}</button>`); return; }
    if (!tab) tab = D.ready && incoming().length ? "mine" : "pilots";
    const f = document.activeElement, keep = f && root.contains(f) && f.type === "search" ? [f.id, f.selectionStart] : null;
    root.innerHTML = `${bar()}<div id="x-body" data-tab="${tab}"></div>`;
    const b = $("x-body"), nv = root.querySelector(".x-nav"), on = nv.querySelector(".on"); if (on) nv.scrollLeft = on.offsetLeft - (nv.clientWidth - on.offsetWidth) / 2;
    if (D.err) b.innerHTML = empty(T("Échanges indisponibles"), esc(D.err), `<button type="button" class="cta-btn fill-btn" data-x-retry>${T("Réessayer")}</button>`);
    else if (!D.ready) b.innerHTML = `<div class="x-wait" role="status" aria-label="${T("Chargement")}"><i class="skel"></i><i class="skel"></i><i class="skel"></i></div>`;
    else views[tab](b);
    if (keep) { const n = $(keep[0]); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(keep[1], keep[1]); } catch (_) { /* champ sans sélection */ } } }
  }
  function go(k) { tab = k; allEnd = false; paint(); }
  async function enter(hint) {
    if (hint) tab = hint; else if (!pending) tab = "";
    if (pending && pending.tab) tab = pending.tab;
    if (!C.user) { paint(); return; }
    if (!hint && !pending && !D.ready) tab = "pilots";
    const auto = !hint && !pending; paint();
    try { if (!(await load())) return; } catch (e) { if (!D.ready) D.err = /permission/i.test(String(e.code || "")) ? T("Le serveur a refusé la lecture. Recharge la page.") : T("Vérifie ta connexion, puis réessaie."); }
    if (!here()) return;
    if (auto && incoming().length) tab = "mine";
    paint();
    const p = pending; pending = null; if (!p || D.err) return;
    if (p.uid) compose(p.uid, p); else if (p.sell && X.sellWin) X.sellWin(p.sell);
    else if (p.give) { const c = D.others.map(matchOf).filter((m) => m.want.length); const best = c.find((m) => m.asks.includes(p.give)); if (best) compose(best.uid, { give: p.give }); else { preGive = p.give; C.toast(`${T("Choisis un pilote pour ta")} ${nameOf(p.give)}`, "ok"); } }
  }
  let preGive = "";
  const X = window.MAExchange = Object.assign(window.MAExchange || {}, { D, T, ico, RC, card, rar, rank, nameOf, text, face, has, spares, sec, myWishes, who, user, mark, plural, empty, popup, closeWin, run, refresh, paint, go, compose, matchOf, views, tsMs, WISH_MAX, esc: (s) => esc(s), ctx: () => C, here,
    market: () => { tab = "market"; }, wish: () => { tab = "wish"; }, sell: (id) => { pending = { tab: "market", sell: id }; } });
  window.MATrades = { prefill: (id) => { pending = { tab: "pilots", give: id }; }, open: (uid) => { pending = { tab: "pilots", uid }; } };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("play", { enter: (p) => { if (p.tab !== "echanges") return; const h = window.MAHint; window.MAHint = ""; preGive = ""; return enter(h === "market" || h === "wish" ? h : ""); } });
    document.addEventListener("ma:auth", () => { D.trades = []; D.others = []; D.users = new Map(); D.wishes = new Map(); D.at = 0; D.ready = false; D.err = ""; tab = ""; allEnd = false; closeWin(); if (here()) enter(""); });
    document.addEventListener("click", async (e) => {
      const t = e.target; if (!t.closest) return;
      const tw = t.closest("[data-trade-with]"); if (tw) { window.MATrades.open(tw.dataset.tradeWith); if (here()) { e.preventDefault(); enter(""); } return; }
      if (!t.closest("#exchange-root")) return;
      const k = t.closest("[data-x-tab]"); if (k) { go(k.dataset.xTab); return; }
      if (t.closest("[data-x-retry]")) { D.err = ""; enter(tab); return; }
      const w = t.closest("[data-x-with]"); if (w) { compose(w.dataset.xWith, { want: w.dataset.want || "", give: w.dataset.give || preGive }); return; }
      if (t.closest("[data-x-next]")) { pf.n += 12; pilotList(); return; }
      if (t.closest("[data-x-allend]")) { allEnd = true; paint(); return; }
      const call = async (b, wait, name, data, okMsg) => { const r = await run(b, wait, async () => { const x = await window.MAGameAPI.call(name, data); if (x && x.ok === false) throw new Error(x.message || T("Cet échange n'est plus possible.")); return x; }); if (r) C.toast(okMsg, "ok"); refresh(); };
      const y = t.closest("[data-x-yes]");
      if (y) { const tr = D.trades.find((x) => x.id === y.dataset.xYes); if (tr && await window.MA.confirm(`${T("Accepter cet échange ?")}\n${T("Tu donnes")} : ${nameOf(tr.want)}\n${T("Tu reçois")} : ${nameOf(tr.give)}`, { ok: T("Accepter"), danger: false })) call(y, "Échange en cours…", "respondTrade", { id: tr.id, accept: true }, T("Échange réalisé ! La carte est dans ta collection.")); return; }
      const n = t.closest("[data-x-no]"); if (n) { call(n, "Envoi en cours…", "respondTrade", { id: n.dataset.xNo, accept: false }, T("Proposition refusée.")); return; }
      const c = t.closest("[data-x-cancel]"); if (c) call(c, "Annulation…", "cancelTrade", { id: c.dataset.xCancel }, T("Proposition annulée."));
    });
  });
})();
