"use strict";
/** Entrée unique du jeu (functions/index.js › play) : fausse base en mémoire, rien n'est envoyé. node tests/play-entry.test.js */
const M=require("module"),orig=M._load;const store=new Map();let reads=0,writes=[];
const N=2000;for(let i=0;i<N;i++)store.set("motorauto_catalog/x"+i,{brand:"Marque"+i%30,model:"M"+i,image:"a.jpg",years:"2010",phases:[{engines:[{power:80+i%700,speed:200,zeroToHundred:6}]}]});
store.set("config/catalogLog",{v:5,since:1,ch:{}});
const cl=o=>Buffer.isBuffer(o)?o:o&&typeof o=="object"&&!(o instanceof Date)?(Array.isArray(o)?o.map(cl):Object.fromEntries(Object.entries(o).map(([k,v])=>[k,cl(v)]))):o;
const snap=(p)=>{reads++;const v=store.get(p);return{exists:v!==undefined,id:p.split("/").pop(),data:()=>cl(v),ref:doc(p)}};
const doc=p=>({id:p.split("/").pop(),path:p,get:async()=>snap(p),set:async(d)=>{writes.push(p);store.set(p,cl(d))},update:async d=>{writes.push(p);store.set(p,Object.assign({},store.get(p),d))},delete:async()=>store.delete(p),collection:c=>col(p+"/"+c)});
const col=p=>{const q={doc:id=>doc(p+"/"+(id||"auto"+Math.random())),add:async d=>{const r=doc(p+"/a"+Math.random());await r.set(d);return r},where:()=>q,limit:()=>q,orderBy:()=>q,get:async()=>{const ds=[...store.keys()].filter(k=>k.startsWith(p+"/")&&k.split("/").length===p.split("/").length+1).map(snap);return{docs:ds,size:ds.length,empty:!ds.length,forEach:f=>ds.forEach(f)}}};return q};
const db={collection:col,doc,runTransaction:f=>f({get:r=>r.get(),set:(r,d)=>{r.set(d)},update:(r,d)=>{r.update(d)},delete:r=>r.delete()}),batch:()=>({}),settings(){}};
const fs=()=>db;fs.FieldValue={serverTimestamp:()=>Date.now(),increment:n=>n,delete:()=>null,arrayUnion:(...a)=>a};fs.FieldPath=class{};
class HttpsError extends Error{constructor(c,m){super(m);this.code=c}}
M._load=function(r,p,m){if(r==="firebase-admin")return{apps:[1],initializeApp(){},firestore:fs,auth:()=>({getUser:async()=>({metadata:{creationTime:"2020-01-01"}})}),messaging:()=>({}),storage:()=>({})};
if(r.startsWith("firebase-functions")){const f=(...a)=>a[a.length-1];return new Proxy({HttpsError},{get:(t,k)=>k==="HttpsError"?HttpsError:k==="logger"?{info(){},warn:(...a)=>console.log("WARN",...a),error:(...a)=>console.log("ERR",...a)}:(k==="defineSecret"?()=>({value:()=>""}):f)})}
return orig.apply(this,arguments)};
const file=require("path").join(__dirname,"..","functions","index.js");
const boot=()=>{Object.keys(require.cache).filter(k=>/[\\/]functions[\\/]/.test(k)).forEach(k=>delete require.cache[k]);return require(file)};
const A={auth:{uid:"u1",token:{name:"T"}}};const call=(F,fn,data)=>F.play(Object.assign({data:{fn,data}},A));
let bad=0;const ok=(n,c)=>{console.log((c?"  ok - ":"ECHEC - ")+n);if(!c)bad++};
(async()=>{let F=boot();const ping=()=>F.play(Object.assign({data:{fn:"ping"}},A)),code=async f=>{try{await f();return""}catch(e){return e.code}};
await ping();ok("premier réveil : catalogue préparé et gardé",store.has("server_cache/pool")&&reads>N);
F=boot();reads=0;writes=[];await ping();ok("réveil suivant : quelques lectures ("+reads+")",reads<10&&!writes.length);
const r=await call(F,"openPack",{kind:"daily"});ok("pack du jour",r.cards.length>0);
ok("un seul pack par jour",await code(()=>call(F,"openPack",{kind:"daily"}))==="failed-precondition");
ok("même résultat par l'ancienne entrée",await code(()=>F.openPack(Object.assign({data:{kind:"daily"}},A)))==="failed-precondition");
const m=(await F.play(Object.assign({data:{fn:"many",list:[{fn:"openPack",data:{kind:"bonus"}},{fn:"claimBadgeReward",data:{id:"nope"}}]}},A))).list;ok("lot : seulement les récompenses",m[0].error.code==="invalid-argument"&&!!m[1].error);
ok("action inconnue refusée",await code(()=>call(F,"_getPool"))==="unimplemented"&&await code(()=>call(F,"constructor"))==="unimplemented");
ok("connexion obligatoire",await code(()=>F.play({data:{fn:"ping"}}))==="unauthenticated");
ok("pack de test réservé à l'administration",await code(()=>call(F,"openPack",{kind:"test"}))==="permission-denied");
store.get("config/catalogLog").v=9;store.get("motorauto_catalog/x1").brand="Changée";F=boot();await ping();
ok("fiche modifiée : catalogue refait",JSON.parse(require("zlib").gunzipSync(store.get("server_cache/pool").z)).find(c=>c.id==="x1").brand==="Changée");
process.exit(bad?1:0)})();
