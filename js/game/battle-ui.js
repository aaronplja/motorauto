/**
 * MOTORAUTO — Affichage commun des batailles de cartes (contre l'IA, contre un joueur, campagne).
 * Reçoit un « modèle » décrivant l'état de la partie et dessine le plateau : panneau en courbe (joueurs, score, tour),
 * chrono, cartes au format du jeu (celle de l'adversaire reste cachée tant que la manche n'est pas jouée, puis se retourne),
 * comparaison des caractéristiques, main, choix de la caractéristique, émotes et écran de fin.
 * Les modules de jeu gèrent les clics (data-h, data-stat, data-act, data-em). Styles : css/components/battle.css (couleurs du thème).
 */
(function () {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v) => esc(v).replace(/^(\d+)\.(\d+)$/, "$1,$2");
  const av = (p) => `<i class="bgm-av" aria-hidden="true">${esc(String(p.name || "?").trim().charAt(0).toUpperCase())}</i>`;
  const pips = (arr) => `<span class="bgm-pips" aria-hidden="true">${arr.map((x) => `<i class="${x}"></i>`).join("")}</span>`;
  const back = `<div class="bgm-back" aria-label="Carte cachée"><span>MOTOR<br>AUTO</span></div>`;
  const empty = `<div class="bgm-ph" aria-label="Carte à choisir">?</div>`;
  const bar = (v, o, dir) => { const a = Number(v) || 0, b = Number(o) || 0; if (!a) return 0; const hi = dir > 0 ? Math.max(a, b) : Math.min(a, b); return Math.max(8, Math.round((dir > 0 ? a / hi : hi / a) * 100)); };

  function render(box, m) {
    const prevAk = box.dataset.ak || "", fresh = prevAk !== m.ak; box.dataset.ak = m.ak;
    const turn = m.turn || "", player = (k) => { const p = m[k]; return `<div class="bgm-pl ${k}${turn === k ? " on" : ""}">${av(p)}<b>${esc(p.name)}</b>${pips(p.pips || [])}</div>`; };
    const cmp = m.cmp ? `<div class="bgm-cmp${fresh ? " anim" : ""}">${m.cmp.map((r) => `<div class="bgm-row${r.hot ? " hot" : ""}"><span class="bgm-v me${r.win === "me" ? " w" : ""}">${num(r.my)} <small>${esc(r.unit)}</small></span><span class="bgm-k">${esc(r.label)}<span class="bgm-bars"><i class="me${r.win === "me" ? " w" : ""}" style="--w:${bar(r.my, r.foe, r.dir)}%"></i><i class="foe${r.win === "foe" ? " w" : ""}" style="--w:${bar(r.foe, r.my, r.dir)}%"></i></span></span><span class="bgm-v foe${r.win === "foe" ? " w" : ""}">${num(r.foe)} <small>${esc(r.unit)}</small></span></div>`).join("")}</div>` : "";
    const hand = m.hand ? `<div class="bgm-hand${m.handOff ? " dim" : ""}" role="group" aria-label="Ta main">${m.hand.map((h) => `<button type="button" class="bgm-pick${h.used ? " used" : ""}${h.sel ? " sel" : ""}" data-h="${h.i}" ${m.handOff || h.used ? "disabled" : ""} aria-label="${esc(h.label)}">${h.html}</button>`).join("")}</div>` : "";
    const stats = m.stats ? `<div class="bgm-stats">${m.stats.map((s) => `<button type="button" class="bgm-stat" data-stat="${s.k}"><span>${esc(s.label)}</span><b>${num(s.val || "—")}</b><small>${esc(s.unit)}</small></button>`).join("")}</div>` : "";
    const actions = (m.actions || []).length ? `<div class="tcg-actions">${m.actions.map((a) => `<button type="button" class="cta-btn ${a.primary ? "fill-btn" : "btn-ghost"}" data-act="${esc(a.a)}">${esc(a.label)}</button>`).join("")}</div>` : "";
    const emotes = m.emotes ? `<div class="bgm-emotes" role="group" aria-label="Réactions">${m.emotes.list.map(([k, l]) => `<button type="button" data-em="${k}" aria-label="${esc(l)}">${l}</button>`).join("")}</div>` : "";
    const bubble = (side) => m.bubble && m.bubble.side === side ? `<span class="bgm-bub ${side}" data-t="${m.bubble.t}">${esc(m.bubble.label)}</span>` : "";
    const timer = m.timer ? `<div class="bgm-time${turn === "me" ? " me" : ""}" role="timer" aria-label="Temps restant"><i style="--d:${Math.round(m.timer.dur / 1000)}s;--e:${Math.max(0, (Date.now() - m.timer.start) / 1000).toFixed(1)}s"></i></div>` : "";
    const end = m.end ? `<div class="bgm-end ${m.end.cls}${fresh ? " anim" : ""}" role="status"><b>${esc(m.end.title)}</b><span>${esc(m.end.sub)}</span>${m.end.cls === "win" ? `<div class="bgm-conf" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--i:${i}"></i>`).join("")}</div>` : ""}${m.end.prize ? `<div class="bgm-prize">${m.end.prize}</div>` : ""}</div>` : "";
    box.innerHTML = `<div class="bgm" data-turn="${turn}">
      <div class="bgm-band"><div class="bgm-top"><span class="bgm-round">${esc(m.mid || "")}</span>${player("me")}<strong class="bgm-sc" aria-label="Score">${m.me.score}<i>–</i>${m.foe.score}</strong>${player("foe")}${m.banner ? `<div class="bgm-banner ${turn}" role="status" aria-live="polite"><b>${esc(m.banner.main)}</b><small>${esc(m.banner.sub || "")}</small></div>` : ""}</div></div>${timer}
      <div class="bgm-arena">
        <div class="bgm-slot me${turn === "me" ? " on" : ""}">${m.myCard || empty}${bubble("me")}</div>
        <span class="bgm-vs">VS</span>
        <div class="bgm-slot foe${turn === "foe" ? " on" : ""}${m.reveal && fresh ? " flip" : ""}">${m.reveal && m.foeCard ? m.foeCard : back}${bubble("foe")}</div>
      </div>
      ${m.recap ? `<div class="bgm-recap ${m.recap.cls}">${esc(m.recap.text)}</div>` : ""}${cmp}${m.verdict ? `<div class="bgm-verdict ${m.verdict.cls}" role="status">${esc(m.verdict.text)}</div>` : ""}${end}
      ${m.hint ? `<p class="tcg-hint">${m.hint}</p>` : ""}${stats}${hand}${actions}${emotes}
      ${m.note ? `<p class="bt-note">${esc(m.note)}</p>` : ""}</div>`;
  }
  window.MABattleUI = { render, esc };
})();
