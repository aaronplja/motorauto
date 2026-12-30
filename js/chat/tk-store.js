/**
 * MOTORAUTO — chat, données. Aucune ligne d'affichage ici.
 *   global_chat · custom_channels/{id}/messages · clubs/{id}/chat · private_chats/{uidA_uidB}/messages
 *   résumé des privés : private_chats/{id} = { uids, lastUid, lastName, lastText, lastAt } ; « vu » : …/seen/{uid} = { at, name? } (global_seen pour le salon général)
 * Une conversation (Room) garde ses messages en mémoire : la rouvrir est instantané. Seuls les 40 derniers messages sont écoutés en direct ;
 * les plus anciens sont lus par paquets en remontant.
 */
(function () {
  "use strict";
  const MA = window.MA, PAGE = 40;
  const K = window.MATalkKit = { C: null, PAGE, EMO: ["👍", "❤️", "🔥", "🏎️", "🏁"], rooms: new Map(), convs: new Map(), clubs: [], pilots: new Map(), seenBy: new Map(), on: {} };
  const T = K.T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const locale = () => (window.MAI18n && window.MAI18n.locale ? window.MAI18n.locale() : "fr-FR");
  K.emit = (n, x) => (K.on[n] || []).forEach((f) => { try { f(x); } catch (e) { console.error("Chat :", e); } });
  K.when = (n, f) => { (K.on[n] = K.on[n] || []).push(f); };
  K.me = () => (K.C && K.C.user ? K.C.user.uid : "");
  K.myName = () => String((K.C.profile && K.C.profile.username) || (K.C.user && K.C.user.displayName) || "Pilote").slice(0, 40);
  K.ms = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : Number(t) || 0);
  K.at = (m) => K.ms(m.timestamp) || m.localAt || Date.now();
  const stamp = () => K.C.FieldValue.serverTimestamp();

  // ------------------------------------------------------------------ adresses
  K.key = (c) => MA.chatKey(c);
  K.sub = (c) => (c.type === "global" ? "global" : c.type === "private" ? "dm/" + encodeURIComponent(c.id) : c.type + "/" + encodeURIComponent(c.id));
  K.href = (c) => "#/chat/" + K.sub(c);
  K.link = (c) => "chat.html#" + K.sub(c);   // forme enregistrée dans les notifications (inchangée)
  K.parse = (sub) => {
    const m = /^(global|channel|club|dm)(?:\/(.+))?$/.exec(String(sub || "")); if (!m) return null;
    let id = m[2] || ""; try { id = decodeURIComponent(id); } catch (_) { /* déjà décodé */ }
    if (m[1] === "global") return { type: "global", id: "global" };
    return id ? { type: m[1] === "dm" ? "private" : m[1], id } : null;
  };
  const pairId = (uid) => [K.me(), uid].sort().join("_");
  const base = (c) => (c.type === "channel" ? K.C.db.collection("custom_channels").doc(c.id) : c.type === "club" ? K.C.db.collection("clubs").doc(c.id) : K.C.db.collection("private_chats").doc(pairId(c.id)));
  K.col = (c) => (c.type === "global" ? K.C.db.collection("global_chat") : base(c).collection(c.type === "club" ? "chat" : "messages"));
  const seenCol = (c) => (c.type === "global" ? K.C.db.collection("global_seen") : base(c).collection("seen"));

  // ------------------------------------------------------------------ dates
  K.time = (t) => new Date(t).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
  K.day = (t) => {
    const d = new Date(t), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
    if (d.toDateString() === n.toDateString()) return T("Aujourd'hui"); if (d.toDateString() === y.toDateString()) return T("Hier");
    return d.toLocaleDateString(locale(), Object.assign({ weekday: "long", day: "numeric", month: "long" }, d.getFullYear() === n.getFullYear() ? {} : { year: "numeric" }));
  };
  /** heure courte de la liste : 14:32 · hier · lun. · 12 nov. */
  K.short = (t) => {
    if (!t) return ""; const d = new Date(t), n = new Date(), days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    return days <= 0 ? K.time(t) : days === 1 ? T("Hier") : days < 7 ? d.toLocaleDateString(locale(), { weekday: "short" }) : d.toLocaleDateString(locale(), { day: "numeric", month: "short" });
  };

  // ------------------------------------------------------------------ pilotes, canaux, clubs
  K.pilot = async (uid) => {
    if (!uid || uid === K.me() || K.pilots.has(uid)) return K.pilots.get(uid) || null;
    try { const d = await K.C.db.collection("users").doc(uid).get(); if (!d.exists) return null; const p = Object.assign({}, d.data(), { id: uid }); K.pilots.set(uid, p); K.emit("people"); return p; } catch (_) { return null; }
  };
  let all = null;
  /** toute la liste des pilotes : seulement quand on écrit à quelqu'un de nouveau ou qu'on mentionne */
  K.allPilots = () => all || (all = window.MA.cols.list("users", { ttl: 600000, limit: 500 }).then((s) => { s.forEach((d) => K.pilots.set(d.id, Object.assign({}, d.data(), { id: d.id }))); K.emit("people"); }).catch(() => { all = null; }));
  K.people = () => Array.from(K.pilots.values()).filter((p) => p.id !== K.me() && p.username && !K.blocked(p.id)).sort((a, b) => String(a.username).localeCompare(String(b.username), "fr"));
  K.blocked = (uid) => !!(window.MABlocks && uid !== K.me() && window.MABlocks.has(uid));
  K.avatar = (uid, stored) => { const p = uid === K.me() ? K.C.profile : K.pilots.get(uid); return K.C.safeUrl(p && p.avatar) || K.C.safeUrl(stored) || MA.FALLBACK_AVATAR; };
  K.club = (id) => K.clubs.find((k) => k.id === id) || null;
  K.name = (c) => {
    if (c.type === "global") return T("Salon général");
    if (c.type === "channel") { const f = MA.unread.channels().find((x) => x.id === c.id); return f ? f.name : c.id; }
    if (c.type === "club") { const k = K.club(c.id); return k ? k.name : "Club"; }
    const p = K.pilots.get(c.id), v = K.convs.get(c.id); return (p && p.username) || (v && v.otherName) || "Pilote";
  };
  K.staff = (c) => { if (K.C.isAdmin) return true; const k = c.type === "club" ? K.club(c.id) : null; return !!(k && (k.ownerUid === K.me() || k.viceUid === K.me())); };
  K.loadClubs = async () => {
    const out = new Map(), put = (d, mine) => { if (d && d.exists !== false && d.data().chatEnabled && !out.has(d.id)) out.set(d.id, Object.assign({}, d.data(), { id: d.id, mine, name: d.data().chatName || d.data().name || "Club" })); };
    try {
      const mem = await K.C.db.collection("club_members").where("uid", "==", K.me()).limit(50).get();
      (await Promise.all(mem.docs.map((d) => K.C.db.collection("clubs").doc(d.data().clubId).get().catch(() => null)))).forEach((d) => put(d, true));
      if (K.C.isAdmin) (await K.C.db.collection("clubs").where("chatEnabled", "==", true).limit(100).get()).forEach((d) => put(d, false));
    } catch (e) { console.warn("Canaux de club :", e.code || e.message); }
    K.clubs = Array.from(out.values()).sort((a, b) => a.name.localeCompare(b.name, "fr")); K.emit("lists");
  };

  // ------------------------------------------------------------------ liste des conversations privées
  let stopConvs = null; const seenSubs = new Map();
  K.watchConvs = () => {
    if (stopConvs) stopConvs();
    stopConvs = K.C.db.collection("private_chats").where("uids", "array-contains", K.me()).onSnapshot((snap) => {
      const next = new Map();
      snap.forEach((d) => {
        const v = d.data({ serverTimestamps: "estimate" }), other = (v.uids || []).find((u) => u !== K.me()); if (!other) return;
        next.set(other, { other, otherName: v.lastUid !== K.me() ? v.lastName || "" : (K.convs.get(other) || {}).otherName || "", lastUid: v.lastUid, lastText: v.lastText || "", lastAt: K.ms(v.lastAt) || Date.now() });
      });
      K.convs = next; K.convsReady = true;
      const recent = Array.from(next.values()).sort((a, b) => b.lastAt - a.lastAt).slice(0, 60);
      recent.forEach((c) => { MA.unread.watch("dm:" + c.other, K.col({ type: "private", id: c.other })); K.pilot(c.other); });
      // « Vu » dans la liste : utile seulement quand le dernier message est de moi
      recent.slice(0, 25).filter((c) => c.lastUid === K.me() && !seenSubs.has(c.other)).forEach((c) => { seenSubs.set(c.other, seenCol({ type: "private", id: c.other }).doc(c.other).onSnapshot((s) => { K.seenBy.set(c.other, s.exists ? K.ms(s.data().at) : 0); K.emit("lists"); }, () => {})); });
      K.emit("lists");
    }, (e) => { console.warn("Conversations indisponibles :", e.message); K.convsReady = true; K.emit("lists"); });
  };
  function summary(c, last, lastUid, lastName) {
    if (c.type !== "private") return; const ids = [K.me(), c.id].sort();
    K.C.db.collection("private_chats").doc(ids.join("_")).set({ uids: ids, lastUid, lastName: String(lastName).slice(0, 40), lastText: String(last || "").replace(/\s+/g, " ").slice(0, 120), lastAt: stamp() }, { merge: true }).catch(() => {});
  }
  K.snippet = (m) => (m.text && m.share && m.share.k === "story" ? "⭕ " + m.text : m.text || (m.share ? (m.share.k === "pack" ? "🎴 " + (m.share.x || "Pack") : (m.share.k === "story" ? "⭕ Story de " : "🖼️ Post de ") + (m.share.n || "Pilote")) : m.mediaUrl ? "📷 Photo" : m.audioUrl ? "🎤 Message vocal" : m.tradeId ? "🃏 Proposition d'échange" : m.battleId ? "⚔️ Bataille de cartes" : m.carName ? (m.cardRarity ? "🃏 " : "🚗 ") + m.carName : ""));

  // ------------------------------------------------------------------ conversation
  function Room(c) { this.c = c; this.key = K.key(c); this.msgs = new Map(); this.uploads = []; this.group = new Map(); this.seenAt = 0; this.ready = false; this.more = false; this.busy = false; this.err = ""; this.since = 0; this.stops = []; this.stopT = 0; this.typers = new Map(); }
  Room.prototype.list = function () { return Array.from(this.msgs.values()).sort((a, b) => K.at(a) - K.at(b) || (a.id < b.id ? -1 : 1)); };
  Room.prototype.put = function (d) { this.msgs.set(d.id, Object.assign({}, d.data({ serverTimestamps: "estimate" }), { id: d.id, wait: !!(d.metadata && d.metadata.hasPendingWrites) })); };
  Room.prototype.start = function () {
    clearTimeout(this.stopT); if (this.stops.length) return; const c = this.c; this.err = "";
    this.stops.push(K.col(c).orderBy("timestamp", "desc").limit(PAGE).onSnapshot({ includeMetadataChanges: true }, (snap) => {
      if (snap.metadata && snap.metadata.fromCache && snap.empty && navigator.onLine !== false) return;   // cache vide : on attend le serveur (jamais « aucun message » puis les messages)
      const first = !this.ready, docs = snap.docs, floor = docs.length >= PAGE ? K.ms((docs[docs.length - 1].data({ serverTimestamps: "estimate" }) || {}).timestamp) : 0;
      if (first) {   // reprise : on garde les anciens messages déjà lus, sauf si trop de nouveaux sont arrivés entre-temps (il y aurait un trou)
        const live = new Set(docs.map((d) => d.id)), joined = docs.some((d) => this.msgs.has(d.id));
        this.msgs.forEach((m, id) => { if (!live.has(id) && (!joined || K.at(m) >= floor)) this.msgs.delete(id); });
        this.more = this.msgs.size > docs.length ? this.more : docs.length >= PAGE; docs.forEach((d) => this.put(d));
      }
      // un message sorti de la fenêtre des 40 derniers n'est pas supprimé : on le garde ; un message récent retiré, lui, l'est vraiment
      else snap.docChanges({ includeMetadataChanges: true }).forEach((ch) => { if (ch.type !== "removed") this.put(ch.doc); else { const m = this.msgs.get(ch.doc.id); if (m && !(floor && K.at(m) <= floor)) this.msgs.delete(ch.doc.id); } });
      this.ready = true; this.err = ""; K.emit("room", this);
    }, (e) => { console.error("Chat :", e); this.err = e.code === "permission-denied" ? "Tu n'as pas accès à ces messages." : "Vérifie ta connexion, puis réessaie."; this.stop(); K.emit("room", this); }));
    if (c.type === "private") this.stops.push(seenCol(c).doc(c.id).onSnapshot((d) => { this.seenAt = d.exists ? K.ms(d.data().at) : 0; this.writing(c.id, d.exists && d.data(), ""); K.emit("seen", this); }, () => {}));
    else this.stops.push(seenCol(c).limit(200).onSnapshot((s) => { const g = new Map(); s.forEach((d) => { const v = d.data(), at = K.ms(v.at); if (at) g.set(d.id, { at, name: v.name || "Pilote" }); this.writing(d.id, v, v.name || "Pilote"); }); this.group = g; K.emit("seen", this); }, () => {}));
  };
  Room.prototype.stop = function () { this.typers.forEach((x) => clearTimeout(x.t)); this.typers.clear(); this.stops.forEach((f) => f()); this.stops = []; this.ready = false; };
  /** quittée : on continue d'écouter 2 minutes (retour instantané), puis on libère la connexion mais on garde les messages */
  Room.prototype.rest = function () { clearTimeout(this.stopT); this.stopT = setTimeout(() => this.stop(), 120000); };
  Room.prototype.older = async function () {
    if (this.busy || !this.more || !this.ready) return false; const first = this.list().find((m) => m.timestamp && !m.wait); if (!first) return false;
    this.busy = true;
    try { const s = await K.col(this.c).orderBy("timestamp", "desc").startAfter(first.timestamp).limit(PAGE).get(); s.docs.forEach((d) => { if (!this.msgs.has(d.id)) this.put(d); }); this.more = s.docs.length >= PAGE; }
    catch (_) { /* on réessaiera au prochain défilement */ }
    this.busy = false; K.emit("room", this); return true;
  };
  // ------------------------------------------------------------------ « en train d'écrire »
  // Porté par le document « vu » (w: true) : aucune écoute de plus. Rien n'est envoyé si le pilote masque sa présence.
  const FRESH = 9000, BEAT = 4000; let typT = 0, typRoom = null, typOff = 0;
  Room.prototype.writing = function (uid, v, name) {
    if (uid === K.me()) return; const old = this.typers.get(uid); if (old) clearTimeout(old.t); this.typers.delete(uid);
    if (!v || v.w !== true || K.blocked(uid) || Math.abs(Date.now() - (K.ms(v.at) || Date.now())) > 20000) return;
    this.typers.set(uid, { name, t: setTimeout(() => { this.typers.delete(uid); K.emit("seen", this); }, FRESH) });
  };
  const mark = (r, w) => seenCol(r.c).doc(K.me()).set(Object.assign({ at: stamp() }, r.c.type === "private" ? {} : { name: K.myName() }, w ? { w: true } : {})).catch(() => {});
  /** à chaque frappe (on = true) : au plus une écriture toutes les 4 s ; arrêt après l'envoi, un champ vidé ou 6 s sans frappe */
  Room.prototype.typing = function (on) {
    clearTimeout(typOff); if (on && window.MAPresence && window.MAPresence.isHidden()) return;
    if (!on) { if (typRoom === this) { typRoom = null; typT = 0; mark(this, false); } return; }
    if (typRoom && typRoom !== this) typRoom.typing(false);
    typOff = setTimeout(() => this.typing(false), 6000); if (typRoom === this && Date.now() - typT < BEAT) return; typRoom = this; typT = Date.now(); mark(this, true);
  };
  let seenT = 0, seenKey = "";
  /** « vu » : au plus une écriture toutes les 4 s, seulement si la page est regardée */
  Room.prototype.markSeen = function () {
    if (document.hidden || (seenKey === this.key && Date.now() - seenT < 4000)) return; seenT = Date.now(); seenKey = this.key;
    seenCol(this.c).doc(K.me()).set(Object.assign({ at: stamp() }, this.c.type === "private" ? {} : { name: K.myName() }, typRoom === this ? { w: true } : {})).catch(() => {});
  };
  K.room = (c) => { const k = K.key(c); let r = K.rooms.get(k); if (!r) { r = new Room(c); K.rooms.set(k, r); } else r.c = c; return r; };

  // ------------------------------------------------------------------ écrire
  Room.prototype.send = function (extra, replyTo) {
    const m = Object.assign({ uid: K.me(), pilot: K.myName(), avatar: K.C.safeUrl(K.C.profile && K.C.profile.avatar) || "", text: "", mediaUrl: "", replyTo: replyTo || null, reactions: {}, timestamp: stamp() }, extra), p = K.col(this.c).add(m);   // affiché tout de suite, confirmé par le serveur ensuite
    p.then(() => { summary(this.c, K.snippet(m), K.me(), K.myName()); this.notify(K.snippet(m), m.text, replyTo); }).catch(() => {});
    return p;
  };
  Room.prototype.notify = function (snip, text, replyTo) {
    const from = K.myName();
    if (this.c.type === "private") { MA.notif.send(this.c.id, { type: "dm", from, text: snip, link: K.link({ type: "private", id: K.me() }) }, "dm_" + K.me()); return; }
    const done = new Set([K.me()]), link = K.link(this.c), tell = (uid, type) => { if (uid && !done.has(uid)) { done.add(uid); MA.notif.send(uid, { type, from, text: snip, link }); } };
    if (replyTo) tell(replyTo.uid, "reply");
    MA.parseMentions(text || "").forEach((tok) => { const p = K.people().find((x) => MA.mentionToken(x.username).toLowerCase() === tok); if (p) tell(p.id, "mention"); });
  };
  Room.prototype.react = function (id, emo) {
    const m = this.msgs.get(id); if (!m || !K.EMO.includes(emo)) return; const u = K.me(), was = ((m.reactions || {})[emo] || []), on = was.includes(u), prev = m.reactions, FP = window.MAFB.FieldPath;
    m.reactions = Object.assign({}, prev, { [emo]: on ? was.filter((x) => x !== u) : was.concat(u) }); K.emit("room", this);
    K.col(this.c).doc(id).update(new FP("reactions", emo), on ? K.C.FieldValue.arrayRemove(u) : K.C.FieldValue.arrayUnion(u)).catch(() => { m.reactions = prev; K.emit("room", this); MA.toast(T("Réaction impossible."), "err"); });
  };
  Room.prototype.remove = async function (id) {
    const m = this.msgs.get(id); if (!m || !(m.uid === K.me() || K.staff(this.c))) return; const l = this.list(), last = l[l.length - 1].id === id, before = l[l.length - 2];
    this.msgs.delete(id); K.emit("room", this);
    try {
      await K.col(this.c).doc(id).delete(); if (last) summary(this.c, before ? K.snippet(before) : "", before && [K.me(), this.c.id].includes(before.uid) ? before.uid : K.me(), before ? before.pilot || "Pilote" : K.myName());
      if (K.C.isAdmin && m.uid !== K.me()) K.C.db.collection("admin_log").add({ by: K.me(), byName: K.myName(), action: "chat-delete", target: String(m.uid || ""), targetName: String(m.pilot || "").slice(0, 80), detail: String(K.snippet(m)).slice(0, 120), createdAt: stamp() }).catch(() => {});
    } catch (e) { this.msgs.set(id, m); K.emit("room", this); MA.toast(T("Suppression impossible."), "err"); }
  };
  Room.prototype.report = function (id, reason, details) {
    const m = this.msgs.get(id); return K.C.db.collection("reports").doc(K.me() + "_" + id).set({ msgPath: K.col(this.c).doc(id).path.slice(0, 200), msgId: id, msgUid: m.uid || "", msgPilot: String(m.pilot || "Pilote").slice(0, 40), msgText: String(K.snippet(m)).slice(0, 300), reporterUid: K.me(), reporter: K.myName(), reason, details: String(details || "").trim().slice(0, 200), status: "open", createdAt: stamp() });
  };
  const upload = (path, blob, type, prog) => new Promise((ok, no) => { const ref = K.C.storage.ref(path), t = ref.put(blob, { contentType: type }); if (t && t.on) t.on("state_changed", (s) => prog && prog(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0), no, () => ref.getDownloadURL().then(ok, no)); else Promise.resolve(t).then(() => ref.getDownloadURL()).then(ok, no); });
  const rnd = () => Date.now() + "_" + Math.random().toString(36).slice(2, 8);
  K.localImg = new Map();   // adresse en ligne → image locale déjà affichée : pas de clignotement quand la photo arrive en ligne
  Room.prototype.sendPhoto = async function (file, text, replyTo) {
    const native = /^image\/(jpeg|png|webp|gif)$/.test(file.type), up = { id: "up" + rnd(), url: URL.createObjectURL(file), text, p: 0, at: Date.now() }; this.uploads.push(up); K.emit("room", this);
    try {
      const blob = native ? file : await MA.resizeImage(file, 4096, .9); if (blob.size >= 20 * 1048576) throw new Error(T("Photo trop lourde (20 Mo maximum)."));
      const url = await upload(`chat_media/${K.me()}/${rnd()}.${native ? file.type.split("/")[1].replace("jpeg", "jpg") : "jpg"}`, blob, native ? file.type : "image/jpeg", (p) => { up.p = p; K.emit("progress", up); });
      K.localImg.set(url, up.url); this.uploads = this.uploads.filter((x) => x !== up); await this.send({ text, mediaUrl: url }, replyTo);
    } catch (e) { this.uploads = this.uploads.filter((x) => x !== up); K.emit("room", this); MA.toast(T("Photo non envoyée.") + " " + (e.code ? "" : e.message || ""), "err"); }
  };
  Room.prototype.sendVoice = async function (blob, ms, replyTo) {
    const ext = /mp4/.test(blob.type) ? "m4a" : /ogg/.test(blob.type) ? "ogg" : "webm", audioUrl = await upload(`chat_voice/${K.me()}/${rnd()}.${ext}`, blob, blob.type); await this.send({ audioUrl, audioMs: Math.min(120000, ms) }, replyTo);
  };
  /** déconnexion ou changement de compte : tout est oublié */
  K.reset = () => { K.rooms.forEach((r) => { clearTimeout(r.stopT); r.stop(); }); K.rooms.clear(); if (stopConvs) stopConvs(); stopConvs = null; seenSubs.forEach((f) => f()); seenSubs.clear(); K.convs = new Map(); K.convsReady = false; K.clubs = []; K.pilots.clear(); K.seenBy.clear(); all = null; };
})();
