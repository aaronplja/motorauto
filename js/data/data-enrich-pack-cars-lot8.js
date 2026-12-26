/** MOTORAUTO — pack « cars-lot8 » : fiches ajoutées à la demande, avec photo (à compléter à la main, une voiture par bloc). */
(function () {
  "use strict";
  const { E, P, C, push } = MAKIT;
  const list = [
    C("peugeot-104", "Peugeot", "104", "Berline", "1972 - 1988", "Petite traction à moteur en aluminium, en berline 4 ou 5 portes et en coupé court à 3 portes.",
      [
        P("Berline 4 et 5 portes (1972 - 1981)", "Première Peugeot moderne sous les 4 mètres. Moteur transversal incliné vers l'arrière, boîte logée dessous, quatre roues indépendantes. Le hayon arrive en 1976.", [
          E("954 cm³ (GL)", 46, 68, 135, 20, "Manuelle 4", "XV3"),
          E("1124 cm³ (GL6, SL)", 57, 0, 145, 16.6, "Manuelle 4", "XW3"),
          E("1124 cm³ (S, Sundgau)", 66, 0, 155, 15, "Manuelle 4", "XW3S"),
          E("1219 cm³ (SR)", 57, 0, 146, 16, "Manuelle 4", "XZ5")
        ], ["Sundgau (1978, 1 200 exemplaires)"]),
        P("Coupé 3 portes (ZL, ZS)", "Même mécanique sur un empattement raccourci. La ZS est la plus vive de la famille, la ZS2 sa version d'homologation.", [
          E("954 cm³ (ZL)", 46, 68, 135, 18.6, "Manuelle 4", "XV3"),
          E("1124 cm³ (ZS)", 66, 0, 155, 12.5, "Manuelle 4", "XW3S"),
          E("1360 cm³ (ZS)", 72, 107, 158, 12.2, "Manuelle 5", "XY6B"),
          E("1360 cm³ (ZS2)", 93, 125, 173, 10.5, "Manuelle 5", "XYR")
        ], ["ZS2 (1979, 1 000 exemplaires)"]),
        P("Restylée (1981 - 1988)", "Nouvelle face avant et nouveaux feux à l'été 1981. La gamme se réduit après l'arrivée de la 205, et la 104 s'arrête en 1988.", [
          E("1124 cm³ (GL, GR)", 50, 0, 138, 17.2, "Manuelle 4 / Manuelle 5", "XW7"),
          E("1360 cm³ (S)", 72, 107, 158, 12.9, "Manuelle 4 / Manuelle 5", "XY6B")
        ])
      ], {
        h: "Présentée à l'automne 1972 au Salon de Paris, la 104 inaugure un moteur tout en aluminium, posé en travers et incliné vers l'arrière, avec la boîte juste en dessous. Dessinée par Paolo Martin, elle est la première Peugeot assemblée à Mulhouse. D'abord vendue en berline 4 portes, elle reçoit un hayon en 1976 et existe aussi en coupé court à 3 portes. Elle quitte le catalogue en 1988, cinq ans après la naissance de la 205.",
        a: [
          ["La ZS2, pour courir", "En 1979, Peugeot produit 1 000 ZS2 pour l'homologation en Groupe 2 : 1360 cm³, 93 ch et 173 km/h."],
          ["Un moteur qui a fait carrière", "Le petit bloc en aluminium de la 104 a aussi équipé d'autres modèles du groupe, comme la Citroën Visa."],
          ["Plus de 1,6 million", "1 624 992 exemplaires au total, dont environ 400 000 coupés."]
        ],
        r: [["Production", "1 624 992 exemplaires, toutes carrosseries confondues."]],
        rel: ["peugeot-104-zs", "peugeot-205-berline", "peugeot-106-berline"], approx: true, s: { w: 780, d: 1360, n: 1624992 }
      })
  ];
  list[0].drives = ["T"];
  push(list);
})();
