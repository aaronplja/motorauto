/** MOTORAUTO — chat, barre de saisie : texte, photos, vocal, emojis, mentions, réponse, brouillon gardé par conversation. */
(function () {
  "use strict";
  const K = window.MATalkKit, MA = window.MA, esc = MA.esc, T = K.T;
  const narrow = matchMedia("(max-width: 479px)");
  const FACES = ["😀", "😂", "😍", "😎", "🤝", "👏", "🙌", "💪", "🔥", "🏎️", "🏁", "🚗", "⚙️", "🔧", "🛞", "⛽", "💨", "🏆", "👍", "👎", "❤️", "😮", "🤔", "😅", "😭", "🙏", "👀", "💯", "🎉", "✅", "❌", "⚡"];
  let box = null, ta = null, reply = null, files = [], room = null, men = [], mi = 0, canned = null;
  const W = K.write = { mount, load, save, hint, lock, reply: setReply, input: () => ta };
  const $ = (s) => box.querySelector(s), coarse = () => matchMedia("(pointer: coarse)").matches;
  const drafts = { get: (k) => { try { return sessionStorage.getItem("ma_draft_" + k) || ""; } catch (_) { return ""; } }, set: (k, v) => { try { if (v) sessionStorage.setItem("ma_draft_" + k, v); else sessionStorage.removeItem("ma_draft_" + k); } catch (_) { /* ignoré */ } } };

  function mount(el) {
    box = el;
    box.innerHTML = `<div class="tk-bar tk-re-bar" hidden><span><small>${T("Réponse à")} <b data-no-i18n></b></small><i data-no-i18n></i></span><button type="button" data-w="unreply" aria-label="${T("Annuler la réponse")}">${K.ic.close}</button></div>
      <div class="tk-pics" hidden></div><p class="tk-mute" role="status" hidden></p><div class="tk-emo" data-no-icons data-noicons hidden>${FACES.map((e) => `<button type="button" data-face="${e}" aria-label="${e}">${e}</button>`).join("")}</div><div class="tk-men" role="listbox" aria-label="${T("Pilotes à mentionner")}" hidden></div>
      <form class="tk-form" autocomplete="off"><input type="file" accept="image/*" multiple hidden><button type="button" class="tk-ib" data-w="photo" aria-label="${T("Joindre une photo")}">${K.ic.photo}</button><button type="button" class="tk-ib" data-w="canned" aria-label="${T("Réponses rapides")}" hidden>${K.ic.bolt}</button>
        <div class="tk-field"><textarea id="chat-input-message" rows="1" maxlength="1000" aria-label="Message" enterkeyhint="send"></textarea><button type="button" class="tk-ib" data-w="emo" aria-label="${T("Insérer un emoji")}" aria-expanded="false">${K.ic.smile}</button></div>
        <button type="submit" class="tk-go" aria-label="${T("Envoyer")}"><span class="s">${K.ic.send}</span><span class="v">${K.ic.mic}</span></button></form>
      <div class="tk-rec" hidden><button type="button" class="tk-ib" data-w="recx" aria-label="${T("Annuler l'enregistrement")}">${K.ic.trash}</button><span><i></i><b>0:00</b><small>${T("Enregistrement…")}</small></span><button type="button" class="tk-go on" data-w="recok" aria-label="${T("Envoyer le message vocal")}">${K.ic.send}</button></div>`;
    ta = $("textarea");
    // les boutons ne prennent pas le focus : le clavier du téléphone reste ouvert
    box.addEventListener("pointerdown", (e) => { if (e.target.closest("button") && document.activeElement === ta) e.preventDefault(); }); box.addEventListener("mousedown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
    $(".tk-field").addEventListener("click", (e) => { if (e.target === e.currentTarget) ta.focus(); });   // tout le champ réagit au toucher
    box.addEventListener("click", click); $("form").addEventListener("submit", (e) => { e.preventDefault(); if (has()) send(); else record(); });
    $("input[type=file]").addEventListener("change", (e) => { add(Array.from(e.target.files || [])); e.target.value = ""; });
    ta.addEventListener("input", () => { size(); mention(); if (room) room.typing(!!ta.value.trim()); }); ta.addEventListener("click", mention); ta.addEventListener("keydown", keys);
    ta.addEventListener("paste", (e) => { const l = Array.from((e.clipboardData && e.clipboardData.files) || []).filter((f) => /^image\//.test(f.type)); if (l.length) { e.preventDefault(); add(l); } });
  }
  const has = () => !!ta.value.trim() || files.length > 0;
  const state = () => { $(".tk-form .tk-go").classList.toggle("on", has()); $(".tk-form .tk-go").setAttribute("aria-label", T(has() ? "Envoyer" : "Enregistrer un message vocal")); };
  function size() { if (!ta.value) { ta.style.height = ""; state(); return; } if (!ta.offsetParent) { ta.style.height = ""; state(); requestAnimationFrame(() => { if (ta.offsetParent) size(); }); return; } ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 132) + "px"; state(); }
  function hint(name, dm) { const t = narrow.matches ? T("Message…") : dm ? T("Message à") + " " + name : T("Écrire un message"); if (ta.placeholder !== t) ta.placeholder = t; }
  function lock(off) { box.classList.toggle("off", !!off); const m = MA.mute && MA.mute.active(), p = $(".tk-mute"); p.hidden = !m; if (m) p.textContent = MA.mute.message(); $("form").hidden = !!m; }
  function load(r) { room = r; ta.value = drafts.get(r.key); clearReply(); clearFiles(); emo(false); men = []; $(".tk-men").hidden = true; size(); lock(false); if (!coarse()) ta.focus({ preventScroll: true }); if (K.C.isAdmin && !canned) quick(); }
  function save(r) { r.typing(false); drafts.set(r.key, ta.value); stopRec(); room = null; }
  function setReply(id) { const m = room && room.msgs.get(id); if (!m) return; reply = { uid: m.uid, pilot: String(m.pilot || "Pilote").slice(0, 40), text: String(K.snippet(m)).slice(0, 80) }; $(".tk-re-bar b").textContent = reply.pilot; $(".tk-re-bar i").textContent = reply.text; $(".tk-re-bar").hidden = false; ta.focus({ preventScroll: true }); }
  function clearReply() { reply = null; $(".tk-re-bar").hidden = true; }
  // ---- photos
  function add(l) {
    l.forEach((f) => { if (!/^image\//.test(f.type)) MA.toast(T("Seules les images sont acceptées."), "err"); else if (f.size > 20 * 1048576) MA.toast(T("Photo trop lourde (20 Mo maximum)."), "err"); else if (files.length < 6) files.push({ f, u: URL.createObjectURL(f) }); else MA.toast(T("6 photos au maximum à la fois."), "err"); }); pics();
  }
  function pics() { const p = $(".tk-pics"); p.hidden = !files.length; p.innerHTML = files.map((x, i) => `<span><img src="${esc(x.u)}" alt=""><button type="button" data-w="unpic" data-i="${i}" aria-label="${T("Retirer la photo")}">${K.ic.close}</button></span>`).join(""); state(); }
  function clearFiles() { files.forEach((x) => URL.revokeObjectURL(x.u)); files = []; pics(); }
  // ---- envoi : la barre se vide tout de suite, le message s'affiche tout de suite ; en cas de refus, le texte revient
  function send() {
    const r = room, text = ta.value.trim().slice(0, 1000), rep = reply, l = files.map((x) => x.f); if (!r || (!text && !l.length)) return; if (MA.mute && MA.mute.active()) { MA.toast(MA.mute.message(), "err"); return; }
    ta.value = ""; r.typing(false); drafts.set(r.key, ""); clearReply(); clearFiles(); emo(false); $(".tk-men").hidden = true; men = []; size();
    if (l.length) { (async () => { for (let i = 0; i < l.length; i++) await r.sendPhoto(l[i], i === 0 ? text : "", i === 0 ? rep : null); })(); K.view.toEnd(); return; }
    r.send({ text }, rep).catch((e) => { if (room === r && !ta.value) { ta.value = text; size(); } else drafts.set(r.key, text); MA.toast(T("Message non envoyé.") + (e.code === "permission-denied" ? " " + T("Action refusée par les règles de sécurité.") : ""), "err"); });
  }
  // ---- emojis et réponses rapides
  function emo(on) { $(".tk-emo").hidden = !on; $('[data-w="emo"]').setAttribute("aria-expanded", String(!!on)); }
  function insert(s) { const a = ta.selectionStart == null ? ta.value.length : ta.selectionStart, b = ta.selectionEnd == null ? a : ta.selectionEnd; ta.value = (ta.value.slice(0, a) + s + ta.value.slice(b)).slice(0, 1000); ta.selectionStart = ta.selectionEnd = a + s.length; size(); }
  async function quick() { canned = []; try { const s = await K.C.db.collection("canned_replies").limit(50).get(); canned = s.docs.map((d) => d.data()).filter((c) => c.title && c.text); } catch (_) { /* facultatif */ } $('[data-w="canned"]').hidden = !canned.length; }
  function click(e) {
    const f = e.target.closest("[data-face]"); if (f) { insert(f.dataset.face); return; } const mb = e.target.closest("[data-mi]"); if (mb) { pick(Number(mb.dataset.mi)); return; }
    const b = e.target.closest("[data-w]"); if (!b) return; const a = b.dataset.w;
    if (a === "photo") $("input[type=file]").click(); else if (a === "emo") emo($(".tk-emo").hidden); else if (a === "unreply") clearReply(); else if (a === "unpic") { const x = files.splice(Number(b.dataset.i), 1)[0]; if (x) URL.revokeObjectURL(x.u); pics(); }
    else if (a === "recx") stopRec(); else if (a === "recok") sendRec(); else if (a === "canned") K.menu.list(T("Réponses rapides"), canned.map((c) => [c.title, () => { insert((ta.value ? "\n" : "") + c.text); ta.focus(); }]));
  }
  // ---- mentions @pilote (les #voitures sont gérées par js/chat/mentions.js)
  function mention() {
    const m = /(^|\s)@([\p{L}\p{N}_.-]{0,24})$/u.exec(ta.value.slice(0, ta.selectionStart)), p = $(".tk-men"); if (!m || !room || room.c.type === "private") { p.hidden = true; men = []; return; }
    K.allPilots(); const n = m[2].toLowerCase(); men = K.people().filter((x) => MA.mentionToken(x.username).toLowerCase().startsWith(n)).slice(0, 5); mi = 0; p.hidden = !men.length;
    p.innerHTML = men.map((x, i) => `<button type="button" role="option" data-mi="${i}" class="${i ? "" : "on"}"><img class="tk-av" src="${esc(K.avatar(x.id))}" alt="" data-fallback="avatar"><span data-no-i18n>${esc(x.username)}</span></button>`).join("");
  }
  function pick(i) { const x = men[i]; if (!x) return; const at = ta.selectionStart, a = ta.value.slice(0, at).replace(/@([\p{L}\p{N}_.-]{0,24})$/u, "@" + MA.mentionToken(x.username) + " "); ta.value = a + ta.value.slice(at); ta.setSelectionRange(a.length, a.length); men = []; $(".tk-men").hidden = true; ta.focus(); size(); }
  function keys(e) {
    if (men.length) { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); mi = (mi + (e.key === "ArrowDown" ? 1 : -1) + men.length) % men.length; box.querySelectorAll("[data-mi]").forEach((b, i) => b.classList.toggle("on", i === mi)); return; } if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(mi); return; } if (e.key === "Escape") { men = []; $(".tk-men").hidden = true; e.stopPropagation(); return; } }
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !coarse()) { e.preventDefault(); if (has()) send(); } else if (e.key === "Escape" && reply) { clearReply(); e.stopPropagation(); }
  }
  // ---- vocal
  const v = { rec: null, chunks: [], t0: 0, tm: 0, st: null, busy: false };
  async function record() {
    if (v.rec || v.busy || !room) return; if (MA.mute && MA.mute.active()) { MA.toast(MA.mute.message(), "err"); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { MA.toast(T("L'enregistrement vocal n'est pas disponible sur ce navigateur."), "err"); return; }
    v.busy = true;
    try {
      v.st = await navigator.mediaDevices.getUserMedia({ audio: true }); if (!room) { v.st.getTracks().forEach((t) => t.stop()); v.busy = false; return; }
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || "";
      v.chunks = []; v.rec = new MediaRecorder(v.st, mime ? { mimeType: mime } : undefined); v.rec.ondataavailable = (e) => { if (e.data && e.data.size) v.chunks.push(e.data); }; v.rec.start(250); v.t0 = Date.now();
      $(".tk-rec").hidden = false; $("form").hidden = true; const out = $(".tk-rec b"); out.textContent = "0:00"; v.tm = setInterval(() => { const ms = Date.now() - v.t0; out.textContent = K.sec(ms); if (ms >= 120000) sendRec(); }, 250);
    } catch (e) { MA.toast(T(e && e.name === "NotAllowedError" ? "Autorise le micro dans ton navigateur pour envoyer un vocal." : "Micro indisponible."), "err"); free(); }
    v.busy = false;
  }
  function free() { clearInterval(v.tm); if (v.st) v.st.getTracks().forEach((t) => t.stop()); v.st = null; v.rec = null; $(".tk-rec").hidden = true; $("form").hidden = !!(MA.mute && MA.mute.active()); }
  function stopRec() { const r = v.rec; if (r && r.state !== "inactive") { r.onstop = null; r.stop(); } if (r || v.st) free(); }
  function sendRec() {
    const r = v.rec, to = room, rep = reply; if (!r || !to) return; const ms = Date.now() - v.t0, type = (r.mimeType || "audio/webm").split(";")[0];
    r.onstop = () => { const blob = new Blob(v.chunks, { type }); v.chunks = []; if (ms < 700 || blob.size < 500) { MA.toast(T("Message trop court."), "err"); return; } to.sendVoice(blob, ms, rep).catch(() => MA.toast(T("Vocal non envoyé."), "err")); }; r.stop(); clearReply(); free();
  }
})();
