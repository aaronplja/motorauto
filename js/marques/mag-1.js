/**
 * MOTORAUTO — « Magazine des marques » (1/2) : histoire, palmarès, records, coups durs et problèmes connus. Chargé à la demande (LAZY « marques » de scripts/build.js).
 * Une marque = une clé (famille de marque du catalogue, en minuscules sans accents ni espaces) :
 *   { i: ["fondateur", "année", "siège", "pays"] (seulement ce qui complète le jeu), t: accroche, h: [paragraphes], p: [[quand, quoi]], r: [[titre, détail]], d: [[quand, quoi]], k: [[titre, détail]] }
 * Règle : n'écrire que des faits vérifiés. Une rubrique sans fait sûr est absente, elle ne s'affiche pas. Chiffres de palmarès arrêtés à décembre 2026.
 */
(function () {
  "use strict";
  const B = (window.MA.brandMag = window.MA.brandMag || {});
  Object.assign(B, {
    ford: {
      t: "La marque qui a mis le monde au volant, puis battu Ferrari au Mans.",
      h: ["Henry Ford fonde sa société en 1903. La Model T de 1908 change tout : la chaîne d'assemblage mobile, lancée en 1913, fait chuter son prix et plus de 15 millions d'exemplaires sont produits jusqu'en 1927.", "En 1964, la Mustang invente la « pony car ». Deux ans plus tard, vexé par l'échec du rachat de Ferrari, Henry Ford II voit ses GT40 terminer aux trois premières places des 24 Heures du Mans."],
      p: [["1966-1969", "Quatre victoires de suite aux 24 Heures du Mans avec la GT40."], ["1979, 2006, 2007", "Champion du monde des rallyes constructeurs avec l'Escort RS puis la Focus RS WRC."], ["2017", "Titre mondial des rallyes pour l'équipe M-Sport avec la Fiesta WRC."], ["1967-1983", "Le V8 Ford-Cosworth DFV remporte 155 Grands Prix de Formule 1, un record pour un moteur."], ["2016", "La Ford GT gagne sa catégorie au Mans, cinquante ans après le triplé."]],
      r: [["6:40.835 au Nürburgring", "Mustang GTD Competition, mars 2026 : la voiture américaine de série la plus rapide sur la Nordschleife."], ["Plus de 15 millions", "de Model T produites, record battu seulement en 1972 par la Coccinelle."]],
      d: [["1957-1959", "L'Edsel, lancée à grands frais, est un échec commercial devenu un cas d'école. La marque est arrêtée après trois millésimes."], ["2006", "Perte de 12,7 milliards de dollars. Ford vend ensuite Aston Martin (2007), Jaguar et Land Rover (2008), puis Volvo (2010)."]],
      k: [["Ford Pinto", "Réservoir trop exposé en cas de choc arrière : 1,5 million de voitures rappelées en 1978."], ["1.0 EcoBoost", "Surchauffes et courroie de distribution baignant dans l'huile : le suivi d'entretien est essentiel."], ["Boîte PowerShift à embrayages secs", "À-coups et patinages sur Fiesta et Focus."], ["Focus RS Mk3", "Joint de culasse remplacé en campagne de rappel sur les premières séries."]]
    },
    porsche: {
      t: "Dix-neuf victoires au Mans : personne n'a fait mieux.",
      h: ["Ferdinand Porsche ouvre son bureau d'études à Stuttgart en 1931. La première voiture à porter son nom, la 356, naît en 1948 à Gmünd, en Autriche, sous l'impulsion de son fils Ferry.", "La 911 est présentée en 1963 et n'a jamais quitté le catalogue depuis. Au début des années 1990, la marque frôle la faillite ; la Boxster puis le Cayenne la remettent à flot. Elle appartient au groupe Volkswagen depuis 2012."],
      p: [["1970-2017", "19 victoires aux 24 Heures du Mans, le record : 917, 936, 935, 956, 962, 911 GT1 et 919 Hybrid."], ["1982-1987", "Six victoires de suite au Mans avec les 956 et 962, après celle de la 936 en 1981."], ["1984, 1986", "Vainqueur du Paris-Dakar avec la 911 puis la 959."], ["1984-1985", "Titres constructeurs de Formule 1 pour McLaren avec le V6 TAG conçu par Porsche."], ["1972-1973", "Domination du championnat CanAm avec la 917/10 puis la 917/30."]],
      r: [["5:19.546 au Nürburgring", "Porsche 919 Hybrid Evo, Timo Bernhard, 29 juin 2018 : le tour le plus rapide jamais réalisé sur la Nordschleife."], ["6:11.13 en 1983", "Stefan Bellof en 956 : ce record a tenu 35 ans."]],
      d: [["1985", "Stefan Bellof se tue à Spa au volant d'une 956 privée."], ["2008-2009", "Porsche tente de prendre le contrôle de Volkswagen, s'endette lourdement, et c'est finalement Volkswagen qui absorbe Porsche."], ["Fin 2025", "Retrait de la catégorie Hypercar du championnat du monde d'endurance."]],
      k: [["Roulement IMS", "Le roulement d'arbre intermédiaire des 911 type 996 et Boxster 986 peut lâcher et détruire le moteur."], ["Cylindres rayés", "Usure connue sur certains six-cylindres à refroidissement liquide des 996 et 997."], ["911 GT3 type 991", "En 2014, après des incendies dus à des vis de bielle, les moteurs des 785 premières voitures sont remplacés."]]
    },
    ferrari: {
      t: "La seule écurie présente à chaque saison de Formule 1 depuis 1950.",
      h: ["Enzo Ferrari crée sa Scuderia en 1929 pour faire courir des Alfa Romeo. La première voiture à son nom, la 125 S à moteur V12, sort de Maranello en 1947 et gagne dès le mois de mai à Rome.", "Fiat prend la moitié du capital en 1969. Enzo Ferrari meurt en 1988, un an après la présentation de la F40, la dernière voiture lancée de son vivant. La société est cotée en Bourse depuis 2015."],
      p: [["1961-2008", "16 titres constructeurs de Formule 1, le record."], ["1952-2007", "15 titres pilotes, d'Alberto Ascari à Kimi Räikkönen, dont cinq de suite pour Michael Schumacher (2000-2004)."], ["1949-2025", "12 victoires aux 24 Heures du Mans, dont trois de suite avec la 499P (2023, 2024, 2025)."], ["1953-1972", "Douze titres mondiaux d'endurance."]],
      r: [["250 victoires en Grand Prix", "Le total le plus élevé de la Formule 1."], ["51,7 millions de dollars", "Une 330 LM / 250 GTO de 1962 vendue à New York en novembre 2023 : la Ferrari la plus chère aux enchères."]],
      d: [["1957", "L'accident d'Alfonso de Portago aux Mille Miglia tue l'équipage et neuf spectateurs. La course n'est plus jamais disputée sous cette forme."], ["1961", "Wolfgang von Trips se tue à Monza avec quinze spectateurs, alors qu'il pouvait être sacré champion."], ["1982", "Gilles Villeneuve meurt aux essais du Grand Prix de Belgique, à Zolder."], ["Depuis 2008", "Plus aucun titre constructeurs en Formule 1."]],
      k: [["458 Italia", "Colle des passages de roue sensible à la chaleur : rappel mondial en 2010 après plusieurs incendies."], ["Courroies de distribution", "Sur F355, 512 TR et leurs devancières, leur remplacement impose de sortir le moteur."], ["F355", "Collecteurs d'échappement et guides de soupapes fragiles."], ["Freins", "Rappel lancé en 2021 et étendu en 2022 pour une fuite possible de liquide de frein, de la 458 à la SF90."]]
    },
    bmw: {
      i: ["", "1916", "", ""], t: "Des moteurs d'avion à la M3, l'hélice bavaroise a toujours aimé tourner vite.",
      h: ["BMW naît en 1916 à Munich comme fabricant de moteurs d'avion. La première moto, la R 32, arrive en 1923, puis la marque se met à l'automobile en 1928 en rachetant l'usine d'Eisenach.", "En 1959, au bord de la faillite, elle échappe de peu à un rachat par Daimler-Benz grâce à l'actionnaire Herbert Quandt. La division sport, créée en 1972, donne la M1 en 1978 et la première M3 en 1986."],
      p: [["1999", "Victoire aux 24 Heures du Mans avec la V12 LMR."], ["1940", "Victoire aux Mille Miglia avec la 328."], ["1983", "Nelson Piquet champion du monde de Formule 1 sur Brabham à moteur BMW turbo."], ["1987", "Roberto Ravaglia remporte le championnat du monde des voitures de tourisme sur M3."], ["Nürburgring", "Plus de vingt victoires aux 24 Heures du Nürburgring, le record de l'épreuve."], ["2026", "Deuxième des 24 Heures du Mans avec la M Hybrid V8, à 10,9 secondes de Toyota."]],
      r: [["Quatre cylindres, plus de 1 000 ch", "Le 1.5 turbo de Formule 1 des années 1980, dérivé d'un bloc de grande série."], ["374 km de glisse", "La M5 signe en 2017 le plus long drift du monde en huit heures, avec ravitaillement en marche."]],
      d: [["1994-2000", "Le rachat de Rover tourne au gouffre financier. BMW revend le groupe et ne garde que Mini."], ["2009", "Retrait de la Formule 1 après une seule victoire de son équipe, au Canada en 2008."]],
      k: [["Coussinets de bielle", "À surveiller sur les six-cylindres S54, V8 S65 et V10 S85 des M3 et M5."], ["M3 E46", "Fissures possibles du plancher autour du berceau arrière."], ["Diesel N47", "Chaîne de distribution placée côté boîte, sujette à l'usure."], ["Vannes EGR diesel", "Risque d'incendie : vaste rappel lancé en 2018."]]
    },
    mercedesbenz: {
      i: ["Carl Benz et Gottlieb Daimler", "1926", "", ""], t: "L'étoile de ceux qui ont inventé l'automobile.",
      h: ["Carl Benz dépose le brevet de son tricycle à moteur le 29 janvier 1886 : c'est l'acte de naissance de l'automobile. Gottlieb Daimler travaille au même moment sur son propre moteur. Leurs deux sociétés fusionnent en 1926.", "Le prénom Mercedes est celui de la fille d'Emil Jellinek, client et revendeur qui commande des voitures plus rapides au tournant du siècle. La 300 SL à portes papillon de 1954 est l'une des premières routières à injection directe."],
      p: [["2014-2026", "9 titres constructeurs de Formule 1 : huit de suite de 2014 à 2021, puis 2026."], ["2026", "Andrea Kimi Antonelli champion du monde, le plus jeune de l'histoire."], ["1954-1955", "Juan Manuel Fangio champion du monde sur la W196."], ["1952", "Victoire aux 24 Heures du Mans avec la 300 SL."], ["1955", "Stirling Moss gagne les Mille Miglia à près de 158 km/h de moyenne, et la marque remporte le mondial des voitures de sport."]],
      r: [["135 millions d'euros", "La 300 SLR « Uhlenhaut Coupé » de 1955, vendue en mai 2022 : la voiture la plus chère de l'histoire."], ["432,7 km/h en 1938", "Rudolf Caracciola sur autoroute, record sur route ouverte resté imbattu pendant près de 80 ans."]],
      d: [["1955", "Au Mans, la 300 SLR de Pierre Levegh est projetée dans la foule : plus de 80 morts, la pire catastrophe du sport automobile. Mercedes quitte la compétition à la fin de l'année."], ["1999", "Au Mans, les CLR décollent à trois reprises en un week-end. Personne n'est gravement blessé, l'équipe se retire en pleine course."], ["1998-2007", "La fusion avec Chrysler échoue et coûte des milliards."]],
      k: [["Classe A de 1997", "Elle se retourne au « test de l'élan ». Mercedes la rappelle et la vend avec l'ESP de série."], ["Faisceaux électriques", "Isolant qui s'effrite sur des modèles du début des années 1990."], ["Corrosion", "Classe E W210 et Classe C W203 y sont très sensibles."], ["Freins SBC", "Commande électronique rappelée sur des centaines de milliers de Classe E et SL en 2004 et 2005."]]
    },
    mercedesamg: {
      i: ["Hans Werner Aufrecht et Erhard Melcher", "1967", "Affalterbach", "Allemagne"], t: "De deux ingénieurs dans un atelier à la voiture de série la plus rapide du Nürburgring.",
      h: ["Hans Werner Aufrecht et Erhard Melcher quittent Mercedes en 1967 pour préparer des moteurs de course. Le nom réunit leurs initiales et le G de Großaspach, ville natale d'Aufrecht.", "En 1971, leur 300 SEL 6.8, une lourde berline rouge, finit deuxième des 24 Heures de Spa et les rend célèbres. Daimler devient majoritaire en 1999, puis seul propriétaire en 2005."],
      p: [["1971", "Deuxième place au général et victoire de classe aux 24 Heures de Spa avec la 300 SEL 6.8."], ["DTM", "Partenaire historique de Mercedes en championnat allemand, où la marque a gagné de nombreux titres depuis 1992."]],
      r: [["6:29.090 au Nürburgring", "Mercedes-AMG ONE, Maro Engel, 23 septembre 2024 : record des voitures de série homologuées pour la route."], ["Un pilote, un moteur", "Chaque V8 est monté par une seule personne, qui signe la plaque."]],
      d: [["2017-2022", "La ONE, à moteur dérivé de la Formule 1, accumule les retards : obtenir un ralenti stable et des émissions conformes prend des années."]],
      k: [["V8 6.2 M156", "Vis de culasse et poussoirs hydrauliques fragiles sur les premières années."], ["C 63 hybride", "Le passage du V8 au quatre-cylindres hybride a été mal accueilli par les amateurs."]]
    },
    audi: {
      i: ["", "", "", ""], t: "Quatre anneaux, quatre roues motrices et treize victoires au Mans.",
      h: ["August Horch quitte la société qui porte son nom et fonde Audi en 1909 : « audi » est la traduction latine de « horch », écoute. En 1932, Audi, DKW, Horch et Wanderer s'unissent dans Auto Union, d'où les quatre anneaux.", "La marque renaît en 1965 sous le contrôle de Volkswagen. En 1980, la quattro impose les quatre roues motrices en rallye et change la discipline pour toujours."],
      p: [["2000-2014", "13 victoires aux 24 Heures du Mans avec les R8, R10, R15 et R18."], ["1982, 1984", "Champion du monde des rallyes constructeurs avec la quattro."], ["1981", "Michèle Mouton gagne à Sanremo : première femme victorieuse en championnat du monde des rallyes."], ["2012, 2013", "Champion du monde d'endurance."], ["2024", "Victoire au Dakar avec le RS Q e-tron de Carlos Sainz."]],
      r: [["Premier diesel vainqueur au Mans", "R10 TDI, 2006."], ["10:47.85 à Pikes Peak", "Walter Röhrl, Sport quattro S1, 1987 : premier passage sous les onze minutes."]],
      d: [["2001", "Michele Alboreto se tue lors d'un essai de la R8 au Lausitzring."], ["1986", "Accusée à tort d'accélérations involontaires, la marque voit ses ventes s'effondrer aux États-Unis."], ["2015", "Le scandale des moteurs diesel truqués du groupe Volkswagen touche Audi de plein fouet."], ["2026", "Débuts en Formule 1 comme constructeur : huitième du championnat."]],
      k: [["2.0 TFSI", "Forte consommation d'huile sur certaines générations des années 2008 à 2011."], ["V8 4.2 FSI", "Encrassement des soupapes d'admission sur RS 4 B7 et R8."], ["Premier TT", "Instable à haute vitesse : becquet et ESP ajoutés après plusieurs accidents mortels en 1999."], ["S4 B6 V8", "Chaînes de distribution à l'arrière du moteur, réparation très coûteuse."]]
    },
    nissan: {
      t: "Godzilla est né ici.",
      h: ["Yoshisuke Aikawa fonde Nissan en 1933 et vend ses premières voitures sous le nom Datsun. La fusion avec Prince, en 1966, lui apporte la Skyline.", "La Skyline GT-R de 1969 écrase les circuits japonais. La R32, vingt ans plus tard, gagne le surnom de Godzilla en Australie. La GT-R R35, lancée en 2007, a été produite jusqu'en août 2025."],
      p: [["1990-1993", "La GT-R R32 gagne les 29 courses du championnat japonais de tourisme auxquelles elle participe."], ["1991, 1992", "Deux victoires à Bathurst avec la GT-R."], ["1991", "Victoire aux 24 Heures de Spa avec la GT-R."], ["1992", "Victoire aux 24 Heures de Daytona avec la R91CP."], ["1998", "Troisième des 24 Heures du Mans avec la R390 GT1."]],
      r: [["304,96 km/h en dérive", "GT-R R35 préparée, 2016 : le drift le plus rapide du monde."], ["Moins de 8 minutes au Nürburgring", "La Skyline GT-R R33 y signe 7:59 au milieu des années 1990."]],
      d: [["1999", "Au bord de la faillite, Nissan est sauvé par l'alliance avec Renault."], ["2015", "La GT-R LM Nismo à moteur avant est un fiasco au Mans. Le programme s'arrête la même année."], ["2018", "Arrestation de son président Carlos Ghosn au Japon, début d'une longue crise."], ["2025", "Lourde perte annuelle, projet de fusion avec Honda abandonné et plan de 20 000 suppressions de postes."]],
      k: [["Boîtes CVT", "Usure et surchauffe fréquentes sur les modèles des années 2000 et 2010."], ["RB26DETT", "Pompe à huile fragile à haut régime sur les premières GT-R."], ["GT-R R35", "La boîte des premiers modèles supporte mal les départs automatiques répétés."]]
    },
    aston: {
      t: "Sept faillites, un permis de tuer et une victoire au Mans.",
      h: ["Lionel Martin et Robert Bamford créent la marque en 1913. Son nom vient de la course de côte d'Aston Hill, où Martin s'illustre.", "David Brown rachète la société en 1947 : ses initiales donnent les DB. La DB5 devient en 1964 la voiture de James Bond dans Goldfinger. Après Ford (1987-2007), la marque passe entre plusieurs mains jusqu'à l'arrivée de Lawrence Stroll en 2020."],
      p: [["1959", "Victoire aux 24 Heures du Mans avec la DBR1 de Carroll Shelby et Roy Salvadori, et titre mondial des voitures de sport."], ["2007, 2008, 2017, 2020", "Victoires de catégorie au Mans avec les DBR9 et Vantage."], ["2026", "Huitième au Mans avec la Valkyrie, seule voiture à moteur V12 du plateau."]],
      d: [["1913-2007", "La marque compte sept faillites dans son histoire."], ["2013", "Allan Simonsen se tue au Mans au volant d'une Vantage, dans le troisième tour de course."], ["2026", "Dernière classée des équipes ayant marqué des points en Formule 1, avec 7 unités."]],
      k: [["Pédale d'accélérateur", "Plus de 17 000 voitures rappelées en 2014 pour une pièce moulée dans un plastique contrefait."], ["Embrayage", "Usure rapide sur les V8 Vantage à boîte robotisée utilisées en ville."]]
    },
    lotus: {
      t: "« Light is right » : la légèreté avant tout.",
      h: ["Colin Chapman fonde Lotus en 1952. Son principe est simple : enlever du poids rend une voiture rapide partout. La marque s'installe à Hethel, sur un ancien aérodrome, en 1966.", "L'Elan inspire toute une génération de roadsters, l'Elise de 1996 sauve l'entreprise. Lotus appartient au groupe chinois Geely depuis 2017."],
      p: [["1963-1978", "7 titres constructeurs de Formule 1."], ["1963-1978", "6 titres pilotes : Jim Clark (2), Graham Hill, Jochen Rindt, Emerson Fittipaldi, Mario Andretti."], ["1965", "Jim Clark gagne les 500 miles d'Indianapolis, première victoire d'une voiture à moteur central."]],
      r: [["79 victoires en Grand Prix", "pour l'équipe d'origine, arrêtée en 1994."], ["Pionnière", "Première monocoque en Formule 1 (Lotus 25, 1962) et effet de sol (78 et 79)."]],
      d: [["1968", "Jim Clark se tue en Formule 2 à Hockenheim."], ["1970", "Jochen Rindt meurt à Monza. Il est sacré champion du monde à titre posthume."], ["1978", "Ronnie Peterson succombe à l'accident du départ du Grand Prix d'Italie."], ["1982", "Mort de Colin Chapman à 54 ans."], ["2025", "Ventes en forte chute et jusqu'à 550 suppressions de postes annoncées au Royaume-Uni."]],
      k: [["Elise à moteur Rover", "Joint de culasse du 1.8 série K fragile."], ["Châssis poutre", "Sur Elan et Europa anciennes, la corrosion du châssis en acier est le premier point à contrôler."]]
    },
    toyota: {
      i: ["", "", "Toyota", ""], t: "Six victoires au Mans, dix titres mondiaux en rallye.",
      h: ["Kiichiro Toyoda, fils d'un fabricant de métiers à tisser, crée la société automobile en 1937. Sa méthode de production sans gaspillage sera copiée dans le monde entier.", "La Corolla de 1966 devient la voiture la plus vendue de l'histoire, la Prius de 1997 lance l'hybride de grande série. Côté passion : 2000GT, Supra, AE86 et, plus récemment, GR Yaris."],
      p: [["2018-2022, 2026", "6 victoires aux 24 Heures du Mans."], ["1993-2026", "10 titres mondiaux des rallyes constructeurs, dont six de suite de 2021 à 2026 : à égalité avec Lancia."], ["2019, 2022, 2023, 2025", "Victoires au Dakar avec le Hilux."]],
      r: [["Plus de 50 millions de Corolla", "vendues depuis 1966."], ["56 rallyes sur 77", "gagnés par la GR Yaris Rally1 entre 2022 et septembre 2026."]],
      d: [["1995", "Turbo truqué sur la Celica en rallye : exclusion du championnat du monde pendant un an."], ["2016", "La TS050 tombe en panne à trois minutes de la victoire au Mans."], ["2002-2009", "Huit saisons de Formule 1, un budget énorme, aucune victoire."]],
      k: [["Accélérateur bloqué", "Des millions de voitures rappelées en 2009 et 2010 pour des tapis et des pédales pouvant se coincer."], ["Joint de culasse", "Point faible du six-cylindres 7M-GTE de la Supra Mk3."], ["V6 V35A", "Environ 100 000 Tundra et Lexus LX rappelés en 2024 pour des débris d'usinage dans le moteur."]]
    },
    lamborghini: {
      t: "Née d'une dispute avec Ferrari, dit la légende.",
      h: ["Ferruccio Lamborghini fait fortune dans les tracteurs avant de créer sa marque de voitures en 1963. On raconte qu'Enzo Ferrari avait mal reçu ses critiques sur l'embrayage de sa voiture.", "La Miura de 1966 installe un V12 au centre et invente la supercar moderne. La Countach de 1974 en fixe le dessin pour vingt ans. Audi prend le contrôle en 1998."],
      p: [["2018-2020", "Trois victoires de catégorie GTD de suite aux 24 Heures de Daytona avec la Huracán GT3."], ["2025", "Première victoire au général aux 24 Heures de Spa avec la Huracán GT3."], ["1990", "Podium en Formule 1 au Japon pour Aguri Suzuki sur Lola à moteur V12 Lamborghini."]],
      r: [["6:44.97 au Nürburgring", "Aventador SVJ, 2018 : record des voitures de série à l'époque."], ["6:52.01", "Huracán Performante, 2017."]],
      d: [["1978", "La société fait faillite, après le départ de Ferruccio Lamborghini et le choc pétrolier."], ["1987-1998", "Chrysler, puis des investisseurs indonésiens, se succèdent avant Audi."], ["2024", "Le prototype SC63 quitte le championnat du monde d'endurance après une seule saison."]],
      k: [["Gallardo", "Fuite possible du liquide de direction près de l'échappement : rappel pour risque d'incendie."], ["Aventador", "Rappel mondial en 2017 pour des vapeurs d'essence pouvant s'enflammer."], ["Boîte robotisée", "L'embrayage des Murciélago et Gallardo s'use vite en ville."]]
    },
    renault: {
      t: "Du premier Grand Prix de l'histoire au moteur aux douze titres mondiaux.",
      h: ["Louis Renault construit sa première voiturette dans le jardin familial de Billancourt en 1898 et fonde la société avec ses frères en 1899. La prise directe, qu'il fait breveter, équipe bientôt toute l'industrie.", "Nationalisée en 1945, la Régie enchaîne 4CV, Renault 4 et Renault 5. Elle popularise le monospace en Europe avec l'Espace en 1984, puis s'allie à Nissan en 1999."],
      p: [["1906", "Victoire au tout premier Grand Prix, celui de l'ACF, au Mans, avec Ferenc Szisz."], ["2005, 2006", "Champion du monde de Formule 1 constructeurs et pilotes avec Fernando Alonso."], ["1978", "Victoire aux 24 Heures du Mans avec l'Alpine A442B."], ["1992-2013", "Douze titres constructeurs de Formule 1 comme motoriste, avec Williams, Benetton, Renault et Red Bull."], ["1981", "Jean Ragnotti gagne le Monte-Carlo en Renault 5 Turbo."]],
      r: [["308,9 km/h", "L'Étoile Filante à turbine sur le lac salé de Bonneville, en 1956."], ["1977", "La RS01 est la première voiture à turbo de la Formule 1."]],
      d: [["1903", "Marcel Renault se tue dans la course Paris-Madrid."], ["1986", "Le président Georges Besse est assassiné, en pleine crise financière de la Régie."], ["2022", "Départ de Russie : Avtovaz est cédé pour un rouble symbolique."], ["2025", "Fin des moteurs Renault en Formule 1. Alpine roule en 2026 avec des blocs Mercedes."]],
      k: [["Laguna II", "Pannes électroniques et turbos fragiles : elle a abîmé l'image de la marque."], ["1.2 TCe", "Consommation d'huile excessive sur des moteurs produits entre 2012 et 2016."], ["Déphaseur d'arbre à cames", "Bruit de claquement classique du 2.0 16V, dont celui de la Clio RS."]]
    },
    jaguar: {
      t: "Sept victoires au Mans et la plus belle voiture du monde selon Enzo Ferrari.",
      h: ["William Lyons fabrique des side-cars à Blackpool à partir de 1922. Le nom Jaguar apparaît en 1935 et devient celui de l'entreprise après la guerre.", "La XK120, la Type C, la Type D puis la Type E de 1961 bâtissent la légende. Après British Leyland et Ford, Tata rachète la marque en 2008. Elle a arrêté ses modèles thermiques et présenté en octobre 2026 la Type 01, une GT électrique."],
      p: [["1951-1990", "7 victoires aux 24 Heures du Mans : Type C, Type D, XJR-9 et XJR-12."], ["1987, 1988, 1991", "Champion du monde des voitures de sport."], ["1988, 1990", "Victoires aux 24 Heures de Daytona."], ["2024", "Champion du monde des équipes en Formule E."]],
      r: [["341,7 km/h en 1992", "La XJ220 est alors la voiture de série la plus rapide du monde."], ["Freins à disque", "La Type C est la première voiture à gagner au Mans avec cette technique, en 1953."]],
      d: [["1957", "Un incendie à l'usine de Browns Lane détruit plusieurs XKSS : seize seulement avaient été terminées."], ["2000-2004", "Cinq saisons de Formule 1 sans victoire."], ["2025", "Une cyberattaque arrête les usines de Jaguar Land Rover pendant plusieurs semaines."]],
      k: [["V8 à revêtement Nikasil", "L'essence riche en soufre attaque les cylindres des XK8 et XJ8 des débuts."], ["Tendeurs de chaîne", "Pièces en plastique à remplacer sur ces mêmes V8."], ["I-Pace", "Rappels pour un risque de surchauffe de la batterie."]]
    },
    peugeot: {
      i: ["Armand Peugeot", "1896", "Sochaux", "France"], t: "Le Mans, Dakar, Pikes Peak, rallye : le Lion a gagné partout.",
      h: ["Chez les Peugeot, on fait des moulins à café, des outils et des vélos avant les voitures. Armand Peugeot présente un premier véhicule à vapeur en 1889, puis passe à l'essence et crée sa société automobile en 1896.", "La 205 sauve la marque en 1983. Elle devient reine du rallye en version Turbo 16 et référence des petites sportives en GTI."],
      p: [["1992, 1993, 2009", "Trois victoires aux 24 Heures du Mans avec la 905 et la 908 HDi FAP."], ["1985, 1986, 2000-2002", "5 titres mondiaux des rallyes constructeurs avec la 205 Turbo 16 et la 206 WRC."], ["1987-1990, 2016-2018", "Sept victoires au Dakar."], ["1913, 1916, 1919", "Trois victoires aux 500 miles d'Indianapolis."], ["1988, 1989, 2013", "Trois victoires à Pikes Peak."]],
      r: [["8:13.878 à Pikes Peak", "Sébastien Loeb, 208 T16, 2013."], ["Avance technique", "La Peugeot de Grand Prix de 1912 réunit déjà double arbre à cames et quatre soupapes par cylindre."]],
      d: [["1994-2000", "Sept saisons de Formule 1 comme motoriste, sans victoire."], ["2012", "Le programme d'endurance s'arrête brutalement à quelques semaines de la saison."], ["2013-2014", "Usine d'Aulnay fermée, puis entrée de l'État et du chinois Dongfeng au capital."]],
      k: [["1.6 THP", "Chaîne de distribution et encrassement sur les 207, 308 et RCZ."], ["1.2 PureTech", "La courroie baignant dans l'huile se désagrège : garantie prolongée par le constructeur."], ["Réservoir d'AdBlue", "Pannes coûteuses sur les diesels BlueHDi."]]
    },
    honda: {
      t: "Des moteurs avant tout : quatorze ans séparent sa première moto de sa première voiture.",
      h: ["Soichiro Honda fonde sa société de motos en 1948. Contre l'avis des autorités japonaises, il se lance dans l'automobile en 1963 avec un petit camion et le roadster S500, puis dans la Formule 1 dès 1964.", "Le VTEC, en 1989, permet aux moteurs atmosphériques de dépasser 100 ch par litre. La NSX de 1990, mise au point avec l'aide d'Ayrton Senna, prouve qu'une supercar peut être fiable."],
      p: [["1986-1991", "Six titres constructeurs de suite en Formule 1 comme motoriste, avec Williams puis McLaren."], ["1988", "McLaren-Honda gagne 15 des 16 Grands Prix de la saison."], ["2021", "Max Verstappen champion du monde avec un moteur Honda."], ["1965", "Richie Ginther offre à Honda son premier Grand Prix, au Mexique."]],
      r: [["7:44.881 au Nürburgring", "Civic Type R FL5, 2023 : record des tractions de série."], ["CVCC, 1975", "La Civic est la première à respecter la loi américaine antipollution sans catalyseur."]],
      d: [["1968", "Jo Schlesser se tue au Grand Prix de France dans la RA302, voiture que John Surtees jugeait dangereuse."], ["2008", "Honda quitte la Formule 1. L'équipe, revendue, devient championne l'année suivante sous le nom de Brawn."], ["2025", "Abandon du projet de fusion avec Nissan."]],
      k: [["Airbags Takata", "Honda est l'une des marques les plus touchées par ce rappel mondial."], ["Boîtes automatiques V6", "Casses fréquentes sur les modèles américains de 1999 à 2004."], ["1.5 turbo", "De l'essence peut se mélanger à l'huile par temps froid et sur petits trajets."]]
    },
    acura: {
      i: ["Honda", "1986", "Torrance", "États-Unis"], t: "La première marque de luxe japonaise aux États-Unis.",
      h: ["Honda lance Acura en Amérique du Nord en 1986 avec les Legend et Integra, trois ans avant Lexus et Infiniti.", "C'est sous ce nom que la NSX est vendue aux Américains à partir de 1990. L'Integra Type R reste l'une des meilleures tractions sportives."],
      p: [["2021, 2022, 2023", "Trois victoires de suite aux 24 Heures de Daytona avec les ARX-05 et ARX-06."], ["2019, 2020, 2022", "Champion IMSA de la catégorie reine."]],
      d: [["2023", "L'équipe Meyer Shank, victorieuse à Daytona, est sanctionnée pour avoir falsifié ses pressions de pneus. Elle garde la course mais perd ses points."], ["2022", "Fin de la seconde NSX, faute de ventes suffisantes."]],
      k: [["TL et CL V6", "Boîtes automatiques fragiles au début des années 2000."], ["TLX, MDX", "Certains modèles sont concernés par les rappels d'airbags Takata."]]
    },
    maserati: {
      t: "Le trident de Neptune, et le dernier titre de Fangio.",
      h: ["Alfieri Maserati ouvre son atelier à Bologne en 1914. Le trident est emprunté à la fontaine de Neptune de la ville. L'entreprise passe à Modène à la fin des années 1930.", "Citroën, De Tomaso, Fiat puis Ferrari se succèdent à sa tête. La marque revient au premier plan avec la GranTurismo en 2007 et la MC20 en 2020."],
      p: [["1957", "Juan Manuel Fangio champion du monde de Formule 1 avec la 250F."], ["1939, 1940", "Deux victoires de suite aux 500 miles d'Indianapolis avec Wilbur Shaw."], ["1937-1940", "Quatre victoires de suite à la Targa Florio."], ["2005-2009", "Cinq titres par équipes de suite en FIA GT avec la MC12."]],
      d: [["1957", "Toute l'équipe est détruite en une course à Caracas. Ruinée, l'usine arrête la compétition."], ["1975", "Citroën met la marque en liquidation. De Tomaso la reprend."], ["2024", "Ventes en chute libre : environ 11 000 voitures contre plus de 26 000 l'année précédente."]],
      k: [["Biturbo", "Surchauffe, électricité et courroie : les premières années ont ruiné sa réputation."], ["Boîte robotisée", "Embrayage coûteux sur les Quattroporte et GranSport des années 2000."]]
    },
    dodge: {
      i: ["John et Horace Dodge", "1900", "Auburn Hills", "États-Unis"], t: "Muscle cars, V10 et burnouts.",
      h: ["Les frères Dodge fournissent des pièces à Ford avant de vendre leur propre voiture en 1914. Ils meurent tous deux en 1920. Chrysler rachète la marque en 1928.", "Charger, Challenger, puis Viper à moteur V10 en 1992 : Dodge cultive l'excès. L'ère Hellcat, à partir de 2015, pousse le V8 suralimenté au-delà de 700 ch."],
      p: [["1998-2000", "Trois victoires de catégorie de suite au Mans avec la Viper GTS-R."], ["2000", "Victoire au général aux 24 Heures de Daytona avec la Viper."]],
      r: [["200,4 mph en 1970", "Buddy Baker est le premier à dépasser 200 mph sur un circuit fermé, en Charger Daytona à Talladega."], ["8,91 secondes", "Challenger SRT Demon 170 sur le quart de mile, 1 039 ch à l'éthanol."], ["7:01.3 au Nürburgring", "Viper ACR, 2017."]],
      d: [["2009", "Chrysler, propriétaire de Dodge, est placé sous la protection de la loi sur les faillites."], ["2017", "Arrêt de la Viper."], ["2023", "Fin de la génération des Challenger et Charger à moteur V8 HEMI."]],
      k: [["V8 HEMI", "Usure d'arbre à cames et de poussoirs, signalée par un cliquetis."], ["Levier de vitesses", "Rappel de 2016 : la position engagée était trompeuse et des voitures se mettaient à rouler seules."]]
    },
    alfa: {
      i: ["", "", "", ""], t: "Le premier champion du monde de Formule 1 roulait en Alfa.",
      h: ["A.L.F.A. naît à Milan en 1910. L'industriel Nicola Romeo en prend la direction pendant la Première Guerre mondiale et ajoute son nom.", "La marque domine l'entre-deux-guerres, avec Enzo Ferrari pour diriger son équipe de course. Après la guerre, Giulietta, Giulia et Spider rendent le plaisir de conduire accessible. Fiat la rachète en 1986."],
      p: [["1950, 1951", "Les deux premiers titres mondiaux de Formule 1, avec Giuseppe Farina puis Juan Manuel Fangio."], ["1931-1934", "Quatre victoires de suite aux 24 Heures du Mans avec la 8C."], ["1928-1947", "11 victoires aux Mille Miglia, le record."], ["1975, 1977", "Champion du monde des voitures de sport avec la 33."], ["1993", "Nicola Larini champion DTM avec la 155 V6 TI."]],
      r: [["Nürburgring 1935", "Tazio Nuvolari bat les Mercedes et Auto Union chez elles avec une P3 moins puissante."], ["7:32 au Nürburgring", "Giulia Quadrifoglio, 2016 : record des berlines à l'époque."]],
      d: [["1923", "Ugo Sivocci se tue à Monza. Depuis, le trèfle porte-bonheur est posé sur un triangle, un coin manquant en sa mémoire."], ["1925", "Antonio Ascari meurt au Grand Prix de France, à Montlhéry."], ["1986", "Déficitaire, l'entreprise publique est cédée à Fiat."]],
      k: [["Corrosion", "L'Alfasud et les modèles des années 1970 rouillent très tôt."], ["Twin Spark", "Courroie de distribution et variateur à remplacer plus souvent que prévu à l'origine."], ["Boîte Selespeed", "Pompe et actionneur hydrauliques fragiles."]]
    },
    mitsubishi: {
      t: "Douze Dakar et quatre titres mondiaux pour Tommi Mäkinen.",
      h: ["Yataro Iwasaki fonde le groupe en 1870. Sa branche navale construit la Model A en 1917, l'une des premières voitures japonaises produites en série. Mitsubishi Motors devient indépendante en 1970.", "La lignée des Lancer Evolution, de 1992 à 2016, et le Pajero en font une référence de la transmission intégrale."],
      p: [["1985-2007", "12 victoires au Dakar avec le Pajero, dont sept de suite de 2001 à 2007 : le record."], ["1996-1999", "Tommi Mäkinen quatre fois champion du monde des rallyes sur Lancer Evolution."], ["1998", "Champion du monde des rallyes constructeurs."]],
      d: [["2000, 2004", "La marque reconnaît avoir caché des défauts à ses clients pendant des années : ventes effondrées."], ["2009", "Retrait du Dakar à cause de la crise."], ["2016", "Des tests de consommation truqués au Japon. Nissan prend 34 % du capital."]],
      k: [["4G63 à sept vis", "Jeu latéral du vilebrequin sur certaines Eclipse et Evo des années 1990."], ["Boîte SST", "Coûteuse à entretenir sur la Lancer Evolution X."]]
    },
    mclaren: {
      t: "Dix titres constructeurs et une F1 de route qui a gagné au Mans.",
      h: ["Le pilote néo-zélandais Bruce McLaren crée son équipe en 1963 et gagne au volant de sa propre voiture en 1968, en Belgique.", "La McLaren F1 dessinée par Gordon Murray, dévoilée en 1992, place le pilote au centre et un V12 BMW derrière lui. La marque produit des voitures en série depuis 2011 à Woking."],
      p: [["1974-2025", "10 titres constructeurs de Formule 1, dont 2024 et 2025."], ["1974-2025", "13 titres pilotes, de Fittipaldi à Norris, en passant par Hunt, Lauda, Prost, Senna, Häkkinen et Hamilton."], ["1995", "Victoire au Mans dès la première participation, avec la F1 GTR."], ["1967-1971", "Cinq titres de suite en CanAm."], ["1974, 1976", "Vainqueur des 500 miles d'Indianapolis comme équipe d'usine."]],
      r: [["386 km/h en 1998", "La McLaren F1 reste la voiture de série atmosphérique la plus rapide jamais mesurée."], ["206 victoires en Grand Prix", "Deuxième total de l'histoire derrière Ferrari."]],
      d: [["1970", "Bruce McLaren se tue à Goodwood en essayant une CanAm."], ["2007", "Affaire d'espionnage de Ferrari : 100 millions de dollars d'amende et exclusion du championnat constructeurs."], ["2015-2017", "Le retour de l'alliance avec Honda ne donne aucun podium."]],
      k: [["Artura", "Lancement retardé, puis rappel pour des écrous de canalisation d'essence."], ["Électronique", "Bugs nombreux sur les premières MP4-12C, corrigés par mises à jour."]]
    },
    bugatti: {
      t: "Rien n'est trop beau, rien n'est trop cher.",
      h: ["Ettore Bugatti, né à Milan, ouvre son usine à Molsheim en 1909. La Type 35 de 1924 devient la voiture de course la plus victorieuse de son temps, la Type 57 un chef-d'œuvre d'élégance.", "La marque s'éteint après la guerre, renaît en Italie avec l'EB 110 en 1991, puis à Molsheim sous Volkswagen avec la Veyron de 2005. Depuis 2021, elle est associée à Rimac."],
      p: [["1925-1929", "Cinq victoires de suite à la Targa Florio."], ["1937, 1939", "Deux victoires aux 24 Heures du Mans avec la Type 57."], ["1929", "Victoire au premier Grand Prix de Monaco avec William Grover-Williams."]],
      r: [["490,484 km/h", "Chiron Super Sport 300+, Andy Wallace, août 2019 : première voiture dérivée de la série au-delà de 300 mph."], ["431,072 km/h", "Veyron Super Sport, 2010, record homologué dans les deux sens."], ["453,91 km/h", "Mistral, 2024 : record des voitures découvertes."]],
      d: [["1939", "Jean Bugatti, fils et héritier d'Ettore, se tue en essayant la voiture victorieuse au Mans."], ["1995", "Faillite de Bugatti Automobili, après 139 EB 110 environ."], ["Avant 1939", "La Type 57 SC Atlantic noire de Jean Bugatti disparaît pendant la guerre. On ne l'a jamais retrouvée."]],
      k: [["Entretien hors norme", "Pneus spécifiques, vidange de plusieurs heures : garder une Veyron en état coûte le prix d'une voiture chaque année."]]
    },
    subaru: {
      t: "Boxer, transmission intégrale et bleu WR.",
      h: ["Subaru est la marque automobile de Fuji Heavy Industries, née en 1953 de la réunion de plusieurs sociétés. Les six étoiles du logo sont celles des Pléiades. La minuscule 360 lance la marque en 1958.", "Le moteur à plat arrive en 1966, les quatre roues motrices sur une voiture de tourisme en 1972. L'Impreza de 1992 en fait une star des rallyes."],
      p: [["1995-1997", "Trois titres mondiaux des rallyes constructeurs de suite."], ["1995, 2001, 2003", "Champions du monde des pilotes : Colin McRae, Richard Burns, Petter Solberg."]],
      r: [["100 000 km à 223 km/h de moyenne", "Record d'endurance de la Legacy en Arizona, en 1989."]],
      d: [["1990", "Le douze-cylindres à plat engagé en Formule 1 avec Coloni ne parvient jamais à se préqualifier."], ["2008", "Retrait du championnat du monde des rallyes, victime de la crise."]],
      k: [["Joint de culasse EJ25", "Fuites fréquentes sur les 2.5 atmosphériques."], ["Pistons des WRX STI 2.5", "La cordelette entre les segments peut casser, surtout sur moteur reprogrammé."], ["Coussinets", "Sensibles au manque d'huile en virage prolongé."]]
    },
    pagani: {
      t: "Le fils d'un boulanger argentin devenu sculpteur de carbone.",
      h: ["Horacio Pagani quitte l'Argentine pour l'Italie et entre chez Lamborghini, où il travaille sur les matériaux composites. Il fonde ensuite sa société, à côté de Modène, en 1992.", "La Zonda est dévoilée en 1999, la Huayra en 2011, l'Utopia en 2022. Toutes reçoivent un V12 fourni par Mercedes-AMG et ne sortent qu'à quelques dizaines d'exemplaires par an."],
      r: [["6:47.50 au Nürburgring", "Zonda R, 2010, voiture réservée à la piste."], ["7:27.82", "Zonda F Clubsport, 2007, homologuée pour la route."]],
      d: [["Années 1990", "Huit ans séparent les premières études de la présentation de la Zonda, faute de moyens."]]
    },
    mazda: {
      t: "La marque qui a fait gagner le moteur rotatif.",
      h: ["Fondée en 1920 à Hiroshima pour transformer le liège, l'entreprise passe aux machines-outils, puis au triporteur en 1931. Elle survit au bombardement atomique d'août 1945, protégée par une colline.", "Mazda est la seule à avoir fait du moteur Wankel un succès, de la Cosmo de 1967 à la RX-8. Le MX-5, lancé en 1989, est le roadster le plus vendu du monde."],
      p: [["1991", "Victoire aux 24 Heures du Mans avec la 787B : première marque japonaise et seul moteur rotatif vainqueur."]],
      r: [["Plus d'un million de MX-5", "Record mondial des roadsters, franchi en 2016."]],
      d: [["1974-1975", "Le choc pétrolier frappe les rotatifs gourmands et met l'entreprise en danger. Ford entre bientôt au capital."], ["2012", "Fin de la RX-8, dernière sportive à moteur rotatif."]],
      k: [["Segments d'arête", "Pièce d'usure du moteur rotatif : une compression faible annonce une réfection."], ["RX-7 FD", "Double turbo séquentiel et refroidissement complexes."], ["RX-8", "Démarrage à chaud difficile et consommation d'huile normale mais à surveiller."], ["Diesel Skyactiv", "Dilution du gazole dans l'huile sur les petits trajets."]]
    },
    koenigsegg: {
      t: "Le rêve d'un Suédois de 22 ans.",
      h: ["Christian von Koenigsegg fonde sa société en 1994, à 22 ans. La première voiture livrée, la CC8S, arrive en 2002.", "L'usine occupe une ancienne base de chasseurs à Ängelholm, dont l'escadron au fantôme orne encore les voitures. La marque développe presque tout elle-même, y compris des moteurs sans arbre à cames."],
      r: [["447,19 km/h", "Agera RS, novembre 2017, moyenne des deux sens dans le Nevada."], ["388 km/h en 2005", "La CCR bat le record de la McLaren F1 à Nardò."], ["1 ch par kilo", "La One:1 de 2014 est la première voiture de série à atteindre ce rapport."]],
      d: [["2003", "Un incendie ravage l'usine. Les voitures et l'outillage sont sauvés de justesse."], ["2009", "Le projet de rachat de Saab par Koenigsegg échoue."], ["2016", "Une One:1 est détruite au Nürburgring pendant la préparation d'un record, à cause d'un capteur de roue."]]
    },
    citroen: {
      i: ["", "", "", ""], t: "Traction, DS, 2CV, puis neuf titres pour Sébastien Loeb.",
      h: ["André Citroën, spécialiste des engrenages en chevrons, lance sa première voiture en 1919. Il est le premier en Europe à produire en grande série.", "La Traction Avant (1934), la 2CV (1948) et la DS (1955) sont trois révolutions. Le jour de la présentation de la DS, 12 000 commandes sont enregistrées."],
      p: [["2003-2012", "8 titres mondiaux des rallyes constructeurs avec les Xsara, C4 et DS3 WRC."], ["2004-2012", "Sébastien Loeb neuf fois champion du monde de suite avec Daniel Elena."], ["1991-1996", "Quatre victoires au Dakar avec la ZX Rallye-raid."], ["2014-2016", "Trois titres mondiaux constructeurs en tourisme avec la C-Élysée."]],
      r: [["Neuf titres de suite", "Le record de Sébastien Loeb, toujours inégalé."]],
      d: [["1934", "Ruiné par la Traction et le jeu des investissements, André Citroën perd son entreprise, reprise par Michelin. Il meurt en 1935."], ["1974", "Endetté par la SM, le moteur rotatif et Maserati, Citroën passe sous le contrôle de Peugeot."], ["1986", "La BX 4 TC de Groupe B est un échec. Presque toutes les versions routières sont rachetées et détruites."]],
      k: [["1.2 PureTech", "Courroie de distribution dans l'huile, comme chez Peugeot."], ["Airbags Takata", "C3 et DS3 immobilisées en 2024 et 2025 en attendant le remplacement."], ["Suspension hydropneumatique", "Sphères et canalisations à surveiller sur DS, CX, BX et Xantia."]]
    },
    volkswagen: {
      i: ["", "", "", ""], t: "La Coccinelle, la Golf, et le plus gros scandale de l'automobile.",
      h: ["La voiture du peuple dessinée par Ferdinand Porsche est commandée par le régime nazi. La société naît en 1937. Pendant la guerre, l'usine emploie des milliers de travailleurs forcés et de prisonniers de camps, puis elle redémarre sous contrôle britannique en 1945.", "Plus de 21,5 millions de Coccinelle sont construites jusqu'en 2003. La Golf prend le relais en 1974, et la GTI de 1976 crée la catégorie des petites sportives."],
      p: [["2013-2016", "Quatre titres mondiaux des rallyes constructeurs avec la Polo R WRC, et quatre titres pour Sébastien Ogier."], ["1980, 2009-2011", "Quatre victoires au Dakar, avec l'Iltis puis le Touareg."]],
      r: [["7:57.148 à Pikes Peak", "ID.R électrique, Romain Dumas, 2018 : premier passage sous les huit minutes."], ["6:05.336 au Nürburgring", "ID.R, 2019 : record des voitures électriques, prototypes compris, à cette date."]],
      d: [["2015", "Dieselgate : onze millions de moteurs diesel équipés d'un logiciel trichant aux tests. Le scandale coûte plus de 30 milliards d'euros."], ["2016", "Arrêt du programme rallye, alors que la Polo de 2017 est prête."]],
      k: [["DSG7 à embrayages secs", "À-coups et mécatronique fragile sur les petites motorisations."], ["1.4 TSI", "Chaîne et tendeur de distribution faibles sur les premières versions, pistons fragiles sur la version à double suralimentation."], ["VR6", "Guides de chaîne en plastique à contrôler."]]
    },
    lexus: {
      i: ["Toyota", "1989", "Nagoya", "Japon"], t: "Une berline née pour inquiéter Mercedes, puis un V10 qui chante.",
      h: ["Toyota lance Lexus aux États-Unis en 1989 avec la LS 400, fruit de plusieurs années de travail. Une publicité montre des coupes de champagne empilées sur le capot pendant que le moteur tourne : rien ne bouge.", "En 2010, la LFA prouve que la marque sait émouvoir. Son V10 de 4,8 litres, mis au point avec Yamaha, monte à 9 000 tr/min. 500 exemplaires sont construits."],
      p: [["2023", "Champion IMSA en catégorie GTD Pro avec la RC F GT3."], ["Super GT", "Plusieurs titres dans la catégorie reine du championnat japonais."]],
      r: [["7:14.64 au Nürburgring", "LFA Nürburgring Package, 2011."]],
      d: [["2010", "Hiromu Naruse, maître essayeur de Toyota et père de la LFA, se tue à son volant près du Nürburgring."]],
      k: [["ES 350", "Un accident mortel en 2009, causé par un tapis bloquant l'accélérateur, déclenche les rappels géants de Toyota."], ["IS 250", "Dépôts de calamine sur les soupapes du V6 à injection directe."]]
    },
    alpine: {
      t: "La berlinette de Dieppe, reine de la neige.",
      h: ["Jean Rédélé, concessionnaire Renault à Dieppe, gagne des courses en 4CV et crée Alpine en 1955. Le nom évoque son plaisir de conduire dans les Alpes.", "L'A110 devient la reine des rallyes au début des années 1970. Renault rachète la marque en 1973, l'arrête en 1995, puis la relance avec une nouvelle A110 en 2017."],
      p: [["1973", "Premier champion du monde des rallyes constructeurs de l'histoire."], ["1971, 1973", "Triplé au Monte-Carlo 1971, puis nouvelle victoire en 1973."], ["1978", "Victoire au Mans avec la Renault-Alpine A442B de Didier Pironi et Jean-Pierre Jaussaud."], ["2021", "Victoire d'Esteban Ocon au Grand Prix de Hongrie."], ["2025", "Victoire de l'A424 aux 6 Heures de Fuji."]],
      r: [["28 701 exemplaires", "de l'A110 moderne construits de 2017 au 1er juillet 2026, bien plus que l'originale."]],
      d: [["1995", "L'A610, boudée par le public, est la dernière Alpine pendant 22 ans."], ["2026", "Fin de l'A110 à essence et arrêt du programme d'endurance."]],
      k: [["Berlinettes anciennes", "Coque en polyester et châssis poutre : la corrosion du châssis est le point clé."]]
    },
    hennessey: {
      i: ["John Hennessey", "1991", "Sealy, Texas", "États-Unis"], t: "Le préparateur texan qui voulait battre Bugatti.",
      h: ["John Hennessey prépare des voitures à partir de 1991 et se fait un nom avec ses Viper surpuissantes.", "Il devient constructeur avec la Venom GT, sur base de Lotus, puis avec la Venom F5, une création complète à V8 biturbo de 1 817 ch baptisé Fury."],
      r: [["435,31 km/h", "Venom GT, février 2014, sur la piste de la navette spatiale en Floride. Mesuré dans un seul sens, donc non homologué."], ["0 à 300 km/h en 13,63 s", "Venom GT, 2013."]],
      d: [["Depuis 2017", "La Venom F5 vise les 500 km/h. Ce record n'a pas été obtenu à ce jour."]]
    },
    chevrolet: {
      t: "Louis Chevrolet y a laissé son nom, la Corvette y a gagné le sien.",
      h: ["Le pilote suisse Louis Chevrolet et l'homme d'affaires William Durant créent la marque en 1911. Fâché avec son associé, Louis Chevrolet part dès les premières années.", "Entrée chez General Motors en 1918, Chevrolet devient sa marque populaire. La Corvette naît en 1953, et son V8 « small block » de 1955 est l'un des moteurs les plus produits au monde."],
      p: [["2001-2023", "Neuf victoires de catégorie au Mans pour l'équipe Corvette Racing."], ["2001", "Victoire au général aux 24 Heures de Daytona avec la Corvette C5-R."], ["2010-2012", "Trois titres mondiaux constructeurs en tourisme avec la Cruze."], ["NASCAR", "Le constructeur le plus titré de la discipline."]],
      r: [["375 km/h", "Corvette ZR1, 2024 : la plus rapide des Corvette de série."], ["6:49.275 au Nürburgring", "Corvette ZR1X, 2025."]],
      d: [["2009", "Faillite de General Motors, sauvé par l'État américain."], ["2015", "Chevrolet quitte l'Europe, sauf la Corvette et la Camaro."]],
      k: [["Corvair", "Sa tenue de route est attaquée par Ralph Nader en 1965 et change la sécurité automobile américaine."], ["Contacteur de démarrage", "Un défaut caché sur la Cobalt et d'autres modèles du groupe est lié à 124 décès. Rappel massif en 2014."], ["V8 LS7", "Guides de soupapes de la Corvette Z06 C6 à contrôler."], ["Bolt", "Toutes rappelées en 2021 pour un risque d'incendie de batterie."]]
    }
  });
})();
