#!/usr/bin/env node
/* Génère les 3 maquettes de la phase 1 (fichiers HTML autonomes : polices et rotor intégrés).
   Usage : node docs/maquettes/_build.js */
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "..");
const b64 = (f) => fs.readFileSync(path.join(root, "fonts", f)).toString("base64");
const ROTOR = fs.readFileSync(path.join(__dirname, "rotor-path.txt"), "utf8").trim();
const FONTS = [
  ["Unbounded", 400, "unbounded-latin-400-normal.woff2"], ["Unbounded", 700, "unbounded-latin-700-normal.woff2"],
  ["Hanken Grotesk", 400, "hanken-grotesk-latin-400-normal.woff2"], ["Hanken Grotesk", 600, "hanken-grotesk-latin-600-normal.woff2"],
  ["Hanken Grotesk", 700, "hanken-grotesk-latin-700-normal.woff2"],
].map(([n, w, f]) => "@font-face{font-family:'" + n + "';font-weight:" + w + ";font-display:swap;src:url(data:font/woff2;base64," + b64(f) + ") format('woff2')}").join("\n");

const ICON = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  crew: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-4 3.4-6 6.5-6s5.9 2 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.4 0 4 1.6 4.6 5"/>',
};
const NAV = [["home", "Garage", "home"], ["catalog", "Le Dépôt", "grid"], ["cards", "Jouer", "play"], ["chat", "Le Spot", "chat"], ["profile", "Le Crew", "crew"]];
const ico = (k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + "</svg>";
const rotor = (cls) => '<svg class="' + cls + '" viewBox="-105 -105 210 210" aria-hidden="true"><use href="#ma-rotor-p"/></svg>';
const car = (cls) => '<svg class="car ' + (cls || "") + '" viewBox="0 0 240 90" aria-hidden="true"><use href="#sedan"/></svg>';
const navItems = (withLabel) => NAV.map(([s, l, i]) => '<button class="nv" data-go="' + s + '" title="' + l + '">' + ico(i) + (withLabel ? "<span>" + l + "</span>" : "") + "</button>").join("");

const DIRS = {
  a: { name: "Pit Lane", tag: "Magazine automobile : très grandes images, titres géants, beaucoup d'air.",
    desc: ["Grille éditoriale façon revue : une grande image par écran et des titres Unbounded énormes.", "Barre haute ancrée avec les entrées en texte ; sur mobile, dock en verre en bas.", "Cartes sans bordure, séparées par de fins filets ; accent rouge sur fond clair Carrara."] },
  b: { name: "Plaque", tag: "Fiche technique : dense, précis, tout est une donnée alignée.",
    desc: ["Interface d'instrument : grille modulaire, filets fins, chiffres en police mono, étiquettes façon plaque d'immatriculation.", "Rail latéral fixe sur ordinateur ; sur mobile, barre du bas pleine avec libellés.", "Accent orange ambre ; idéal pour un catalogue de milliers de fiches."] },
  c: { name: "Néon Bitume", tag: "Immersif et nocturne : verre, halos, grandes cartes arrondies.",
    desc: ["Ambiance parking de nuit : grandes cartes très arrondies, halo de l'accent derrière les voitures.", "Navigation en pilule flottante en verre (haut sur ordinateur, bas sur mobile).", "Accent vert acide (rappel de l'ancien MOTORAUTO) ; le clair reste net et lumineux."] },
};
const ACC = { a: ["#ac1e1e", "#ff5a4a"], b: ["#c25a00", "#ff9a2e"], c: ["#0f8f55", "#3dffa3"] };

function navHTML(d) {
  const brand = '<button class="brand" data-go="home">' + rotor("mark") + '<b class="wm"><i>MOTOR</i>AUTO</b></button>';
  const me = '<button class="me" data-go="profile" title="Ta plaque"><span>AP</span></button>';
  if (d === "a") return '<header class="top">' + brand + '<nav class="topnav">' + navItems(true) + "</nav>" + me + '</header><nav class="dock">' + navItems(false) + "</nav>";
  if (d === "b") return '<aside class="rail">' + brand + "<nav>" + navItems(true) + "</nav>" + me + '</aside><header class="top">' + brand + me + '</header><nav class="bar">' + navItems(true) + "</nav>";
  return '<header class="top">' + brand + '<nav class="pill">' + navItems(true) + "</nav>" + me + '</header><nav class="dock">' + navItems(false) + "</nav>";
}

const carCard = (n, sub, tag) => '<article class="cc" data-go="car"><div class="art">' + car() + (tag ? '<span class="chip">' + tag + "</span>" : "") + '</div><div class="meta"><h3>' + n + "</h3><p>" + sub + "</p></div></article>";
const tcg = (n, ic, ip, lv, own) => '<div class="tc' + (own ? "" : " lock") + '"><div class="tc-top"><span class="ic">' + ic + '</span><span class="ip">' + ip + '</span></div><div class="art">' + car() + '</div><h4>' + n + '</h4><p>' + lv + ' <em>#' + String(100 + n.length * 7).padStart(4, "0") + "</em></p></div>";

function screens(d) {
  const hero = {
    a: '<section class="hero"><p class="kick">Mardi 22 décembre</p><h1>Salut<br>Aaron.</h1><div class="hero-art">' + car() + '</div><div class="hero-row"><button class="btn solid" data-go="cards">Ouvrir un pack</button><button class="btn" data-go="catalog">Fouiller le Dépôt</button></div></section>',
    b: '<section class="hero"><div class="plate">AP-205-GT</div><h1>Garage</h1><div class="kpis"><div><small>Rang run board</small><b>#12</b></div><div><small>Cristaux</small><b>1 240</b></div><div><small>Série</small><b>12 j</b></div><div><small>Cartes</small><b>186 / 1764</b></div></div><div class="hero-art">' + car() + "</div></section>",
    c: '<section class="hero"><div class="halo"></div><p class="kick">Connecté</p><h1>Garage</h1><div class="hero-art">' + car() + '</div><div class="hero-row"><button class="btn solid" data-go="cards">Ouvrir un pack</button><button class="btn" data-go="catalog">Le Dépôt</button></div></section>',
  }[d];
  const home = hero +
    '<section class="blk"><div class="blk-h"><h2>Drops</h2><button class="lnk" data-go="catalog">Tout voir</button></div><div class="rail-h">' +
    carCard("Peugeot 205 GTI 1.9", "1986 · Coupé · 130 ch", "Nouveau") + carCard("Renault Clio 2 R.S. 172", "2000 · Coupé · 172 ch", "Nouveau") + carCard("Mazda MX-5 NB", "1998 · Coupé · 110 ch") + carCard("Honda Civic Type R EP3", "2001 · Coupé · 200 ch") + "</div></section>" +
    '<section class="blk two"><div><div class="blk-h"><h2>Meets</h2></div><ul class="list">' +
    '<li><b>Rassemblement Vienne</b><span>Sam. 9 janv. · 14 h</span></li><li><b>Sortie col du Granier</b><span>Dim. 17 janv. · 9 h</span></li><li><b>Show Youngtimers</b><span>Sam. 6 févr. · 10 h</span></li></ul></div>' +
    '<div><div class="blk-h"><h2>Run board</h2></div><ol class="list rank"><li><b>kev_306</b><span class="mono">1:42.318</span></li><li><b>mx5_nb</b><span class="mono">1:43.071</span></li><li><b>ClioRS</b><span class="mono">1:43.990</span></li></ol></div></section>';
  const catalog = '<section class="blk"><div class="blk-h"><h1 class="pt">Le Dépôt</h1><span class="count mono">1 764 builds</span></div>' +
    '<div class="search"><span>Chercher une marque, un modèle, un code moteur</span></div><div class="pills"><button class="btn solid">Tout</button><button class="btn">Berline</button><button class="btn">Coupé</button><button class="btn">Break</button><button class="btn">Supercar</button><button class="btn">Le Mans</button></div>' +
    '<div class="grid">' + [["Peugeot 205 GTI 1.9", "1986 · 130 ch"], ["Peugeot 205 GTI 1.6", "1984 · 115 ch"], ["Renault Clio 2 R.S. 172", "2000 · 172 ch"], ["Renault Clio 2 R.S. 182", "2002 · 182 ch"], ["Mazda MX-5 NB", "1998 · 110 ch"], ["Mazda MX-5 NBFL", "2001 · 145 ch"], ["BMW M3 E30", "1986 · 200 ch"], ["BMW M3 E36", "1992 · 286 ch"], ["Porsche 911 Carrera 3.2", "1984 · 231 ch"]].map((c) => carCard(c[0], c[1])).join("") + "</div></section>";
  const carp = '<section class="carp"><div class="car-hero">' + car() + '<span class="chip">Fiche n° 0142</span></div><div class="car-head"><p class="kick">Peugeot · 1986 · Coupé</p><h1 class="pt">205 GTI 1.9</h1><div class="hero-row"><button class="btn solid">Ajouter à mon garage</button><button class="btn">Comparer</button></div></div>' +
    '<div class="specs"><div><small>Puissance</small><b>130 ch</b></div><div><small>Couple</small><b>162 Nm</b></div><div><small>Cylindrée</small><b>1 905 cm³</b></div><div><small>0 à 100</small><b>7,9 s</b></div><div><small>IP</small><b>V</b></div><div><small>IC</small><b>B</b></div></div>' +
    '<div class="tabs"><button class="btn solid">Histoire</button><button class="btn">Moteurs</button><button class="btn">Records</button><button class="btn">Anecdotes</button><button class="btn">PRO</button></div>' +
    '<div class="prose"><p>Texte de maquette : l\'histoire propre à cette version s\'affichera ici, rédigée et sourcée. Une fiche correspond désormais à une seule voiture et à une seule version.</p><p class="note">Données de maquette, non reprises sur le site.</p></div></section>';
  const profile = '<section class="prof"><div class="banner">' + car() + '</div><div class="prof-id"><div class="av">AP</div><div><div class="plate">AP-205-GT</div><h1 class="pt">aaronplja</h1><p>Vienne · 205 GTI 1.9 · membre depuis 2025</p></div><button class="btn">Modifier ma plaque</button></div>' +
    '<div class="specs"><div><small>Niveau</small><b>14</b></div><div><small>Chronos</small><b>37</b></div><div><small>Builds</small><b>5</b></div><div><small>Abonnés</small><b>128</b></div></div>' +
    '<div class="blk-h"><h2>Mon garage</h2></div><div class="rail-h">' + carCard("Peugeot 205 GTI 1.9", "Principal") + carCard("Mazda MX-5 NB", "Projet") + carCard("Renault Clio 2 R.S. 172", "Rêve") + "</div></section>";
  const chat = '<section class="chatp"><aside class="rooms"><h2>Le Spot</h2><button class="room on"><b>Général</b><small>12 en ligne</small></button><button class="room"><b>Mécanique</b><small>3 nouveaux</small></button><button class="room"><b>Meets</b><small></small></button><button class="room"><b>kev_306</b><small>Message privé</small></button></aside>' +
    '<div class="conv"><div class="msgs"><div class="m"><i>K</i><div><b>kev_306</b><p>Quelqu\'un a déjà passé la 205 au banc ?</p></div></div><div class="m mine"><div><p>130 ch annoncés, 118 aux roues sur le mien.</p></div></div><div class="m"><i>M</i><div><b>mx5_nb</b><p>Photo du jour, la NB sort de révision \uD83D\uDD25</p><div class="ph">' + car() + '</div></div></div></div><div class="compose"><span>Écrire au Spot</span><button class="btn solid round">Envoyer</button></div></div></section>';
  const cards = '<section class="blk"><div class="blk-h"><h1 class="pt">Jouer</h1><span class="count mono">1 240 cristaux</span></div><div class="pills"><button class="btn solid">Cartes</button><button class="btn">Boutique</button><button class="btn">Jeux</button><button class="btn">Échanges</button><button class="btn">Défis</button></div>' +
    '<div class="progress"><div><b>186</b> sur 1 764 cartes</div><div class="bar-p"><i style="width:10.5%"></i></div></div><div class="grid tcgs">' +
    [["205 GTI 1.9", "B", "V", "Prestige", 1], ["MX-5 NB", "C", "III", "Élite", 1], ["Clio 2 R.S.", "C", "IV", "Élite", 1], ["M3 E30", "A", "V", "Apex", 0], ["911 Carrera", "B", "VI", "Prestige", 1], ["Civic EP3", "D", "IV", "Sport", 1], ["Skyline R34", "A", "VII", "Apex", 0], ["Saxo VTS", "E", "II", "Série", 1]].map((c) => tcg(c[0], c[1], c[2], c[3], c[4])).join("") +
    '</div><div class="pager"><button class="btn round">Précédent</button><span class="mono">Page 1 sur 8</span><button class="btn round">Suivant</button></div></section>';
  const sc = { home, catalog, car: carp, profile, chat, cards };
  return Object.keys(sc).map((k) => '<section class="view" data-s="' + k + '">' + sc[k] + "</section>").join("");
}

const BASE = `
*{box-sizing:border-box;margin:0}html,body{height:100%}body{font:15px/1.5 'Hanken Grotesk',system-ui,sans-serif;background:#d9dde3;color:#111;-webkit-font-smoothing:antialiased}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
.ctl{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px;background:#101216;color:#eef0f3;font-size:13px}
.ctl b{font-family:'Unbounded';font-size:13px;margin-right:6px}.ctl .g{display:flex;gap:4px;padding:3px;border-radius:99px;background:#1d2026}
.ctl button{padding:6px 12px;border-radius:99px;color:#aab0ba}.ctl button.on{background:#eef0f3;color:#101216}
.ctl input[type=color]{width:30px;height:26px;border:0;border-radius:99px;padding:0;background:none}.ctl input[type=range]{width:90px}
.stage{display:flex;justify-content:center;padding:18px 12px 40px}
.frame{position:relative;width:100%;max-width:1360px;height:calc(100vh - 100px);min-height:620px;border-radius:18px;overflow:hidden;background:var(--bg);color:var(--ink);box-shadow:0 30px 80px -30px #000a;transition:max-width .3s}
.mobile .frame{max-width:390px;border-radius:44px;border:9px solid #0b0c0e;height:min(820px,calc(100vh - 100px))}
.app{container-type:inline-size;position:absolute;inset:0;display:flex;flex-direction:column;font-family:'Hanken Grotesk',sans-serif}
.scroll{flex:1;overflow:auto;scroll-behavior:smooth}.view{display:none;animation:in .35s ease both}.view.on{display:block}@keyframes in{from{opacity:0;transform:translateY(8px)}}
h1,h2,h3,h4,.wm,.mono,.kpis b,.specs b{font-family:'Unbounded',sans-serif}.mono{font-variant-numeric:tabular-nums}
.car{width:100%;height:auto;color:var(--accent);display:block}
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:99px;border:1px solid var(--line);background:var(--surf);font-weight:600;font-size:14px;transition:transform .15s,background .2s}
.btn:hover{transform:translateY(-1px)}.btn.solid{background:var(--accent);color:var(--on);border-color:transparent}.btn.round{padding:10px 20px}
.lnk{color:var(--accent);font-weight:700}.chip{position:absolute;left:12px;top:12px;padding:4px 10px;border-radius:99px;background:var(--bg);color:var(--ink);font-size:12px;font-weight:700;border:1px solid var(--line)}
.pt{font-size:clamp(26px,5.4cqw,52px);letter-spacing:-.03em;line-height:1.05}.kick{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--mute);font-weight:700}
.blk{padding:22px 18px}.blk-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:14px}.blk-h h2{font-size:18px;letter-spacing:-.02em}
.count{color:var(--mute);font-size:13px}.search{padding:13px 18px;border-radius:99px;border:1px solid var(--line);background:var(--surf);color:var(--mute);margin:6px 0 14px}
.pills,.tabs,.hero-row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 16px}
.cc{cursor:pointer;display:block}.cc .art{position:relative;aspect-ratio:16/10;display:grid;place-items:center;padding:12% 12%}.cc h3{font-size:14px;letter-spacing:-.02em;margin-top:10px}.cc p{color:var(--mute);font-size:13px}
.rail-h{display:grid;grid-auto-flow:column;grid-auto-columns:min(78%,300px);gap:14px;overflow-x:auto;padding-bottom:6px}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}.list{list-style:none;padding:0;display:grid;gap:8px}.list li{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}.list span{color:var(--mute)}
.two{display:grid;gap:26px}.hero{position:relative;padding:26px 18px 14px;overflow:hidden}.hero h1{font-size:clamp(40px,12cqw,120px);letter-spacing:-.04em;line-height:.95;margin:6px 0 10px}.hero-art{max-width:560px}
.specs{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:var(--line);border-block:1px solid var(--line);margin:14px 0}.specs>div{background:var(--bg);padding:14px 16px}.specs small,.kpis small{display:block;color:var(--mute);font-size:12px}.specs b{font-size:19px}
.prose{padding:0 18px 24px;max-width:70ch;color:var(--soft)}.prose p+p{margin-top:10px}.note{font-size:12px;color:var(--mute)}.carp .car-head,.carp .tabs{padding:0 18px}.car-hero{position:relative;padding:40px 8% 18px;background:var(--tint)}
.prof .banner{padding:30px 14% 6px;background:var(--tint)}.prof-id{display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap;padding:14px 18px}.av{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--on);font:700 22px 'Unbounded';border:4px solid var(--bg);margin-top:-46px}
.prof .blk-h{padding:0 18px}.prof .rail-h{padding:0 18px 24px}.prof .specs{margin-top:0;grid-template-columns:repeat(2,1fr)}.plate{display:inline-block;padding:3px 10px;border-radius:6px;border:2px solid var(--ink);font:700 12px 'Unbounded';letter-spacing:.08em;margin-bottom:6px}
.chatp{display:grid;grid-template-columns:1fr;height:100%;min-height:560px}.rooms{display:flex;gap:8px;padding:12px 14px;overflow-x:auto;border-bottom:1px solid var(--line)}.rooms h2{display:none}.room{padding:8px 14px;border-radius:99px;border:1px solid var(--line);white-space:nowrap;text-align:left}.room.on{background:var(--accent);color:var(--on)}.room small{display:block;font-size:11px;opacity:.7}
.conv{display:flex;flex-direction:column;min-height:480px}.msgs{flex:1;padding:16px;display:grid;gap:14px;align-content:start}.m{display:flex;gap:10px;max-width:84%}.m i{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--tint);font:700 13px 'Unbounded';flex:none}.m b{font-size:12px;color:var(--mute)}.m p{padding:10px 14px;border-radius:18px;background:var(--surf);border:1px solid var(--line)}.m.mine{margin-left:auto;justify-content:flex-end}.m.mine p{background:var(--accent);color:var(--on);border-color:transparent}.ph{margin-top:6px;border-radius:16px;background:var(--tint);padding:14px 22%}
.compose{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:12px;padding:6px 6px 6px 18px;border-radius:99px;border:1px solid var(--line);background:var(--surf);color:var(--mute)}
.progress{margin:6px 0 16px}.bar-p{height:8px;border-radius:99px;background:var(--line);margin-top:8px;overflow:hidden}.bar-p i{display:block;height:100%;background:var(--accent);border-radius:99px}
.tc{border-radius:18px;padding:12px;background:var(--surf);border:1px solid var(--line);position:relative}.tc.lock{opacity:.45;filter:grayscale(1)}.tc-top{display:flex;justify-content:space-between;font:700 13px 'Unbounded'}.tc .ip{color:var(--accent)}.tc .art{padding:10% 6%;position:relative;aspect-ratio:auto}.tc h4{font-size:13px}.tc p{font-size:12px;color:var(--mute)}.tc em{font-style:normal}.pager{display:flex;justify-content:space-between;align-items:center;margin-top:18px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;flex:none;z-index:5}.brand{display:flex;align-items:center;gap:9px}.mark{width:26px;height:26px;color:var(--accent);fill:currentColor}.wm{font-size:14px;letter-spacing:-.02em}.wm i{font-style:normal;color:var(--accent)}
.nv{display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:99px;color:var(--soft);transition:.2s}.nv svg{width:22px;height:22px;flex:none}.nv.on{color:var(--on);background:var(--accent)}.me{width:38px;height:38px;border-radius:50%;background:var(--surf);border:1px solid var(--line);font:700 12px 'Unbounded'}
.topnav,.rail,.pill,.bar,.dock{display:none}.dock,.bar{position:absolute;z-index:6}
.splash{position:absolute;inset:0;z-index:20;background:var(--bg);display:grid;place-items:center;overflow:hidden;transition:opacity .5s,visibility .5s}.splash.off{opacity:0;visibility:hidden}
.splash .giant{position:absolute;width:150%;max-width:1100px;aspect-ratio:1;left:50%;top:38%;translate:-50% -50%;color:var(--accent);opacity:.18;fill:currentColor;animation:spin 6s linear infinite}
.splash .wm{font-size:clamp(26px,8cqw,56px);position:relative}.splash small{position:absolute;bottom:9%;color:var(--mute);letter-spacing:.14em;text-transform:uppercase;font-size:11px}@keyframes spin{to{rotate:360deg}}
.mobile .app{--cw:1}.foot{padding:26px 18px 120px;color:var(--mute);font-size:12px}
@container (min-width:820px){.grid{grid-template-columns:repeat(4,1fr)}.two{grid-template-columns:1fr 1fr}.rail-h{grid-auto-columns:260px}.chatp{grid-template-columns:260px 1fr}.rooms{flex-direction:column;border-bottom:0;border-right:1px solid var(--line);padding:18px}.rooms h2{display:block;margin-bottom:8px}.m{max-width:60%}.specs{grid-template-columns:repeat(6,1fr)}.prof .specs{grid-template-columns:repeat(4,1fr)}.tcgs{grid-template-columns:repeat(6,1fr)}.blk,.hero{padding-inline:36px}.carp .car-head,.carp .tabs,.prof-id,.prof .blk-h,.prof .rail-h,.prose{padding-inline:36px}}
`;

const DIRCSS = {
  a: `
.app{--r:28px}.cc .art{background:var(--tint);border-radius:var(--r)}.cc:hover .art{transform:translateY(-3px)}.cc .art{transition:.25s}.tc{border-radius:24px}
.hero h1{font-size:clamp(56px,17cqw,200px)}.hero-art{position:absolute;right:-8%;bottom:70px;width:62%;opacity:.95}.hero{min-height:420px}
.top{border-bottom:1px solid var(--line);background:var(--bg)}.dock{display:flex;left:50%;bottom:14px;translate:-50% 0;gap:2px;padding:6px;border-radius:99px;background:color-mix(in srgb,var(--surf) 62%,transparent);backdrop-filter:blur(18px) saturate(1.5);border:1px solid var(--line);box-shadow:0 14px 40px -14px #0008}
.dock .nv{padding:12px 16px}.dock .nv.on{background:var(--ink);color:var(--bg)}.top .me{display:grid;place-items:center}
@container (min-width:820px){.dock{display:none}.topnav{display:flex;gap:2px}.topnav .nv.on{background:none;color:var(--accent);box-shadow:inset 0 -2px 0 var(--accent);border-radius:0}.hero{min-height:520px}.hero-art{right:2%;width:46%}.foot{padding-bottom:40px}}
@container (max-width:819px){.hero-art{position:relative;right:auto;bottom:auto;width:100%;margin:0 0 10px}.hero{min-height:0}}`,
  b: `
.app{--r:12px;font-feature-settings:'tnum'}.cc .art{border:1px solid var(--line);border-radius:var(--r);background:repeating-linear-gradient(0deg,transparent 0 23px,var(--line) 23px 24px),var(--surf);background-blend-mode:normal}
.cc h3{font-size:13px}.btn{border-radius:99px}.blk-h h2,.kick{font-family:ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:.1em;font-size:12px}
.hero{padding-top:22px}.hero h1{font-size:clamp(34px,8cqw,64px)}.kpis{display:grid;grid-template-columns:repeat(2,1fr);gap:1px;background:var(--line);border:1px solid var(--line);border-radius:var(--r);overflow:hidden;margin:14px 0}.kpis>div{background:var(--surf);padding:14px}.kpis b{font-size:22px}.hero-art{max-width:420px;margin:10px 0}
.top{border-bottom:1px solid var(--line);background:var(--surf)}.bar{display:flex;left:0;right:0;bottom:0;background:var(--surf);border-top:1px solid var(--line);padding:6px 6px 10px;justify-content:space-around}.bar .nv{flex-direction:column;gap:2px;padding:6px 8px;font-size:11px;border-radius:12px;background:none;color:var(--soft)}.bar .nv.on{color:var(--accent);background:var(--tint)}
.specs{border:1px solid var(--line);border-radius:var(--r);overflow:hidden;margin:14px 18px}.specs b{font-family:ui-monospace,Menlo,monospace}.list li{font-family:ui-monospace,Menlo,monospace;font-size:13px}.tc{border-radius:12px}.tc-top{font-family:ui-monospace,Menlo,monospace}
.plate{background:#f4d34a;color:#111;border-color:#111;border-radius:6px}.av{border-radius:14px}.m p{border-radius:10px}.compose{border-radius:14px}.search{border-radius:12px}
@container (min-width:820px){.top{display:none}.rail{display:flex;flex-direction:column;gap:18px;position:absolute;left:0;top:0;bottom:0;width:210px;padding:20px 14px;border-right:1px solid var(--line);background:var(--surf);z-index:6}.rail nav{display:grid;gap:4px;flex:1;align-content:start}.rail .nv{border-radius:12px}.rail .me{align-self:flex-start}.bar{display:none}.scroll{margin-left:210px}.kpis{grid-template-columns:repeat(4,1fr)}.hero-art{position:absolute;right:36px;top:6px;width:24%;margin:0}.specs{margin-inline:36px}}
@container (max-width:819px){.rail{display:none}.scroll{padding-bottom:70px}}`,
  c: `
.app{--r:32px;background:radial-gradient(900px 500px at 80% -10%,color-mix(in srgb,var(--accent) 16%,transparent),transparent 60%),var(--bg)}.cc .art{background:linear-gradient(160deg,color-mix(in srgb,var(--accent) 14%,var(--surf)),var(--surf));border:1px solid var(--line);border-radius:var(--r)}
.cc .art .car{filter:drop-shadow(0 10px 22px color-mix(in srgb,var(--accent) 45%,transparent))}.cc h3{font-size:15px}.tc{border-radius:26px;background:linear-gradient(170deg,color-mix(in srgb,var(--accent) 10%,var(--surf)),var(--surf))}
.hero{padding-top:20px}.halo{position:absolute;width:420px;height:420px;border-radius:50%;right:-80px;top:40px;background:radial-gradient(closest-side,color-mix(in srgb,var(--accent) 55%,transparent),transparent);filter:blur(8px)}.hero-art,.hero h1,.kick,.hero-row{position:relative}.hero-art{filter:drop-shadow(0 18px 30px color-mix(in srgb,var(--accent) 50%,transparent))}
.top{position:relative}.dock,.pill{backdrop-filter:blur(22px) saturate(1.6);background:color-mix(in srgb,var(--surf) 55%,transparent);border:1px solid var(--line);box-shadow:0 18px 50px -18px #000a}
.dock{display:flex;left:12px;right:12px;bottom:14px;justify-content:space-between;padding:6px;border-radius:99px}.dock .nv{padding:12px 18px}.pill{gap:2px;padding:5px;border-radius:99px}.btn.solid{box-shadow:0 8px 24px -8px var(--accent)}.me{background:var(--accent);color:var(--on);border:0}
@container (min-width:820px){.dock{display:none}.pill{display:flex;position:absolute;left:50%;translate:-50% 0}.hero h1{font-size:clamp(70px,14cqw,190px)}.hero-art{max-width:640px}.top{padding-top:18px}}`,
};

function build(d) {
  const D = DIRS[d], [aL, aD] = ACC[d];
  const js = `
(function(){var R=document.documentElement,A=document.querySelector('.app'),V=document.querySelectorAll('.view'),N=document.querySelectorAll('.nv'),SC=document.querySelector('.scroll');
var MAP={car:'catalog'};function go(s){V.forEach(function(v){v.classList.toggle('on',v.dataset.s===s)});var n=MAP[s]||s;N.forEach(function(b){b.classList.toggle('on',b.dataset.go===n)});document.querySelectorAll('.ctl [data-go]').forEach(function(b){b.classList.toggle('on',b.dataset.go===s)});SC.scrollTop=0;try{history.replaceState(null,'','#'+s)}catch(e){}}
document.addEventListener('click',function(e){var t=e.target.closest('[data-go]');if(t){go(t.dataset.go)}var m=e.target.closest('[data-mode]');if(m){setMode(m.dataset.mode)}var v=e.target.closest('[data-dev]');if(v){document.body.classList.toggle('mobile',v.dataset.dev==='m');document.querySelectorAll('[data-dev]').forEach(function(b){b.classList.toggle('on',b===v)})}if(e.target.closest('#replay')){splash()}});
var hue=null,acc=null;function setMode(m){R.dataset.mode=m;document.querySelectorAll('[data-mode]').forEach(function(b){b.classList.toggle('on',b.dataset.mode===m)});apply()}
function apply(){var m=R.dataset.mode,s=R.style;if(m==='custom'){s.setProperty('--accent',acc||'${aL}');s.setProperty('--on',lum(acc||'${aL}')>.55?'#111':'#fff');if(hue!==null){s.setProperty('--bg','hsl('+hue+',22%,'+(R.dataset.base==='dark'?'8%':'96%')+')');s.setProperty('--surf','hsl('+hue+',20%,'+(R.dataset.base==='dark'?'12%':'100%')+')');}}else{['--accent','--on','--bg','--surf'].forEach(function(k){s.removeProperty(k)})}}
function lum(h){var n=parseInt(h.slice(1),16),r=n>>16&255,g=n>>8&255,b=n&255;return(.299*r+.587*g+.114*b)/255}
document.getElementById('acc').addEventListener('input',function(e){acc=e.target.value;setMode('custom')});document.getElementById('hue').addEventListener('input',function(e){hue=+e.target.value;setMode('custom')});
document.querySelectorAll('[data-base]').forEach(function(b){b.addEventListener('click',function(){R.dataset.base=b.dataset.base;R.dataset.mode=b.dataset.base;document.querySelectorAll('[data-base]').forEach(function(x){x.classList.toggle('on',x===b)});document.querySelectorAll('[data-mode]').forEach(function(x){x.classList.remove('on')});apply()})});
function splash(){var s=document.querySelector('.splash');s.classList.remove('off');clearTimeout(splash.t);splash.t=setTimeout(function(){s.classList.add('off')},2300)}
go((location.hash||'#home').slice(1)||'home');splash();})();`;
  const ctl = '<div class="ctl"><b>' + D.name + '</b><div class="g">' + NAV.map(([s, l]) => '<button data-go="' + s + '">' + l + "</button>").concat(['<button data-go="car">Fiche voiture</button>']).join("") + '</div><div class="g"><button data-dev="d" class="on">Ordinateur</button><button data-dev="m">Mobile</button></div><div class="g"><button data-base="light" class="on">Clair</button><button data-base="dark">Sombre</button></div><div class="g"><button data-mode="custom">Sur mesure</button></div><label>Accent <input type="color" id="acc" value="' + aL + '"></label><label>Teinte du fond <input type="range" id="hue" min="0" max="360" value="210"></label><button id="replay" class="on" style="background:#2a2e36;color:#eef0f3">Rejouer le démarrage</button></div>';
  const themeCSS = ":root[data-base=light]{--bg:#f8fafc;--surf:#fff;--tint:#eef1f5;--ink:#0f172a;--soft:#3f4b5d;--mute:#5b6b80;--line:rgba(15,23,42,.14);--accent:" + aL + ";--on:#fff;color-scheme:light}" +
    ":root[data-base=dark]{--bg:#0b0d10;--surf:#14171c;--tint:#1a1e25;--ink:#f2f4f7;--soft:#c3c9d2;--mute:#8f98a6;--line:rgba(255,255,255,.14);--accent:" + aD + ";--on:#0b0d10;color-scheme:dark}";
  const html = '<!doctype html><html lang="fr" data-base="light" data-mode="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MOTORAUTO v2 — ' + D.name + "</title><style>" + FONTS + BASE + themeCSS + DIRCSS[d] + "</style></head><body>" + ctl +
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + ROTOR + '<g id="sedan"><path fill="currentColor" d="M10 66V52q0-4 6-5l46-4 36-22q3-2 7-2h43q4 0 7 2l41 23 30 4q6 1 6 7v11z"/><path fill="var(--bg)" opacity=".9" d="M72 44l28-18h18v18zM126 26h26l33 18h-59z"/><g><circle cx="58" cy="66" r="22" fill="var(--bg)"/><circle cx="58" cy="66" r="16" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="58" cy="66" r="7" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="186" cy="66" r="22" fill="var(--bg)"/><circle cx="186" cy="66" r="16" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="186" cy="66" r="7" fill="none" stroke="currentColor" stroke-width="3"/></g></g></defs></svg>' +
    '<div class="stage"><div class="frame"><div class="app">' + navHTML(d) + '<div class="scroll">' + screens(d) + '<div class="foot">2026 MOTORAUTOFR - by aaronplja / Tous droits réservés. Maquette : données et textes fictifs, voitures dessinées sur le schéma unique (berline de profil, nez à gauche, roues à double cercle).</div></div><div class="splash">' + rotor("giant") + '<div class="wm"><i>MOTOR</i>AUTO</div><small>Chargement</small></div></div></div></div><script>' + js + "</script></body></html>";
  fs.writeFileSync(path.join(__dirname, "direction-" + d + "-" + D.name.toLowerCase().replace(/ /g, "-").replace("é", "e") + ".html"), html);
  return Math.round(html.length / 1024);
}
for (const d of ["a", "b", "c"]) console.log(d, DIRS[d].name, build(d) + " Ko");
