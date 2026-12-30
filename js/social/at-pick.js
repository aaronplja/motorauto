/**
 * MOTORAUTO — mentionner un pilote en écrivant @ (posts, commentaires) : liste de suggestions sous le doigt, et retrouver qui est mentionné dans un texte.
 *   champs concernés : [data-at]        MAAt.resolve("Salut @Lea") → Promise<[uid]>
 * Le lien affiché dans le texte est fait par js/chat/pilot-mentions.js. Dans le chat, la barre de saisie a sa propre liste (js/chat/tk-write.js).
 */
(function () {
  "use strict";
  let C = null, all = null, list = [], pop = null, el = null, from = 0, sel = 0, hits = [];
  const low = (s) => C.normalize(C.MA.mentionToken(s)), esc = (s) => C.esc(String(s == null ? "" : s));
  /** les pilotes ne sont lus qu'au premier « @ » de la visite */
  const load = () => all || (all = window.MA.cols.list("users", { ttl: 600000, limit: 500 }).then((s) => { list = s.map((d) => ({ id: d.id, name: String(d.data().username || ""), avatar: d.data().avatar })).filter((p) => p.name); return list; }, () => { all = null; return []; }));
  async function resolve(text) {
    const toks = C && C.MA.parseMentions(text); if (!toks || !toks.length) return []; await load(); const out = [];
    toks.forEach((t) => { const k = low(t), p = list.find((x) => low(x.name) === k); if (p && !out.includes(p.id)) out.push(p.id); }); return out;
  }
  function close() { if (pop) pop.hidden = true; hits = []; }
  function draw() {
    if (!hits.length || !el || !el.isConnected) { close(); return; }
    if (!pop) { pop = document.createElement("div"); pop.className = "mention-pop at-pop"; pop.setAttribute("role", "listbox"); document.body.appendChild(pop); pop.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-at-i]"); if (b) { e.preventDefault(); pick(Number(b.dataset.atI)); } }); pop.addEventListener("mousedown", (e) => e.preventDefault()); }
    pop.innerHTML = hits.map((p, i) => `<button type="button" role="option" class="${i === sel ? "on" : ""}" data-at-i="${i}" aria-selected="${i === sel}">${C.avatarImg(p.avatar, "po-av s")}<b data-no-i18n>${esc(p.name)}</b></button>`).join(""); pop.hidden = false;
    const r = el.getBoundingClientRect(), w = Math.min(340, innerWidth - 16); pop.style.width = w + "px"; pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + "px";
    const v = window.visualViewport, bottom = v ? v.offsetTop + v.height : innerHeight;
    if (bottom - r.bottom > pop.offsetHeight + 10) { pop.style.top = r.bottom + 6 + "px"; pop.style.bottom = "auto"; } else { pop.style.top = "auto"; pop.style.bottom = innerHeight - r.top + 6 + "px"; }
  }
  function pick(i) {
    const p = hits[i], f = el; if (!p || !f) return; const v = f.value, end = f.selectionStart, add = "@" + C.MA.mentionToken(p.name) + " ";
    f.value = v.slice(0, from) + add + v.slice(end); f.setSelectionRange(from + add.length, from + add.length); close(); f.dispatchEvent(new Event("input", { bubbles: true })); f.focus();
  }
  document.addEventListener("input", (e) => {
    const f = e.target; if (!C || !f.matches || !f.matches("[data-at]")) return;
    const m = /(^|[\s(])@([\p{L}\p{N}_.-]{0,24})$/u.exec(f.value.slice(0, f.selectionStart)); if (!m || !C.user) { close(); return; }
    el = f; from = f.selectionStart - m[2].length - 1; const q = C.normalize(m[2]), at = from;
    load().then(() => { if (el !== f || from !== at || !f.isConnected) return; hits = list.filter((p) => p.id !== C.user.uid && low(p.name).includes(q) && !(window.MABlocks && window.MABlocks.has(p.id))).sort((a, b) => low(b.name).startsWith(q) - low(a.name).startsWith(q) || a.name.localeCompare(b.name, "fr")).slice(0, 5); sel = 0; draw(); });
  });
  document.addEventListener("keydown", (e) => {
    if (!hits.length || !pop || pop.hidden || e.target !== el) return; const k = e.key;
    if (k === "ArrowDown" || k === "ArrowUp") { sel = (sel + (k === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; draw(); } else if (k === "Enter" || k === "Tab") pick(sel); else if (k === "Escape") close(); else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  document.addEventListener("focusout", (e) => { if (e.target === el) setTimeout(() => { if (document.activeElement !== el) close(); }, 150); });
  window.MA.register("At", { resolve });
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; document.addEventListener("ma:route", close); document.addEventListener("ma:auth", () => { all = null; list = []; }); });
})();
