/** MOTORAUTO — « Magazine des marques » (2/2) : mêmes règles et même format que mag-1.js. */
(function () {
  "use strict";
  const B = (window.MA.brandMag = window.MA.brandMag || {});
  Object.assign(B, {
    opel: {
      t: "Des machines à coudre aux fusées.",
      h: ["Adam Opel fabrique des machines à coudre à Rüsselsheim à partir de 1862, puis des vélos. Ses fils construisent la première voiture en 1899, après sa mort.", "General Motors prend le contrôle en 1929 et le garde 88 ans. La marque passe à PSA en 2017, puis entre dans Stellantis."],
      p: [["1982", "Walter Röhrl champion du monde des rallyes sur Ascona 400, la dernière fois pour une voiture à deux roues motrices."], ["1996", "Manuel Reuter champion international de tourisme (ITC) avec la Calibra V6."]],
      r: [["238 km/h en 1928", "Fritz von Opel propulse la RAK 2 à fusées sur l'Avus de Berlin."]],
      d: [["2009", "General Motors annonce la vente d'Opel à Magna, puis change d'avis."], ["2014", "Fermeture de l'usine de Bochum après plus de 50 ans d'activité."]],
      k: [["Corrosion", "Passages de roue et bas de caisse des modèles des années 1990."], ["2.2 essence", "Chaîne de distribution bruyante si la vidange a tardé."]]
    },
    fiat: {
      t: "Neuf fois voiture de l'année et une piste d'essai sur le toit.",
      h: ["La Fabbrica Italiana Automobili Torino naît en 1899 à Turin, avec Giovanni Agnelli parmi ses fondateurs. Son usine du Lingotto, ouverte en 1923, porte une piste d'essai sur son toit.", "La Topolino puis la 500 de 1957 mettent l'Italie sur la route. Le groupe a réuni Ferrari, Lancia, Alfa Romeo et Maserati avant de se fondre dans Stellantis en 2021."],
      p: [["1977, 1978, 1980", "Trois titres mondiaux des rallyes constructeurs avec la 131 Abarth."], ["1922", "Victoire au premier Grand Prix disputé à Monza avec Pietro Bordino."]],
      r: [["234,98 km/h en 1924", "Ernest Eldridge bat le record du monde de vitesse avec la Fiat Mephistopheles à moteur d'avion."], ["Neuf titres", "de voiture de l'année en Europe, le record."]],
      d: [["2005", "General Motors verse environ 2 milliards de dollars pour ne pas avoir à racheter Fiat Auto."]],
      k: [["Corrosion", "La mauvaise protection des modèles des années 1970 lui coûte le marché américain."], ["1.2 FIRE", "Joint de culasse à surveiller, réparation simple."], ["Dualogic", "Boîte robotisée sensible à l'usure de sa pompe."]]
    },
    bentley: {
      t: "Les Bentley Boys, puis le retour gagnant de 2003.",
      h: ["Walter Owen Bentley fonde sa marque en 1919. Des pilotes fortunés, les Bentley Boys, la mènent à la gloire au Mans.", "Rolls-Royce la rachète en 1931. Les deux noms sont séparés en 1998 : Volkswagen garde Bentley et l'usine de Crewe."],
      p: [["1924, 1927-1930", "Cinq victoires aux 24 Heures du Mans, dont quatre de suite."], ["2003", "Sixième victoire avec la Speed 8."], ["2020", "Victoire aux 12 Heures de Bathurst avec la Continental GT3."]],
      r: [["10:18.488 à Pikes Peak", "Continental GT, Rhys Millen, 2019 : record des voitures de série à l'époque."]],
      d: [["1931", "Ruinée par la crise, la société est rachetée par surprise par Rolls-Royce."], ["1930", "La 4½ Litre « Blower » à compresseur, la plus célèbre, n'a jamais gagné de grande course."]],
      k: [["Continental GT", "Électronique dense et suspension pneumatique : l'entretien compte plus que le kilométrage."]]
    },
    suzuki: {
      t: "Petites, légères et increvables.",
      h: ["Michio Suzuki fabrique des métiers à tisser à partir de 1909. Après les motos, la Suzulight de 1955 est l'une des premières mini-voitures japonaises.", "La marque s'est spécialisée dans les petites voitures et les petits 4x4, du Jimny de 1970 à la Swift Sport."],
      p: [["2006-2011", "Six victoires de suite à Pikes Peak pour Nobuhiro Tajima."], ["2004, 2007", "Per-Gunnar Andersson champion du monde junior des rallyes sur Ignis puis Swift."]],
      r: [["9:51.278 à Pikes Peak", "En 2011, Tajima est le premier à passer sous les dix minutes."]],
      d: [["2008", "La SX4 WRC ne dure qu'une saison en championnat du monde."], ["2012", "Suzuki arrête la vente de voitures aux États-Unis."], ["2015", "Fin en justice de l'alliance avec Volkswagen."]],
      k: [["Corrosion", "Châssis et caisse des Jimny et Samurai utilisés en terrain humide."]]
    },
    datsun: {
      i: ["", "1931", "Yokohama", "Japon"], t: "Le fils de DAT, devenu soleil.",
      h: ["Le nom vient de DAT, initiales des trois financiers Den, Aoyama et Takeuchi. La petite voiture de 1931 s'appelle d'abord Datson, « fils de DAT ». Le « son » devient « sun », le soleil.", "Nissan utilise cette marque à l'exportation. En 1969, la 240Z offre une vraie voiture de sport à prix raisonnable et conquiert les États-Unis."],
      p: [["1970-1982", "Sept victoires au Safari Rally avec les 510, 240Z, 160J et Violet."]],
      d: [["1981-1986", "Le nom est abandonné au profit de Nissan, une opération très coûteuse."], ["2022", "Relancée en 2013 pour les pays émergents, la marque disparaît une seconde fois."]],
      k: [["Corrosion", "Longerons, planchers et passages de roue des 240Z, 260Z et 280Z."]]
    },
    seat: {
      t: "La marque qui a motorisé l'Espagne.",
      h: ["SEAT est créée en 1950 par l'État espagnol pour construire des Fiat sous licence. La petite 600, lancée en 1957, met le pays sur la route.", "Volkswagen prend le contrôle en 1986. L'Ibiza dessinée par Giorgetto Giugiaro en 1984 reste son plus grand succès."],
      p: [["1996-1998", "Trois titres mondiaux des rallyes en catégorie deux litres avec l'Ibiza Kit Car."], ["2008, 2009", "Champion du monde des voitures de tourisme avec la León TDI d'Yvan Muller puis de Gabriele Tarquini."]],
      r: [["7:58.4 au Nürburgring", "León Cupra 280, 2014 : première traction de série sous les huit minutes."]],
      d: [["1981", "Fiat se retire du capital. La marque doit inventer ses propres modèles."]],
      k: [["Mécaniques Volkswagen", "Mêmes points faibles que ses cousines : chaîne du 1.4 TSI et boîte DSG7."]]
    },
    lancia: {
      t: "La plus grande marque de l'histoire du rallye… et l'une des plus maltraitées.",
      h: ["Vincenzo Lancia, pilote d'usine chez Fiat, fonde sa marque à Turin en 1906. La Lambda de 1922 innove avec sa structure porteuse et ses roues avant indépendantes, l'Aurelia de 1950 avec le premier V6 de série.", "Fiat la rachète en 1969. Réduite à la seule Ypsilon pendant des années, la marque a présenté une nouvelle Gamma en 2026, pour ses 120 ans."],
      p: [["1974-1992", "10 titres mondiaux des rallyes constructeurs, dont six de suite avec la Delta (1987-1992)."], ["1983", "La 037 est la dernière voiture à deux roues motrices championne du monde des constructeurs."], ["1980, 1981", "Titres mondiaux d'endurance avec la Beta Montecarlo Turbo."], ["1953", "Triplé à la Carrera Panamericana avec la D24."]],
      r: [["46 victoires mondiales", "pour la Delta sous ses différentes formes, la voiture la plus victorieuse de son époque."]],
      d: [["1985", "Attilio Bettega se tue au Tour de Corse sur 037."], ["1986", "Henri Toivonen et Sergio Cresto meurent en Corse sur Delta S4. Le Groupe B est aussitôt condamné."], ["1955", "Ruinée par ses programmes, la famille cède ses Formule 1 D50 à Ferrari, qui sera championne avec."]],
      k: [["Beta", "Des berceaux moteur rongés par la rouille provoquent un scandale au Royaume-Uni en 1980."], ["Delta Integrale", "Entretien exigeant et corrosion : le prix d'achat n'est que le début."]]
    },
    mini: {
      i: ["Alec Issigonis", "1959", "Oxford", "Royaume-Uni"], t: "Trois mètres de long et trois Monte-Carlo.",
      h: ["Alec Issigonis dessine la Mini pour répondre à la crise de Suez. Son moteur placé en travers, à l'avant, avec des roues avant motrices, est devenu le modèle de presque toutes les petites voitures.", "Près de 5,4 millions de Mini classiques sont produites de 1959 à 2000. BMW relance la marque en 2001."],
      p: [["1964, 1965, 1967", "Trois victoires au Monte-Carlo pour la Cooper S."], ["2012-2015, 2020, 2021", "Six victoires au Dakar pour les équipes engagées sous la marque Mini."]],
      d: [["1966", "Les trois Mini de tête au Monte-Carlo sont disqualifiées pour des ampoules de phares non conformes. La victoire va à Citroën."]],
      k: [["Cooper S R56", "Chaîne de distribution et pompe à essence haute pression du moteur N14."], ["Mini classique", "La rouille est l'ennemi numéro un."]]
    },
    hyundai: {
      t: "De la Pony à champion du monde des rallyes.",
      h: ["Chung Ju-yung, parti de rien, crée Hyundai Motor en 1967. La Pony de 1975, dessinée par Giugiaro, est la première voiture coréenne de grande série.", "La division N, lancée dans les années 2010 avec un ancien responsable de BMW M, a donné la i30 N puis l'Ioniq 5 N électrique."],
      p: [["2019, 2020", "Deux titres mondiaux des rallyes constructeurs."], ["2024", "Thierry Neuville champion du monde des rallyes avec Martijn Wydaeghe."]],
      d: [["2003", "Premier programme mondial avec l'Accent WRC abandonné avant la fin de la saison."]],
      k: [["Moteurs Theta II", "Coussinets de bielle défectueux : rappels et procès aux États-Unis."], ["Vols de voitures", "Des modèles américains sans antidémarrage sont devenus la cible de vidéos virales à partir de 2021."], ["Kona électrique", "Batteries remplacées en 2021 après plusieurs incendies."]]
    },
    isuzu: {
      i: ["", "1916", "Yokohama", "Japon"], t: "Le roi du diesel qui a aussi fabriqué des coupés.",
      h: ["Ses origines remontent à 1916, ce qui en fait l'un des plus anciens constructeurs japonais. Le nom Isuzu vient d'une rivière.", "Bellett GT-R, 117 Coupé et Piazza, ces deux derniers dessinés par Giugiaro, montrent une marque audacieuse. Elle se consacre aujourd'hui aux utilitaires et aux pick-up."],
      r: [["Un V12 de Formule 1", "Conçu dans le secret, le P799WE est essayé une seule fois dans une Lotus en 1991 et n'a jamais couru."]],
      d: [["1993", "Arrêt de la production de voitures particulières maison."], ["2009", "Départ du marché américain des particuliers."]]
    },
    tesla: {
      i: ["", "", "Austin", ""], t: "La start-up qui a obligé tout le monde à passer à l'électrique.",
      h: ["Martin Eberhard et Marc Tarpenning fondent Tesla en 2003. Elon Musk investit l'année suivante, puis prend la direction en 2008, année du premier Roadster sur base de Lotus.", "La Model S de 2012 prouve qu'une électrique peut être rapide et désirable. En 2023, la Model Y est la voiture la plus vendue au monde, une première pour une électrique."],
      r: [["7:25.231 au Nürburgring", "Model S Plaid avec Track Pack, 2023."], ["Dans l'espace", "Un Roadster est envoyé en orbite autour du Soleil en février 2018."]],
      d: [["2008", "La société échappe à la faillite à quelques jours près."], ["2017-2018", "Le lancement de la Model 3 tourne à « l'enfer de production »."], ["2025", "Le chinois BYD devient le premier vendeur mondial de voitures électriques."]],
      k: [["Écran central", "Mémoire usée prématurément sur les premières Model S et X : rappel en 2021."], ["Autopilot", "Plus de deux millions de voitures rappelées fin 2023 pour renforcer la surveillance du conducteur."], ["Train avant", "Bras de suspension à contrôler sur Model S, 3 et Y."]]
    },
    volvo: {
      t: "La ceinture de sécurité offerte au monde.",
      h: ["Assar Gabrielsson et Gustaf Larson sortent leur première voiture à Göteborg en 1927. La sécurité est leur priorité dès le départ.", "En 1959, l'ingénieur Nils Bohlin met au point la ceinture à trois points. Volvo laisse les autres constructeurs utiliser le brevet. Ford rachète la marque en 1999, puis Geely en 2010."],
      p: [["1985", "Champion d'Europe des voitures de tourisme avec la 240 Turbo."], ["1994", "Le break 850 fait sensation en championnat britannique."], ["1965", "Victoire au Safari Rally avec une PV544 privée."]],
      r: [["Plus de 5 millions de kilomètres", "L'Américain Irv Gordon détient le record mondial avec sa P1800 de 1966."]],
      d: [["1993", "Le projet de fusion avec Renault est rejeté par les actionnaires suédois."]],
      k: [["Papillon électronique", "Panne fréquente sur les modèles de 1999 à 2002."], ["Volets d'admission", "Mécanisme fragile sur les diesels D5."]]
    },
    infiniti: {
      i: ["Nissan", "1989", "Yokohama", "Japon"], t: "La réponse de Nissan à Lexus.",
      h: ["Infiniti ouvre ses premières concessions américaines en 1989 avec la Q45, l'année même où Toyota lance Lexus.", "La G35 de 2002, proche de la Skyline japonaise, lui donne une image sportive. La marque a soutenu l'équipe Red Bull de Formule 1 au début des années 2010."],
      r: [["Compression variable", "Le QX50 de 2018 reçoit le premier moteur de série au taux de compression variable."]],
      d: [["2020", "Départ de l'Europe de l'Ouest, faute de ventes."]],
      k: [["Moteurs VC-Turbo", "Grand rappel en 2025 pour des coussinets défectueux."], ["V6 VQ35", "Joints de galerie d'huile à surveiller."]]
    },
    daihatsu: {
      i: ["", "1907", "Ikeda, Osaka", "Japon"], t: "Le spécialiste des mini-voitures.",
      h: ["Fondée en 1907 à Osaka pour fabriquer des moteurs, la société est l'un des plus anciens constructeurs du Japon. Toyota s'y associe dès 1967 et en devient seul propriétaire en 2016.", "Charade, Copen et Cuore ont fait sa réputation : petites, sobres et solides."],
      r: [["Un litre, trois cylindres", "La Charade de 1977 popularise cette formule, reprise partout aujourd'hui."]],
      d: [["1992, 2013", "Départ des États-Unis, puis d'Europe."], ["2023", "Tests de sécurité falsifiés sur 64 modèles : toutes les livraisons sont suspendues."]]
    },
    rollsroyce: {
      t: "Le vendeur, l'ingénieur et le silence.",
      h: ["Charles Rolls, vendeur de voitures, rencontre l'ingénieur Henry Royce à Manchester en 1904. La société est créée en 1906.", "La Silver Ghost gagne sa réputation de « meilleure voiture du monde » en 1907 avec un essai de 24 000 km presque sans panne. La Spirit of Ecstasy orne le radiateur depuis 1911. BMW possède la marque de voitures depuis 2003 et la fabrique à Goodwood."],
      p: [["1906", "Charles Rolls gagne le Tourist Trophy."]],
      r: [["575 km/h en 1938", "George Eyston bat le record du monde de vitesse avec Thunderbolt, mue par deux moteurs d'avion Rolls-Royce."]],
      d: [["1910", "Charles Rolls est le premier Britannique tué dans un accident d'avion motorisé."], ["1971", "Le développement du réacteur RB211 mène l'entreprise à la faillite. L'activité automobile est séparée en 1973."]]
    },
    rimac: {
      i: ["Mate Rimac", "2009", "Sveta Nedelja", "Croatie"], t: "Parti d'une vieille BMW dans un garage, devenu patron de Bugatti.",
      h: ["Mate Rimac casse le moteur de sa BMW Série 3 E30 en course et la convertit à l'électricité. Il fonde sa société en 2009.", "La Nevera arrive en 2021. La même année, il prend la tête de Bugatti Rimac, créée avec Porsche. L'entreprise fournit aussi des batteries et moteurs à d'autres marques."],
      r: [["431,45 km/h", "Nevera R, 2025."], ["23 records en un jour", "Nevera, 2023, dont le 0-400-0 km/h."], ["0-400-0 en 25,79 s", "Nevera R, 2025."]],
      d: [["2017", "Richard Hammond détruit une Concept One pendant un tournage en Suisse. Il s'en sort avec un genou fracturé."]]
    },
    cadillac: {
      t: "Le standard du luxe américain, désormais en Formule 1.",
      h: ["Henry Leland, mécanicien de précision, crée Cadillac en 1902 sur les restes d'une entreprise d'Henry Ford. General Motors l'achète en 1909.", "La marque adopte le démarreur électrique en 1912, un V8 de grande série en 1914 et un V16 en 1930. Les V-Series lui redonnent le goût du sport."],
      p: [["2017-2020", "Quatre victoires de suite aux 24 Heures de Daytona avec la DPi-V.R."], ["2023", "Victoire aux 12 Heures de Sebring et podium au Mans."], ["2025", "Première ligne entière au Mans."]],
      r: [["Dewar Trophy 1908 et 1912", "Pour les pièces interchangeables, puis pour le démarreur et l'éclairage électriques."]],
      d: [["2026", "Première saison de Formule 1, conclue à la dernière place."], ["1982", "La Cimarron, simple Chevrolet mieux habillée, abîme durablement l'image de la marque."]],
      k: [["V8 Northstar", "Joints de culasse et goujons fragiles jusqu'au début des années 2000."], ["V8-6-4 de 1981", "Désactivation de cylindres trop en avance sur l'électronique de l'époque."]]
    },
    skoda: {
      t: "Plus d'un siècle de sport, dont beaucoup oublient la moitié.",
      h: ["Václav Laurin et Václav Klement réparent des vélos à Mladá Boleslav à partir de 1895, puis construisent des motos et des voitures. Škoda les rachète en 1925.", "Nationalisée après la guerre, la marque produit des voitures simples à moteur arrière. Volkswagen la relance à partir de 1991."],
      p: [["Rallye", "La Fabia, en versions S2000, R5 et Rally2, a gagné de nombreux titres mondiaux de deuxième catégorie."], ["1977", "Victoire de classe au Monte-Carlo avec la 130 RS."]],
      r: [["365 km/h", "Octavia vRS préparée sur le lac salé de Bonneville, 2011."]],
      d: [["1999-2005", "Aucune victoire en première catégorie mondiale avec l'Octavia puis la Fabia WRC."]],
      k: [["1.2 TSI", "Chaîne de distribution des premières versions."], ["DSG7", "Embrayages secs et mécatronique, comme chez Volkswagen."]]
    },
    tvr: {
      i: ["Trevor Wilkinson", "1947", "Blackpool", "Royaume-Uni"], t: "Pas d'ABS, pas d'airbag, pas d'excuses.",
      h: ["Trevor Wilkinson tire le nom TVR de son prénom. La marque construit des voitures de sport légères en fibre de verre à Blackpool.", "Sous Peter Wheeler, à partir de 1981, viennent les Griffith, Chimaera, Cerbera et Sagaris, avec des moteurs maison et aucune aide à la conduite, par choix."],
      d: [["1975", "Un incendie détruit une partie de l'usine."], ["2006", "La production s'arrête deux ans après le rachat par Nikolaï Smolenski."], ["Depuis 2017", "La nouvelle Griffith, présentée cette année-là, n'est toujours pas livrée."]],
      k: [["Speed Six", "Usure de la distribution sur les premiers six-cylindres maison."], ["Châssis tubulaire", "Les tubes extérieurs rouillent sous la coque."]]
    },
    auto: {
      i: ["Audi, DKW, Horch et Wanderer", "1932", "Chemnitz", "Allemagne"], t: "Seize cylindres dans le dos du pilote.",
      h: ["Quatre marques saxonnes s'unissent en 1932 pour survivre à la crise. Leur emblème, quatre anneaux, est aujourd'hui celui d'Audi.", "Les voitures de Grand Prix, conçues à l'origine par le bureau de Ferdinand Porsche, placent leur V16 derrière le pilote vingt ans avant tout le monde. Elles courent avec l'argent et la propagande du régime nazi."],
      p: [["1936", "Bernd Rosemeyer champion d'Europe sur la Type C."], ["1934-1939", "Duel permanent avec Mercedes, les fameuses Flèches d'argent."]],
      r: [["Plus de 400 km/h sur route", "Bernd Rosemeyer, premier à franchir ce cap sur une route normale, en 1937."]],
      d: [["1938", "Bernd Rosemeyer se tue le 28 janvier en tentant de reprendre un record à Mercedes sur autoroute."], ["1945", "Les usines de Saxe se retrouvent en zone soviétique. L'entreprise renaît à Ingolstadt en 1949."]]
    },
    saubermercedes: {
      i: ["Peter Sauber", "", "Hinwil", "Suisse"], t: "Le retour des Flèches d'argent, par la Suisse.",
      h: ["Peter Sauber construit des prototypes en Suisse et les équipe de V8 Mercedes à partir du milieu des années 1980. En 1989, le constructeur s'engage officiellement et les voitures deviennent argentées.", "L'équipe forme de jeunes pilotes, dont Michael Schumacher. Peter Sauber passe à la Formule 1 en 1993."],
      p: [["1989", "Doublé aux 24 Heures du Mans avec la C9."], ["1989, 1990", "Deux titres mondiaux des voitures de sport par équipes."]],
      r: [["Environ 400 km/h", "atteints par la C9 dans la ligne droite des Hunaudières en 1989, un an avant l'ajout des chicanes."]],
      d: [["1988", "Forfait au Mans après l'éclatement d'un pneu à très haute vitesse aux essais."]]
    },
    mg: {
      i: ["Cecil Kimber", "1924", "Abingdon", "Royaume-Uni"], t: "La voiture de sport anglaise pour tous.",
      h: ["Cecil Kimber, directeur des Morris Garages d'Oxford, habille des Morris en voitures de sport à partir de 1923-1924. Les initiales restent.", "Les Midget, MGA et MGB font aimer le roadster au monde entier, surtout aux Américains. La marque appartient aujourd'hui au chinois SAIC."],
      p: [["1933", "Victoire de classe et prix par équipes aux Mille Miglia avec la K3."]],
      r: [["395 km/h en 1957", "Stirling Moss dans l'EX181, avec un moteur de 1,5 litre."], ["Plus de 500 000 MGB", "produites de 1962 à 1980."]],
      d: [["1980", "Fermeture de l'usine d'Abingdon."], ["2005", "Faillite de MG Rover, plus de 5 000 emplois perdus à Longbridge."]],
      k: [["MGF et TF", "Joint de culasse du moteur Rover série K."], ["MGB", "Corrosion des bas de caisse, qui font partie de la structure."]]
    },
    polestar: {
      i: ["", "1996", "Göteborg", "Suède"], t: "D'une écurie de course à une marque électrique.",
      h: ["L'histoire commence en 1996 avec Flash Engineering, l'écurie de Jan Nilsson en championnat suédois, engagée avec des Volvo. Elle prend le nom de Polestar en 2005.", "Volvo rachète l'activité en 2015 et en fait une marque à part en 2017. La Polestar 1, coupé hybride de 609 ch, ouvre la voie à des modèles tout électriques."],
      p: [["2017", "Thed Björk champion du monde des voitures de tourisme avec la Volvo S60 Polestar."]],
      d: [["2022", "Entrée en Bourse à New York, suivie d'une forte chute de l'action."]],
      k: [["Polestar 2", "Les premières voitures livrées sont toutes rappelées en 2020 pour des coupures de propulsion."]]
    },
    shelby: {
      i: ["Carroll Shelby", "1962", "Las Vegas", "États-Unis"], t: "Un éleveur de poulets texan qui bat Ferrari.",
      h: ["Carroll Shelby gagne Le Mans en 1959 sur Aston Martin, puis doit arrêter de piloter à cause de son cœur. Il installe un V8 Ford dans un léger roadster AC : la Cobra est née en 1962.", "Il prépare ensuite les Mustang GT350 et GT500 et mène les GT40 à la victoire au Mans."],
      p: [["1965", "Premier titre mondial GT pour une marque américaine, avec la Cobra Daytona Coupé."], ["1966, 1967", "L'équipe Shelby gagne Le Mans pour Ford."]],
      r: [["42,9 millions de dollars", "Une Cobra Daytona Coupé de 1964 vendue à Pebble Beach en août 2026."]],
      d: [["1966", "Ken Miles se tue en essayant la Ford J à Riverside."], ["1999", "La Series 1, seule voiture entièrement conçue par Shelby, est un échec commercial."]]
    },
    morgan: {
      t: "Du frêne, de l'aluminium et de la patience.",
      h: ["H. F. S. Morgan construit un trois-roues en 1909 et fonde sa société à Malvern. L'entreprise reste familiale jusqu'en 2019, quand un fonds italien en prend le contrôle.", "L'ossature de la carrosserie est toujours en frêne, travaillé à la main. La Plus 8 à moteur V8 Rover est produite de 1968 à 2004."],
      p: [["1962", "Victoire de classe aux 24 Heures du Mans avec une Plus 4."]],
      r: [["Des années d'attente", "Dans les années 1970 et 1980, il fallait patienter jusqu'à dix ans pour recevoir sa voiture."]],
      k: [["Ossature en bois", "À inspecter autour des portes et des passages de roue sur les voitures anciennes."]]
    },
    ariel: {
      i: ["Simon Saunders", "1999", "Crewkerne", "Royaume-Uni"], t: "Un châssis, un moteur, et rien d'autre.",
      h: ["Ariel est d'abord un fabricant de cycles et de motos du dix-neuvième siècle. Simon Saunders reprend le nom et lance l'Atom, dérivée d'un projet étudiant de l'université de Coventry.", "Son châssis tubulaire visible tient lieu de carrosserie. Le tout-terrain Nomad suit en 2015. L'équipe produit environ une centaine de voitures par an."],
      r: [["1:15.1 sur le circuit de Top Gear", "Atom V8, 2011 : record de l'émission à l'époque."]]
    },
    de: {
      i: ["Alejandro de Tomaso", "1959", "Modène", "Italie"], t: "Un V8 américain sous une robe italienne.",
      h: ["Alejandro de Tomaso, pilote argentin exilé en Italie, fonde sa marque à Modène en 1959. La Mangusta puis la Pantera de 1971 associent moteur Ford et style de Ghia.", "Il a aussi dirigé Maserati, Innocenti et Moto Guzzi. Le nom a été relancé en 2019 avec la P72."],
      d: [["1970", "Piers Courage se tue au Grand Prix des Pays-Bas sur la De Tomaso engagée par Frank Williams."], ["2004", "Liquidation, un an après la mort du fondateur."], ["2012", "Une première relance italienne se termine en faillite."]],
      k: [["Pantera", "Surchauffe, corrosion et finition inégale des premières voitures."]]
    },
    triumph: {
      i: ["Siegfried Bettmann", "1885", "Coventry", "Royaume-Uni"], t: "TR, Spitfire et cheveux au vent.",
      h: ["Triumph vend des bicyclettes en 1885, puis des motos et, à partir de 1923, des voitures. Standard rachète la branche automobile en 1944.", "La série des TR, de 1953 à 1981, et la Spitfire en font un pilier du roadster britannique. BMW détient aujourd'hui le nom."],
      p: [["1961", "Prix par équipes aux 24 Heures du Mans : les trois TRS terminent la course."]],
      r: [["Dolomite Sprint, 1973", "L'une des premières berlines de série à seize soupapes."]],
      d: [["1984", "La marque automobile disparaît avec l'Acclaim, une Honda assemblée au Royaume-Uni."]],
      k: [["Stag", "Le V8 maison surchauffe facilement : circuit de refroidissement à fiabiliser en priorité."], ["TR7", "Qualité de fabrication très irrégulière au début."]]
    },
    land: {
      i: ["Maurice Wilks", "1948", "Solihull", "Royaume-Uni"], t: "Dessiné dans le sable d'une plage galloise.",
      h: ["Maurice Wilks, ingénieur chez Rover, imagine un véhicule agricole inspiré de la Jeep. Le Land Rover est présenté à Amsterdam en 1948. Sa carrosserie est en aluminium, car l'acier est rationné.", "Le Range Rover de 1970 marie confort de berline et vraies aptitudes en tout-terrain. BMW, Ford puis Tata se succèdent comme propriétaires."],
      p: [["1979, 1981", "Victoires au Paris-Dakar avec le Range Rover, dont la toute première édition."], ["2026", "Le Defender gagne la nouvelle catégorie de série du Dakar."]],
      r: [["Plus de deux millions", "de Land Rover et Defender classiques produits de 1948 à 2016."]],
      d: [["2025", "Une cyberattaque arrête la production pendant plusieurs semaines."]],
      k: [["Diesel TDV6", "Rupture de vilebrequin possible sur les 2.7 et 3.0."], ["Ingenium", "Chaîne de distribution des premiers diesels."], ["Suspension pneumatique", "Compresseur et coussins à prévoir au budget."]]
    },
    kia: {
      t: "La marque qui a tout misé sur le dessin.",
      h: ["Fondée en 1944 pour fabriquer des tubes et des pièces de vélo, Kia produit des camions, puis des voitures dans les années 1970.", "En faillite en 1997, elle rejoint Hyundai l'année suivante. L'arrivée du styliste Peter Schreyer, venu d'Audi en 2006, change son image."],
      p: [["2022", "L'EV6 est élue voiture de l'année en Europe."], ["2024, 2025", "Les EV9 puis EV3 sont élues voiture mondiale de l'année."]],
      d: [["1997", "Faillite pendant la crise financière asiatique."]],
      k: [["Moteurs Theta II", "Mêmes défauts de coussinets que chez Hyundai."], ["Vols de voitures", "Modèles américains sans antidémarrage visés à partir de 2021."]]
    },
    jeep: {
      i: ["Bantam, Willys-Overland et Ford", "1941", "Toledo", "États-Unis"], t: "Née pour la guerre, restée pour l'aventure.",
      h: ["En 1940, l'armée américaine demande un véhicule léger à quatre roues motrices. Bantam dessine le premier prototype, Willys et Ford le produisent : environ 640 000 exemplaires pendant la guerre.", "La CJ civile arrive en 1945, le Cherokee XJ en 1984. AMC, Chrysler puis Stellantis ont possédé la marque."],
      r: [["6 646 mètres d'altitude", "Un Wrangler sur le volcan Ojos del Salado, au Chili, en 2007 : record du monde à l'époque."]],
      k: [["« Death wobble »", "Violente oscillation de l'essieu avant rigide si les articulations sont usées."], ["Grand Cherokee", "Rappels pour le réservoir arrière exposé (2013) et pour le levier de vitesses trompeur (2016)."], ["Piratage à distance", "1,4 million de véhicules rappelés en 2015 après la démonstration de deux chercheurs."]]
    },
    chenard: {
      i: ["Ernest Chenard et Henri Walcker", "", "Gennevilliers", "France"], t: "Le tout premier vainqueur du Mans.",
      h: ["Chenard & Walcker construit des voitures à partir du début du vingtième siècle et fait partie des grands constructeurs français des années 1920."],
      p: [["1923", "André Lagache et René Léonard gagnent les premières 24 Heures du Mans avec 2 209 km parcourus."], ["1925", "Victoire aux 24 Heures de Spa avec le même équipage."]],
      d: [["Années 1930", "Affaiblie par la crise, la marque perd son indépendance et disparaît après la guerre."]]
    },
    lorrainedietrich: {
      i: ["", "1896", "Argenteuil", "France"], t: "La première marque à gagner deux fois au Mans.",
      h: ["La branche automobile de l'entreprise ferroviaire de la famille de Dietrich naît à la fin du dix-neuvième siècle entre l'Alsace et la Lorraine. La croix de Lorraine orne ses calandres.", "La B3-6 à six cylindres, au milieu des années 1920, est son chef-d'œuvre."],
      p: [["1925, 1926", "Deux victoires de suite aux 24 Heures du Mans, avec un triplé en 1926."]],
      d: [["1935", "L'entreprise abandonne l'automobile pour les moteurs d'avion et le matériel militaire."]]
    },
    lagonda: {
      i: ["Wilbur Gunn", "1906", "Staines", "Royaume-Uni"], t: "Un chanteur d'opéra américain, une rivière de l'Ohio et une victoire au Mans.",
      h: ["Wilbur Gunn, Américain installé en Angleterre, donne à sa marque le nom d'un cours d'eau proche de sa ville natale.", "W. O. Bentley y dessine un V12 à la fin des années 1930. David Brown rachète la société en 1947 et l'associe à Aston Martin."],
      p: [["1935", "Victoire aux 24 Heures du Mans avec la M45R de John Hindmarsh et Luis Fontés."]],
      d: [["1935", "La société est en faillite l'année même de sa victoire."]],
      k: [["Berline de 1976", "Son tableau de bord électronique, l'un des premiers au monde, accumule les pannes."]]
    },
    delahaye: {
      i: ["Émile Delahaye", "1894", "Tours puis Paris", "France"], t: "La 135 : belle en ville, redoutable en course.",
      h: ["Émile Delahaye commence à Tours en 1894. L'entreprise s'installe à Paris et vit longtemps de ses camions et voitures de pompiers.", "La 135 de 1935, habillée par Figoni et Falaschi ou Chapron, devient une icône de l'élégance française."],
      p: [["1938", "Victoire aux 24 Heures du Mans avec Eugène Chaboud et Jean Trémoulet."], ["1937, 1939", "Victoires au Monte-Carlo."], ["1938", "René Dreyfus bat les Mercedes au Grand Prix de Pau."]],
      d: [["1954", "Écrasée par les taxes sur les grosses cylindrées, la marque est absorbée par Hotchkiss et s'arrête."]]
    },
    talbotlago: {
      i: ["Antonio Lago", "1935", "Suresnes", "France"], t: "La victoire presque solitaire de Louis Rosier.",
      h: ["Antonio Lago reprend l'usine Talbot de Suresnes au milieu des années 1930. La T150 en goutte d'eau de Figoni et Falaschi compte parmi les plus belles voitures jamais dessinées."],
      p: [["1950", "Victoire aux 24 Heures du Mans : Louis Rosier conduit presque toute la course, son fils Jean-Louis ne prend le volant que deux tours."], ["1949", "Louis Rosier bat Ferrari au Grand Prix de Belgique."]],
      d: [["1952", "Pierre Levegh, seul au volant pendant plus de 22 heures, casse son moteur en tête du Mans à un peu plus d'une heure de l'arrivée."], ["1958", "La marque, ruinée, est cédée à Simca."]]
    },
    matra: {
      i: ["Marcel Chassagny", "1964", "Romorantin", "France"], t: "Un V12 qui hurle et trois Le Mans de suite.",
      h: ["Fabricant de missiles, Matra se lance dans l'automobile en 1964 en reprenant René Bonnet. Jean-Luc Lagardère veut la gloire en course et l'obtient en moins de dix ans.", "Côté route : Djet, 530, Bagheera à trois places de front, Murena, Rancho, puis le Renault Espace."],
      p: [["1972-1974", "Trois victoires de suite aux 24 Heures du Mans avec la MS670."], ["1969", "Champion du monde de Formule 1 avec Jackie Stewart, équipe de Ken Tyrrell et moteur Ford."], ["1973, 1974", "Champion du monde d'endurance."]],
      d: [["2003", "L'échec du Renault Avantime, produit à 8 557 exemplaires, entraîne la fermeture de l'usine de Romorantin."]],
      k: [["Bagheera et Rancho", "Structure en acier mal protégée sous la carrosserie en polyester. La Murena, elle, est galvanisée."]]
    },
    mirage: {
      i: ["John Wyer", "1967", "Slough", "Royaume-Uni"], t: "Bleu ciel et orange.",
      h: ["John Wyer, ancien directeur d'Aston Martin, développe ses propres prototypes à partir de la Ford GT40, avec le soutien du pétrolier Gulf."],
      p: [["1975", "Victoire aux 24 Heures du Mans avec la GR8 de Jacky Ickx et Derek Bell."], ["1967", "Victoire aux 1 000 km de Spa avec Jacky Ickx."], ["1976, 1977", "Deux deuxièmes places au Mans après la vente de l'équipe."]]
    },
    rondeau: {
      i: ["Jean Rondeau", "1978", "Champagné, Sarthe", "France"], t: "Le seul à avoir gagné Le Mans dans une voiture portant son nom.",
      h: ["Jean Rondeau est né au Mans. Il construit d'abord les Inaltera, puis ses propres voitures dans un atelier à deux pas du circuit."],
      p: [["1980", "Victoire aux 24 Heures du Mans avec Jean-Pierre Jaussaud sur la M379B."]],
      d: [["1982", "Le titre mondial des constructeurs lui échappe de peu face à Porsche."], ["1985", "Jean Rondeau se tue à 39 ans sur un passage à niveau, près du Mans."]]
    },
    dauer: {
      i: ["Jochen Dauer", "", "Nuremberg", "Allemagne"], t: "Une voiture de course avec une plaque d'immatriculation.",
      h: ["Le pilote Jochen Dauer transforme la Porsche 962 de course en voiture de route au début des années 1990. Porsche y voit un moyen de revenir au Mans par la catégorie GT."],
      p: [["1994", "Victoire aux 24 Heures du Mans avec Yannick Dalmas, Hurley Haywood et Mauro Baldi. Le succès est compté dans les 19 de Porsche."]],
      r: [["404 km/h", "Dauer 962 Le Mans de route, 1998."]]
    },
    abarth: {
      t: "Le scorpion qui pique les grosses cylindrées.",
      h: ["Carlo Abarth, né à Vienne sous le signe du scorpion, fonde sa société en 1949. Ses pots d'échappement et ses Fiat 600 gonflées deviennent célèbres dans toute l'Italie.", "Fiat rachète l'entreprise en 1971 et lui confie ses voitures de rallye. La marque est relancée en 2007 avec la Grande Punto puis la 500."],
      p: [["1977, 1978, 1980", "Elle prépare la Fiat 131 Abarth, trois fois championne du monde des rallyes."], ["Années 1960", "Des milliers de victoires de classe revendiquées en circuit et en course de côte."]],
      r: [["Records de Monza", "Plusieurs records internationaux d'endurance en petite cylindrée avec des voitures profilées, dès 1956."]]
    },
    dacia: {
      t: "La marque du juste prix a gagné le Dakar.",
      h: ["Dacia naît en 1966 en Roumanie et assemble des Renault 8, puis la 1300, dérivée de la Renault 12, produite sous différentes formes jusqu'en 2004.", "Renault prend le contrôle en 1999. La Logan de 2004 et le Duster de 2010 en font un phénomène européen."],
      p: [["2026", "Victoire au Dakar avec le Sandrider de Nasser Al-Attiyah, dès sa deuxième participation."]],
      d: [["2026", "Quelques semaines après la victoire, Renault annonce la fin du programme de rallye-raid."]],
      k: [["1.2 TCe", "Consommation d'huile excessive, comme chez Renault, sur les moteurs d'avant 2016."], ["Tests Euro NCAP", "Notes souvent basses, faute d'aides à la conduite."]]
    },
    prodrive: {
      i: ["David Richards", "1984", "Banbury", "Royaume-Uni"], t: "L'atelier derrière l'Impreza bleue.",
      h: ["David Richards, champion du monde comme copilote d'Ari Vatanen en 1981, fonde Prodrive en 1984. L'entreprise prépare et engage des voitures pour les constructeurs.", "Elle construit en 2022 la P25, une Impreza réinventée produite à 25 exemplaires."],
      p: [["1995-2003", "Trois titres constructeurs et trois titres pilotes en rallye avec Subaru."], ["2007, 2008, 2014, 2017, 2020", "Victoires de catégorie au Mans avec Aston Martin."], ["2022, 2023", "Deux deuxièmes places au Dakar pour Sébastien Loeb avec le Hunter."]]
    },
    saab: {
      t: "Un avion de chasse à quatre roues, disaient ses fans.",
      h: ["L'avionneur suédois Saab présente un prototype de voiture en 1947 et lance la 92 fin 1949. Ses ingénieurs aéronautiques soignent l'aérodynamisme et la sécurité.", "La 99 Turbo de 1977 démocratise la suralimentation. General Motors prend la moitié du capital en 1990, puis le reste en 2000."],
      p: [["1962, 1963", "Erik Carlsson gagne deux fois le Monte-Carlo avec la 96."], ["1960-1962", "Trois victoires de suite au RAC Rally."]],
      r: [["100 000 km à 213 km/h", "Trois 9000 Turbo de série roulent sans relâche à Talladega en 1986."]],
      d: [["2010-2011", "Vendue au petit néerlandais Spyker, la marque fait faillite le 19 décembre 2011."]],
      k: [["Module d'allumage", "La « cassette » rouge ou noire tombe souvent en panne."], ["9-5 et 9-3", "Dépôts d'huile dans le carter : vidanges rapprochées conseillées."]]
    },
    pontiac: {
      i: ["General Motors", "1926", "Pontiac, Michigan", "États-Unis"], t: "La GTO a allumé la mèche des muscle cars.",
      h: ["General Motors crée Pontiac en 1926. John DeLorean et son équipe glissent en 1964 un gros V8 dans une berline moyenne : la GTO lance la mode des muscle cars.", "La Firebird Trans Am devient une vedette de cinéma dans les années 1970."],
      p: [["1989, 2000, 2002", "Champion NASCAR avec Rusty Wallace, Bobby Labonte puis Tony Stewart."]],
      d: [["2009-2010", "La marque est sacrifiée lors de la faillite de General Motors."]],
      k: [["Fiero", "Incendies de compartiment moteur sur le modèle 1984 : rappel massif."]]
    },
    chrysler: {
      i: ["Walter P. Chrysler", "1925", "Auburn Hills", "États-Unis"], t: "Trois sauvetages en un siècle.",
      h: ["Walter Chrysler transforme Maxwell en Chrysler en 1925. La marque se fait connaître par ses ingénieurs : freins hydrauliques, V8 HEMI en 1951.", "La C-300 de 1955 est la première voiture américaine de série à 300 ch. En 1963, une cinquantaine de voitures à turbine sont prêtées à des familles."],
      p: [["1955, 1956", "Champion NASCAR avec les C-300 et 300B de l'équipe Kiekhaefer."]],
      d: [["1934", "L'Airflow aérodynamique, trop en avance, est un échec commercial."], ["1979", "L'État américain garantit ses emprunts pour éviter la faillite."], ["2009", "Mise sous protection de la loi sur les faillites, puis alliance avec Fiat."]],
      k: [["V6 2.7", "Dépôts d'huile pouvant détruire le moteur."], ["Boîte Ultradrive", "Pannes nombreuses à partir de 1989."]]
    },
    caterham: {
      i: ["Graham Nearn", "1973", "Caterham puis Dartford", "Royaume-Uni"], t: "La Lotus Seven n'est jamais morte.",
      h: ["Concessionnaire Lotus, Graham Nearn rachète les droits de la Seven en 1973 et continue à la produire. Elle est toujours vendue, montée ou en kit.", "Moins de 600 kg, pas de portes, pas d'aides : la recette de Colin Chapman n'a presque pas changé."],
      d: [["2012-2014", "L'équipe de Formule 1 au nom de Caterham disparaît sans avoir marqué un point."]],
      k: [["Moteurs Rover série K", "Joint de culasse à surveiller sur les modèles des années 1990 et 2000."]]
    },
    iso: {
      i: ["Renzo Rivolta", "1953", "Bresso", "Italie"], t: "De l'Isetta à la Grifo.",
      h: ["Renzo Rivolta fabrique des réfrigérateurs et des scooters avant d'inventer l'Isetta, la voiture-bulle que BMW construira sous licence.", "En 1962, il change de monde avec l'Iso Rivolta, puis la Grifo : châssis de Giotto Bizzarrini, dessin de Bertone, V8 Corvette."],
      p: [["1965", "Victoire de classe au Mans avec la Grifo A3/C."]],
      d: [["1966", "Mort de Renzo Rivolta."], ["1974", "Le choc pétrolier emporte la marque, après une aventure en Formule 1 avec Frank Williams."]]
    },
    genesis: {
      i: ["Hyundai", "2015", "Séoul", "Corée du Sud"], t: "Le luxe coréen se lance au Mans.",
      h: ["D'abord nom d'un modèle Hyundai, Genesis devient une marque à part en 2015. Le dessin est confié à des stylistes venus de Bentley et d'Audi.", "Sa branche sportive, Magma, engage un prototype en endurance."],
      p: [["2026", "Première marque sud-coréenne à courir dans la catégorie reine des 24 Heures du Mans, et à terminer la course."]]
    },
    cupra: {
      i: ["SEAT", "2018", "Martorell", "Espagne"], t: "De finition sportive à marque à part entière.",
      h: ["Cupra est la contraction de Cup Racing. Le nom apparaît sur l'Ibiza de 1996, qui célèbre les titres en rallye.", "SEAT en fait une marque séparée en 2018. Le Formentor de 2020 est son premier modèle exclusif."],
      p: [["2021", "Mattias Ekström gagne la première saison du championnat électrique PURE ETCR."]]
    },
    lucid: {
      i: ["", "2007", "Newark, Californie", "États-Unis"], t: "La championne de l'autonomie.",
      h: ["Née en 2007 sous le nom d'Atieva pour fabriquer des batteries, l'entreprise devient Lucid en 2016. Peter Rawlinson, ancien ingénieur en chef de la Tesla Model S, conçoit la berline Air, livrée à partir de 2021."],
      r: [["1 205 km avec une seule charge", "Air Grand Touring, entre Saint-Moritz et Munich, en 2025."], ["1 251 ch", "Air Sapphire à trois moteurs."]],
      d: [["Depuis 2021", "Lourdes pertes chaque année, comblées par le fonds souverain saoudien."]]
    },
    pininfarina: {
      i: ["Battista Farina", "1930", "Turin", "Italie"], t: "Il a habillé Ferrari pendant soixante ans.",
      h: ["Battista « Pinin » Farina ouvre sa carrosserie en 1930. La Cisitalia 202 de 1947 entre au musée d'art moderne de New York.", "La maison dessine la plupart des Ferrari de route du début des années 1950 au début des années 2010. En 2018, une marque de voitures porte enfin son nom, avec la Battista électrique."],
      r: [["1 900 ch", "Battista, voiture de route la plus puissante jamais construite en Italie à sa sortie."], ["0 à 100 km/h en 1,86 s", "Battista, 2022."]],
      d: [["2008", "Andrea Pininfarina, petit-fils du fondateur, meurt dans un accident de scooter."], ["2015", "Très endettée, l'entreprise passe sous le contrôle de l'indien Mahindra."]]
    },
    ram: {
      i: ["Dodge", "2009", "Auburn Hills", "États-Unis"], t: "Les pick-up de Dodge, à leur compte.",
      h: ["Ram était un modèle de Dodge avant de devenir une marque de pick-up et d'utilitaires, séparée après la faillite de Chrysler.", "Le TRX de 2021 et son V8 suralimenté de 712 ch répond au Ford Raptor."],
      r: [["248,8 km/h en 2004", "Le Dodge Ram SRT-10 à moteur V10 de Viper devient le pick-up de série le plus rapide du monde."]],
      k: [["Diesel Cummins", "Le motoriste paie une amende record de près de 1,7 milliard de dollars pour des logiciels antipollution trompeurs sur ces pick-up."]]
    },
    buick: {
      i: ["David Dunbar Buick", "1903", "Détroit", "États-Unis"], t: "La marque sur laquelle General Motors a été bâtie.",
      h: ["David Buick, inventeur écossais, crée la marque en 1903. William Durant s'en sert pour fonder General Motors en 1908.", "Dans les années 1980, la Regal Grand National noire à V6 turbo bat les V8 en accélération. La GNX de 1987 est produite à 547 exemplaires."],
      d: [["1929", "David Buick, écarté très tôt de son entreprise, meurt dans la pauvreté."]]
    }
  });
})();
