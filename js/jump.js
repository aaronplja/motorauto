/* Pages lues par Google (voiture/, marque/, moteur/) : un visiteur est envoyé sur la page interactive du site ; les robots et les aperçus de lien restent ici.
   Fichier à part, car la politique de sécurité (CSP) refuse les scripts écrits dans la page. */
(function () {
  "use strict";
  var s = document.currentScript, to = s && s.getAttribute("data-to");
  if (to && !/bot|crawl|spider|facebookexternalhit|whatsapp|discord|telegram|slack|twitter|linkedin|preview|lighthouse/i.test(navigator.userAgent)) location.replace("../index.html#" + to);
})();
