/**
 * MOTORAUTO — bulles de l'accueil (stories) : Voiture du jour · Série de connexions · Concours photo.
 * Données existantes uniquement : fiche du catalogue, streaks/{uid}, succès / cadres / titres du moteur de jeu, contests + contest_entries.
 * Le lecteur plein écran est dans js/stories.js ; le vote passe par js/game/contest.js (mêmes règles, un vote par pilote).
 */
(function () {
  "use strict";
  const G = window.MAGameCore, SEEN = "ma_stories";
  let C = null, streak = null, contest = null, cAt = 0, fetching = 0;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const esc = (s) => C.esc(String(s == null ? "" : s)), nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  const url = (u) => C.safeUrl(u) || "";
  const art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  const nameOf = (c) => { const b = String(c.brand || ""), m = String(c.model || ""); return [b && m.toLowerCase().startsWith(b.toLowerCase() + " ") ? "" : b, m].filter(Boolean).join(" ").replace(/\s*\(.*$/, ""); };
  // ------------------------------------------------------------------ forme des bulles (Réglages › Ambiance) : ronde par défaut, ou rotor
  const forme = () => { try { return localStorage.getItem("ma_bulles") === "rotor" ? "rotor" : "rond"; } catch (_) { return "rond"; } };
  function applyForme() {
    const f = forme(), de = document.documentElement; if (f === "rotor") de.setAttribute("data-bulles", "rotor"); else de.removeAttribute("data-bulles");
    document.querySelectorAll("[data-set-bulles]").forEach((b) => { const on = b.dataset.setBulles === f; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-set-bulles]"); if (!b) return; try { localStorage.setItem("ma_bulles", b.dataset.setBulles); } catch (_) { /* ignoré */ } applyForme(); if (window.MA && window.MA.toast) window.MA.toast(T(b.dataset.setBulles === "rotor" ? "Bulles en forme de rotor." : "Bulles rondes."), "ok"); });
  applyForme();

  const FLAME = '<path d="M2 -56C14 -40 6 -30 14 -22C22 -30 24 -38 22 -46C38 -32 44 -14 44 6C44 30 26 48 0 48C-26 48 -44 30 -44 6C-44 -8 -38 -20 -30 -28C-28 -20 -24 -14 -18 -12C-24 -32 -14 -44 2 -56Z"/>';
  const flame = (cls) => `<svg class="st-flame ${cls || ""}" viewBox="-50 -60 100 112" aria-hidden="true" focusable="false"><g class="fl1">${FLAME}</g><g class="fl2" transform="translate(1 17) scale(.6)">${FLAME}</g></svg>`;
  /** icône du concours : appareil photo, l'étoile du gagnant dans l'objectif */
  const CAM = '<svg class="st-camera" viewBox="-42 -36 84 70" aria-hidden="true" focusable="false"><rect class="c2" x="-30" y="-25" width="13" height="8" rx="3"/><path class="c1" d="M-13 -20L-8 -29Q-7 -31 -4.500 -31H10.500Q13 -31 14 -29L19 -20Z"/><rect class="c1" x="-38" y="-21" width="76" height="52" rx="10"/><path class="c6" d="M-38 10H38V21A10 10 0 0 1 28 31H-28A10 10 0 0 1 -38 21Z"/><circle class="c3" cx="2" cy="5" r="21"/><circle class="c4" cx="2" cy="5" r="16.500"/><path class="c5" d="M2 -7.500L5.600 .5L14.300 1.400L7.800 7.200L9.700 15.800L2 11.300L-5.700 15.800L-3.800 7.200L-10.300 1.400L-1.600 .5Z"/><circle class="c5" cx="29.500" cy="-12" r="3.600"/></svg>';
  const go = (href, txt, attrs) => `<a class="st-btn" href="${href}" ${attrs || ""}>${txt}</a>`;
  const readMs = (txt) => Math.max(6000, Math.min(16000, 2500 + String(txt).length * 42));   // temps de lecture

  // ------------------------------------------------------------------ déjà vu (anneau gris)
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || "{}") || {}; } catch (_) { return {}; } };
  function mark(id, key) { const s = seen(); s[id] = key; try { localStorage.setItem(SEEN, JSON.stringify(s)); } catch (_) { /* ignoré */ } const b = document.querySelector(`[data-story="${id}"]`); if (b) b.classList.add("seen"); }

  // ------------------------------------------------------------------ 1. voiture du jour
  /** texte long découpé en pages, sans couper une phrase */
  function pages(txt, max) {
    const out = []; let cur = "";
    String(txt || "").split(/(?<=[.!?…])\s+|\n+/).filter(Boolean).forEach((s) => { if (cur && (cur + " " + s).length > max) { out.push(cur); cur = s; } else cur = cur ? cur + " " + s : s; });
    if (cur) out.push(cur); return out;
  }
  const photo = (src, alt) => `<div class="st-ph"><img class="st-blur" src="${esc(src)}" alt="" aria-hidden="true"><img class="st-img" src="${esc(src)}" alt="${esc(alt || "")}" data-fallback="car"></div>`;
  const picsOf = (c) => Array.from(new Set([c.image].concat(c.images || []).map(url).filter(Boolean)));
  function carSlides(car) {
    const n = nameOf(car), pics = picsOf(car), s = car.stats || {}, href = "#/voiture/" + encodeURIComponent(car.id), out = [];
    const like = C.user ? `<button type="button" class="st-btn ghost" data-cod-like="${esc(car.id)}" aria-pressed="false"><span aria-hidden="true">♡</span> ${T("J'aime")}</button>` : "";
    out.push({ cls: "st-car st-cover", ms: 6000, html: `${pics[0] ? photo(pics[0], n) : `<div class="st-art">${art("vehicules")}</div>`}<div class="st-low"><small class="st-k">${T("Voiture du jour")}</small><h2>${esc(n)}</h2><p>${esc([car.years, car.category].filter(Boolean).join(" · "))}</p>${like}</div>` });
    const facts = [[s.power, "ch", T("Puissance")], [s.torque, "Nm", T("Couple")], [s.speed, "km/h", T("Vitesse maxi")], [s.zero, "s", T("0 à 100 km/h")]].filter((x) => Number(x[0]) > 0);
    if (facts.length) out.push({ cls: "st-car", ms: 6500, html: `<div class="st-mid"><small class="st-k">${T("En chiffres")}</small><h2>${esc(n)}</h2><div class="st-facts">${facts.map((f) => `<div><b>${String(f[0]).replace(".", ",")}</b><i>${f[1]}</i><small>${f[2]}</small></div>`).join("")}</div>${car.approx ? `<p class="st-note">${T("Chiffres indicatifs, arrondis.")}</p>` : ""}</div>` });
    const hist = pages([car.description, car.history].filter((x, i, a) => x && a.indexOf(x) === i).join("\n"), 330), H = hist.slice(0, 3);
    H.forEach((p, i) => out.push({ cls: "st-car st-text", ms: readMs(p), html: `<div class="st-mid"><small class="st-k">${T("Son histoire")}${H.length > 1 ? ` · ${i + 1}/${H.length}` : ""}</small><p class="st-lead">${esc(p)}</p>${i === H.length - 1 && hist.length > H.length ? go(href, T("Lire la suite")) : ""}</div>` }));
    pics.slice(1, 4).forEach((u, i) => out.push({ cls: "st-car st-cover", ms: 5000, img: u, html: `${photo(u, n)}<div class="st-low"><small class="st-k">${T("En images")}</small><h2>${esc(n)}</h2><p>${i + 2} / ${pics.length}</p></div>` }));
    const eng = []; (car.phases || []).forEach((p) => (p.engines || []).forEach((e) => { if (e && e.name) eng.push(e); }));
    if (eng.length > 1) out.push({ cls: "st-car", ms: 7000, html: `<div class="st-mid"><small class="st-k">${T("Sous le capot")}</small><h2>${eng.length} ${T("motorisations")}</h2><ul class="st-list">${eng.slice(0, 5).map((e) => `<li><span>${esc(e.name)}</span><b>${e.power ? esc(e.power) + " ch" : ""}</b></li>`).join("")}</ul></div>` });
    const rec = (car.records || []).filter((r) => r && r.description).slice(0, 3);
    if (rec.length) { const t = rec.map((r) => r.description).join(" "); out.push({ cls: "st-car st-text", ms: readMs(t), html: `<div class="st-mid"><small class="st-k">${T("Palmarès et records")}</small><ul class="st-recs">${rec.map((r) => `<li><b>${esc(r.type || "")}</b><p>${esc(r.description)}</p></li>`).join("")}</ul></div>` }); }
    (car.anecdotes || []).filter((a) => a && a.text && a.text.length < 420).slice(0, 2).forEach((a) => out.push({ cls: "st-car st-text", ms: readMs(a.text), html: `<div class="st-mid"><small class="st-k">${T("Le saviez-vous ?")}</small>${a.title ? `<h2>${esc(a.title)}</h2>` : ""}<p class="st-lead">${esc(a.text)}</p></div>` }));
    const past = window.MACarOfDay.past(4); let on = false; try { on = localStorage.getItem("ma_cod_notif") === "1"; } catch (_) { /* ignoré */ }
    out.push({ cls: "st-car", ms: 9000, html: `<div class="st-mid"><small class="st-k">${T("À demain pour la prochaine")}</small><h2>${esc(n)}</h2>${go(href, T("Voir la fiche complète"))}
      ${C.user ? `<label class="st-sw"><input type="checkbox" id="cod-notif"${on ? " checked" : ""}><span>${T("Me le rappeler chaque jour")}</span><i aria-hidden="true"></i></label>` : ""}
      ${past.length ? `<h3>${T("Jours précédents")}</h3><ul class="st-list">${past.map((c, i) => `<li><a href="#/voiture/${encodeURIComponent(c.id)}"><span>${esc(nameOf(c))}</span><b>${T(i === 0 ? "Hier" : "Il y a " + (i + 1) + " jours")}</b></a></li>`).join("")}</ul>` : ""}</div>` });
    return out;
  }

  // ------------------------------------------------------------------ 2. série de connexions
  /** paliers réels du jeu : succès « streak… » (cristaux) + cadres et titres liés à la série */
  function milestones() {
    const m = new Map(), at = (n) => { if (!m.has(n)) m.set(n, { n, dust: 0, badge: "", got: [] }); return m.get(n); };
    G.BADGES.filter((b) => /^streak\d+$/.test(b.id)).forEach((b) => { const x = at(b.goal), r = G.badgeReward(b); x.badge = b.id; x.name = b.label; x.dust = r.dust || 0; });
    const put = (kind, o) => Object.keys(o).forEach((id) => { const d = o[id]; let n = 0; if (d.src === "mile" && d.fam === "streak") n = d.v; else if (d.src === "badge" && /^streak\d+$/.test(d.v)) { const b = G.BADGES.find((y) => y.id === d.v); n = b ? b.goal : 0; } if (n) at(n).got.push([kind, d.name, d]); });
    put("f", G.FRAMES); put("t", G.TITLES);
    return Array.from(m.values()).sort((a, b) => a.n - b.n);
  }
  const gains = (x) => [x.dust ? `<li><i class="gi">💎</i>${nf(x.dust)} ${T("cristaux")}</li>` : ""].concat(x.got.map((g) => g[0] === "f" ? `<li><i class="gi gf" style="--a:${esc(g[2].color)};--b:${esc(g[2].c2 || g[2].color)}"></i>${T("Cadre")} « ${esc(T(g[1]))} »</li>` : `<li><i class="gi">🎖</i>${T("Titre")} « ${esc(T(g[1]))} »</li>`)).join("");
  const short = (x) => [x.dust ? nf(x.dust) + " " + T("cristaux") : "", x.got.some((g) => g[0] === "f") ? T("un cadre") : "", x.got.some((g) => g[0] === "t") ? T("un titre") : ""].filter(Boolean).join(" · ");
  const dayTxt = (n) => T(n > 1 ? "jours d'affilée" : "jour d'affilée");
  const goalTxt = (n) => nf(n) + " " + T("jours");
  async function loadStreak(retry) {
    if (!C.user) { streak = null; return; }
    const uid = C.user.uid; let d = {};
    try { const s = await C.db.collection("streaks").doc(uid).get(); d = s.exists ? s.data() : {}; } catch (_) { d = {}; }
    if (!C.user || C.user.uid !== uid) return;
    const today = G.dayKey(), fresh = d.last === today;
    // la visite du jour est enregistrée par le serveur juste après la connexion : on relit une fois si elle n'est pas encore là
    const alive = fresh || d.last === G.dayKey(Date.now() - 86400000);
    streak = { days: alive ? Number(d.days) || 0 : 0, best: Math.max(Number(d.best) || 0, Number(d.days) || 0), freezes: Number(d.freezes) || 0, wait: !fresh && !retry };
    if (!fresh && !retry && !fetching) fetching = setTimeout(() => { fetching = 0; loadStreak(true).then(draw); }, 3500);
  }
  function streakSlides() {
    const s = streak || { days: 0, best: 0, freezes: 0 }, M = milestones(), nx = M.find((x) => x.n > s.best), out = [];   // les récompenses suivent le record : celles déjà atteintes restent acquises
    const pct = nx ? Math.max(3, Math.round((s.days / nx.n) * 100)) : 100, left = nx ? nx.n - s.days : 0;
    out.push({ cls: "st-fire st-hero", ms: 6000, html: `<div class="st-mid c">${flame("big")}<b class="st-num">${nf(s.days)}</b><h2>${dayTxt(s.days)}</h2><p>${s.days ? T("Reviens demain pour continuer ta série.") : T("Ta série commence aujourd'hui.")}</p><span class="st-pill">🏆 ${T("Ton record")} : ${nf(s.best)} ${T(s.best > 1 ? "jours" : "jour")}</span></div>` });
    if (nx) out.push({ cls: "st-fire", ms: 7000, html: `<div class="st-mid c"><small class="st-k">${T("Prochaine récompense")}</small><div class="st-ring" style="--p:${pct}"><span><b>${nf(s.days)}</b><small>/ ${nf(nx.n)}</small></span></div><h2>${T(left > 1 ? "Plus que" : "Plus qu'un jour")}${left > 1 ? " " + goalTxt(left) : ""}</h2><ul class="st-gains">${gains(nx)}</ul></div>` });
    const claimed = ((window.MACards && window.MACards.mine && window.MACards.mine()) || {}).bclaimed || [], ready = M.filter((x) => x.badge && x.n <= s.best && claimed.indexOf(x.badge) < 0);
    const known = !!(window.MACards && window.MACards.mine && window.MACards.mine());
    if (known && ready.length) out.push({ cls: "st-fire", ms: 9000, html: `<div class="st-mid c"><small class="st-k">${T("À récupérer")}</small><b class="st-num sm">+${nf(ready.reduce((a, x) => a + x.dust, 0))}</b><h2>${T("cristaux t'attendent")}</h2><p>${T("Tu as atteint")} ${ready.map((x) => goalTxt(x.n)).join(", ")}.</p>${go("#/succes", T("Récupérer mes récompenses"))}</div>` });
    for (let i = 0; i < M.length; i += 4) { const part = M.slice(i, i + 4); out.push({ cls: "st-fire", ms: 8000, html: `<div class="st-mid"><small class="st-k">${T("Toutes les récompenses")}${M.length > 4 ? ` · ${i / 4 + 1}/${Math.ceil(M.length / 4)}` : ""}</small><ol class="st-steps">${part.map((x) => `<li class="${x.n <= s.best ? "ok" : nx && x.n === nx.n ? "now" : ""}"><span class="st-dot">${x.n <= s.best ? "✓" : nf(x.n)}</span><div><b>${goalTxt(x.n)}</b><p>${short(x)}</p></div></li>`).join("")}</ol></div>` }); }
    out.push({ cls: "st-fire st-ice", ms: 8000, html: `<div class="st-mid c"><span class="st-snow" aria-hidden="true">❄</span><small class="st-k">${T("Gel de série")}</small><h2>${nf(s.freezes)} / ${G.FREEZE_MAX} ${T("en stock")}</h2><p>${T("Un gel protège ta série : il s'utilise tout seul le premier jour raté.")} ${T("1 gel offert chaque mois.")}</p>${go("#/jouer/boutique", T("Aller à la boutique"))}</div>` });
    return out;
  }

  // ------------------------------------------------------------------ 3. concours photo
  async function peek() {
    if (cAt && Date.now() - cAt < 60000) return;
    try { contest = await window.MAContest.peek(); cAt = Date.now(); } catch (_) { contest = null; }
  }
  const rank = (e) => G.hashStr(G.dayKey() + e.id);   // ordre différent chaque jour, le même pour tous : chaque photo a sa chance
  const MAXP = 30;
  let shown = [];
  function photoHtml(e, st, k) {
    const ph = window.MAContest.photosOf(e).map(url).filter(Boolean), n = st.tally.get(e.id) || 0, own = C.user && e.uid === C.user.uid, on = st.vote === e.id, i = Math.min(k || 0, ph.length - 1);
    const btn = !st.open ? `<span class="st-pill">♥ ${n}</span>` : own ? `<span class="st-pill">${T("Ta photo")} · ♥ ${n}</span>` : `<button type="button" class="st-btn st-vote${on ? " on" : ""}" data-st-vote="${esc(e.id)}" aria-pressed="${on}"><span aria-hidden="true">${on ? "♥" : "♡"}</span> ${on ? T("Tu as voté") : T("Voter")} · ${n}</button>`;
    const pic = photo(ph[i] || "", e.caption || e.name);   // photo() échappe l'adresse et la légende
    return `${pic}<div class="st-low"><a class="st-who" href="#/pilote/${encodeURIComponent(e.uid)}">${C.avatarImg(e.avatar, "st-av")}<span><b>${esc(e.name || T("Pilote"))}</b><small>${esc(e.carName || "")}</small></span></a>${e.caption ? `<p>${esc(e.caption)}</p>` : ""}
      ${ph.length > 1 ? `<div class="st-thumbs">${ph.map((u, j) => `<button type="button" class="${j === i ? "on" : ""}" data-st-pic="${j}" aria-label="Photo ${j + 1}"><img src="${esc(u)}" alt=""></button>`).join("")}</div>` : ""}<div class="st-row">${btn}${C.user && !own && st.open ? `<button type="button" class="st-flag" data-st-report="${esc(e.id)}" aria-label="${T("Signaler cette participation")}">⚑</button>` : ""}</div></div>`;
  }
  async function contestSlides() {
    await window.MAContest.load(true);
    const st = window.MAContest.state(), c = st.contest; if (!c) return [];
    shown = st.entries.slice().sort((a, b) => rank(a) - rank(b)); const all = shown.length; shown = shown.slice(0, MAXP);
    const nV = Array.from(st.tally.values()).reduce((a, b) => a + b, 0), cta = !st.open ? T("Voir les résultats") : st.mine ? T("Voir le concours") : T("Participer");
    const out = [{ cls: "st-contest", ms: 9000, html: `<div class="st-mid c"><span class="st-cam">${CAM}</span><small class="st-k">${T("Concours photo")}</small><h2>« ${esc(c.theme || "")} »</h2>${c.desc ? `<p>${esc(String(c.desc).slice(0, 220))}</p>` : `<p>${T("Un thème, une participation par pilote, un vote chacun.")}</p>`}
      <div class="st-chips"><span>${nf(all)} ${T(all > 1 ? "participants" : "participant")}</span><span>${nf(nV)} ${T(nV > 1 ? "votes" : "vote")}</span></div><p class="st-note">${esc(window.MAContest.endText(c))}</p><p class="st-prize">🏆 ${c.prize ? esc(c.prize) : T("Le gagnant reçoit le badge Photographe du mois et une carte spéciale unique.")}</p>${go("#/jouer/communautaires", cta, st.open && !st.mine ? "data-st-join" : "")}</div>` }];
    shown.forEach((e) => out.push({ cls: "st-contest st-cover", ms: 7000, img: url(window.MAContest.photosOf(e)[0]), html: photoHtml(e, st) }));
    if (!all) out.push({ cls: "st-contest", ms: 7000, html: `<div class="st-mid c"><span class="st-cam">${CAM}</span><h2>${T("Aucune photo pour l'instant")}</h2><p>${T("Sois le premier à participer !")}</p></div>` });
    if (all > MAXP) out.push({ cls: "st-contest", ms: 8000, html: `<div class="st-mid c"><h2>${T("Et encore")} ${nf(all - MAXP)} ${T("photos")}</h2>${go("#/jouer/communautaires", T("Voir toutes les photos"))}</div>` });
    return out;
  }
  function refreshVotes() {
    if (window.MAStories.current() !== "contest") return;
    const st = window.MAContest.state(); shown.forEach((e, i) => { const cur = st.entries.find((x) => x.id === e.id) || e; window.MAStories.patch(i + 1, photoHtml(cur, st)); });
  }

  // ------------------------------------------------------------------ bulles
  function build() {
    const day = G.dayKey(), out = [], car = window.MACarOfDay && window.MACarOfDay.today();
    if (C.user && window.MAYear && window.MAYear.on()) out.push(window.MAYear.story());   // du 29 décembre au 1er janvier
    if (car) { const p = picsOf(car)[0]; out.push({ id: "car", key: day + car.id, title: T("Voiture du jour"), sub: nameOf(car), label: T("Voiture du jour"), thumb: p ? `<img src="${esc(p)}" alt="" data-fallback="car">` : `<span class="hs-art">${art("vehicules")}</span>`, slides: async () => carSlides(car) }); }
    if (C.user) { const n = streak && !streak.wait ? streak.days : streak && streak.days ? streak.days : null; out.push({ id: "streak", key: day, title: T("Ma série"), sub: n === null ? "" : nf(n) + " " + T(n > 1 ? "jours" : "jour"), label: n === null ? T("Ma série") : nf(n) + " " + T(n > 1 ? "jours" : "jour"), thumb: `<span class="hs-fire">${flame()}${n === null ? "" : `<b>${nf(n)}</b>`}</span>`, slides: async () => { await loadStreak(true); if (window.MACards && window.MACards.load && !window.MACards.mine()) await Promise.race([window.MACards.load(false).catch(() => null), new Promise((r) => setTimeout(r, 2500))]); return streakSlides(); } }); }
    if (contest && contest.contest) { const c = contest.contest; out.push({ id: "contest", key: c.id + ":" + c.status + ":" + contest.entries.length, title: T("Concours photo"), sub: c.theme || "", label: T("Concours photo"), thumb: `<span class="hs-cam">${CAM}</span>`, slides: contestSlides }); }
    return out.map((s) => Object.assign(s, { onOpen: () => mark(s.id, s.key) }));
  }
  const bubble = (s, isSeen) => `<button type="button" class="hs-b${s.pilot ? " pil" : ""}${isSeen ? " seen" : ""}" data-story="${esc(s.id)}" aria-label="${esc((s.pilot && !s.own ? T("Story de") + " " : "") + s.title + (s.sub ? " : " + s.sub : ""))}"><span class="hs-r"><span class="hs-i">${s.thumb}</span></span><small${s.pilot && !s.own ? " data-no-i18n" : ""}>${esc(s.label)}</small></button>`;
  const pilots = () => (C.user && window.MAPilotStories ? window.MAPilotStories.items() : []);
  const official = () => (window.MAPilotStories ? window.MAPilotStories.official() : []);   // stories MOTORAUTO publiées par un administrateur (nom, image et durée choisis)
  /** ordre d'affichage ET de lecture : d'abord ce qui n'a pas été vu (MOTORAUTO puis pilotes), ensuite ce qui a déjà été vu, dans le même ordre */
  function ordered() {
    const S = seen(), all = official().concat(build().map((s) => Object.assign(s, { seen: S[s.id] === s.key })), pilots());
    return all.filter((s) => !s.seen).concat(all.filter((s) => s.seen));
  }
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = "";
  /** pack gratuit du jour pas encore ouvert : une bulle à côté des stories, au lieu d'un bouton posé sur le texte */
  const packReady = () => { const d = C.user && window.MACards && window.MACards.mine(); return !!d && d.lastPack !== G.dayKey(); };
  function draw() {
    const box = document.getElementById("home-stories"); if (!box || !C) return;
    if (window.MAStories && window.MAStories.isOpen()) return;   // la rangée se réorganise à la fermeture, pas derrière la story
    const L = ordered(); if (!L.length) return; box.classList.toggle("has-p", L.some((s) => s.pilot) || L.length > 4);
    // pointillés à chaque passage d'une story MOTORAUTO à une story de pilote (ou l'inverse)
    const parts = []; L.forEach((s, i) => { if (i && !!L[i - 1].pilot !== !!s.pilot) parts.push(["sep" + i, `<i class="hs-sep" aria-hidden="true"></i>`]); parts.push([s.id, bubble(s, s.seen)]); }); const html = parts.map((x) => x[1]).join("");
    const add = C.user ? `<button type="button" class="hs-b hs-add" data-add-new aria-label="${T("Ajouter une story ou un post")}"><span class="hs-r"><span class="hs-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg></span></span><small>${T("Ajouter")}</small></button>${packReady() ? `<a class="hs-b hs-pack" href="#/jouer/boutique" aria-label="${T("Ouvrir mon pack du jour")}"><span class="hs-r"><span class="hs-i"><span class="hs-art">${art("packJour")}</span></span></span><small>${T("Pack du jour")}</small></a>` : ""}` : "";   // un bouton, pas une story : story ou post (js/social/pilot-stories.js)
    if (add + html !== last || !box.querySelector("[data-story]")) {
      last = add + html; const old = new Map(); box.querySelectorAll("[data-story]").forEach((e) => old.set(e.dataset.story, { e, x: e.getBoundingClientRect().left, h: e.__h }));
      const t = document.createElement("template"); t.innerHTML = add + html; const nodes = Array.from(t.content.children); let k = nodes.length - parts.length;
      // une bulle déjà affichée est déplacée, pas recréée : elle glisse vers sa nouvelle place
      parts.forEach((p) => { const n = nodes[k], o = old.get(p[0]); if (o && o.h === p[1]) { o.e.style.animation = "none"; nodes[k] = o.e; } else { n.__h = p[1]; if (o) n.style.animation = "none"; } k++; });
      box.replaceChildren(...nodes);
      if (old.size && !calm()) nodes.forEach((n) => { const o = n.dataset && old.get(n.dataset.story), d = o ? o.x - n.getBoundingClientRect().left : 0; if (Math.abs(d) > 2 && n.animate) n.animate([{ transform: `translateX(${Math.max(-600, Math.min(600, d))}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.22, 1, .36, 1)" }); });
    }
  }
  async function refresh() {
    if (!C || !C.cars) return;
    await Promise.all([Promise.resolve(C.authReady).catch(() => null), Promise.resolve(C.catReady).catch(() => null), window.MACarOfDay ? window.MACarOfDay.ready() : null]);
    draw();
    await Promise.all([loadStreak().then(draw), peek().then(draw), window.MAPilotStories ? window.MAPilotStories.load().then(draw) : null]);
  }
  /** titre de l'accueil : salutation selon l'heure de l'appareil + nom du pilote */
  function hello() {
    const el = document.getElementById("home-hello"); if (!el || !C) return; const h = new Date().getHours();
    const t = T(h >= 5 && h < 12 ? "Bonjour" : h >= 12 && h < 18 ? "Bon après-midi" : h >= 18 && h < 22 ? "Bonsoir" : "Bonne nuit"), n = C.user ? C.pilotName() : "", tx = t + (n ? "," : "");
    if (el.children[0].textContent !== tx) el.children[0].textContent = tx; if (el.children[1].textContent !== n) el.children[1].textContent = n;
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("home", { enter: () => { hello(); refresh(); } });
    hello(); setInterval(hello, 60000); document.addEventListener("ma:auth", hello); document.addEventListener("visibilitychange", hello);
    document.addEventListener("ma:auth", () => { streak = null; last = ""; if (ctx.Router.is("home")) refresh(); });
    document.addEventListener("ma:cards", () => { if (ctx.Router.is("home")) draw(); }); document.addEventListener("ma:pstories", draw); document.addEventListener("ma:storyclose", () => { draw(); const b = document.getElementById("home-stories"); if (b) b.scrollTo({ left: 0, behavior: calm() ? "auto" : "smooth" }); });
    document.addEventListener("ma:home-refresh", () => { cAt = 0; refresh(); });
    document.addEventListener("ma:contest", () => { cAt = 0; refreshVotes(); });
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-story]"); if (b) { const L = ordered(), i = L.findIndex((s) => s.id === b.dataset.story); if (i >= 0) window.MAStories.open(L, i); return; }
      const v = e.target.closest("[data-st-vote]"); if (v) { if (!C.user) { window.MAStories.close(); C.requireLogin(); return; } v.disabled = true; window.MAContest.vote(v.dataset.stVote); return; }
      const j = e.target.closest("[data-st-join]"); if (j) { if (C.user) window.MAContest.openForm(); return; }
      const r = e.target.closest("[data-st-report]"); if (r) { const id = r.dataset.stReport; window.MAStories.close(); window.MAContest.report(id); return; }
      const p = e.target.closest("[data-st-pic]"); if (p) { const sl = p.closest(".sty-slide"), im = p.querySelector("img").src; sl.querySelectorAll(".st-ph img").forEach((x) => { x.src = im; }); sl.querySelectorAll("[data-st-pic]").forEach((x) => x.classList.toggle("on", x === p)); }
    });
  });
})();
