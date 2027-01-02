// Nouveautés du site, la plus récente en premier. À compléter à chaque mise en ligne qui change quelque chose pour les joueurs.
// id : augmente de 1 à chaque fois. extension : numéro de version, seulement si l'extension est à remettre à jour.
window.NOUVEAUTES = [
  { id: 20, date: '2027-01-02', titre: 'Les maps les plus farmées', extension: '1.33.0', points: [
    'Sur la Carte, « Maps les plus farmées » montre combien de groupes de monstres ont été battus sur chaque map où tu es passé, et celles où personne n’en a encore battu.',
    'Coche « Colorer la carte » pour les voir d’un coup d’œil.',
    'C’est un minimum : le jeu remet peut-être ce compteur à zéro de temps en temps.',
  ], lien: ['Ouvrir la Carte', 'index.html'] },
  { id: 19, date: '2027-01-01', titre: 'Une faille finie disparaît de la carte', extension: '1.32.2', points: [
    'Quand une faille est terminée, le jeu laisse une trace « fil rompu » sur la map. L’extension et la carte la prenaient pour une faille encore là.',
    'Recharge la carte : ces fausses failles s’effacent toutes seules.',
  ] },
  { id: 18, date: '2027-01-01', titre: 'Le prix des points de stats, dans Builds', points: [
    'Un tableau montre combien coûte chaque +1. Force, Intelligence et Agilité passent à 2 points à partir de 151, Chance et Sagesse à partir de 201.',
    'La Vitalité et les défenses restent à 1 point, au moins jusqu’à 500.',
  ], lien: ['Ouvrir Builds', 'equipe.html#builds'] },
  { id: 17, date: '2026-12-31', titre: 'Les recettes des Ravaudeurs, et les failles sur la carte', extension: '1.32.1', points: [
    'Première faille battue ! On connaît les ingrédients des sept runes : de 6 à 9 Fils de faille, et 3 d’une ressource qui se récolte. Forage est la moins chère.',
    'Cette faille a donné 5 Fils de faille.',
    'Avec la nouvelle extension, chaque faille que tu croises se note sur ta carte : source, gisement bloqué, ronde, convoi… même sans Ravaudeur dessus.',
    'Le fil doré est dessiné jusqu’à la map où il mène. Il est rouge s’il est rompu, et plus pâle après une heure.',
    'C’est tout neuf, et lu dans le code du jeu : si quelque chose te paraît faux, dis-le-nous !',
  ], lien: ['Voir les recettes', 'equipe.html#ateliers'] },
  { id: 16, date: '2026-12-31', titre: 'Mise à jour du jeu : la Faille des Ravaudeurs', points: [
    'Sept runes de niveau 30 à tisser avec du Fil de faille : Double pointe, Coupe en biais, Mise en orbite, Points de suture, Contrepoids, Forage et Jet de vapeur. Leur coût en mana et en énergie et leurs conditions pour les porter sont dans « Recettes », parmi les recettes à apprendre.',
    'Cinq Ravaudeurs à affronter, jusqu’à six joueurs : Compas, Sécateur, Armillaire, Éventail et Fil à plomb. Un Compas peut bloquer un gisement : il faut le battre pour reprendre la récolte.',
    'Pour les trouver, suis les tirets dorés vers la sortie de la map. Avec l’extension, ceux que tu croises s’épinglent sur la carte, dans « Monstres rares ».',
    'On ne connaît pas encore les ingrédients de ces runes, ni le butin des Ravaudeurs. Si tu en apprends une ou que tu en bats un, envoie ton fichier !',
    'Merci à Capsuline : les Bottes de fouisseur tombent sur Mottecorne.',
  ], lien: ['Voir les recettes', 'equipe.html#ateliers'] },
  { id: 15, date: '2026-12-29', titre: 'Les derniers ajouts, bien visibles', points: [
    'L’Accueil et cette page montrent ce qui vient d’être découvert, par qui et quand.',
    'Dans le Bestiaire, le butin ajouté depuis moins d’une semaine est marqué « Nouveau », et un bouton « Récents » ne garde que lui.',
  ] },
  { id: 14, date: '2026-12-29', titre: 'Le mur des découvertes', extension: '1.31.0', points: [
    'On voit maintenant qui a apporté quoi au site. Envoie ton fichier pour y entrer. La case « Ton pseudo » est facultative ; la nouvelle extension la remplit pour toi.',
    'Bienvenue à Capsuline : un village dans la Forêt profonde, et les fiches de Maître des Étirements et de Petite Bourrasque. Merci !',
  ], lien: ['Voir le mur', 'aider.html#mur'] },
  { id: 13, date: '2026-12-29', titre: 'Onze nouveaux butins, dont trois runes de mobilité', points: [
    'On sait qui les lâche : Crochet d’épine sur Cactrogne, Pas d’éclipse sur Longue-Ombre, Talonnade sur Virebrin. Leurs conditions pour les porter sont affichées.',
    'Le butin de Miragoutte et de Bourrameau est maintenant complet.',
    'Il reste deux runes à trouver : Élan de schiste (Plateau frais) et Croc plongeant (Forêt de pins enneigée).',
  ], lien: ['Voir les cinq runes', 'equipe.html?q=mobilite#trouver'] },
  { id: 12, date: '2026-12-29', titre: 'Mise à jour du jeu : runes de mobilité et Chance', points: [
    'Cinq runes à découvrir sur les monstres : Élan de schiste, Crochet d’épine, Croc plongeant, Pas d’éclipse et Talonnade. Leur effet et leur biome sont dans « À trouver » et dans le Bestiaire.',
    'La Chance augmente maintenant le butin. Le simulateur de builds affiche ton bonus.',
    'On ne sait pas encore quel monstre lâche quelle rune : si tu en trouves une, dis-le-nous !',
  ], lien: ['Voir les cinq runes', 'equipe.html?q=mobilite#trouver'] },
  { id: 11, date: '2026-12-28', titre: 'Casques, anneaux, bottes : trie ton équipement', points: [
    'Dans « Recettes » et « À trouver », choisis « Équipement » : une rangée de boutons garde seulement les casques, les anneaux, les bottes…',
    'Odette, Archibald et le Berger ont leur portrait dans les quêtes.',
    'Bestiaire : le Mouton Maillé et le Berger du Pâturage sont bien rangés dans leur donjon, Les Pâturages Silencieux.',
    'Deux idées venues de vous, merci !',
  ] },
  { id: 10, date: '2026-12-28', titre: 'Une bulle pour chaque biome, à sa couleur', points: [
    'Les bulles de la carte prennent la couleur de leur biome : on voit tout de suite lequel elles décrivent. Passe la souris dessus : le biome s’allume.',
    'Tous les biomes montrent leurs monstres, même ceux où vivent seulement le Mouton Maudit et le Gardien du Pâturage.',
  ] },
  { id: 9, date: '2026-12-28', titre: 'Les ressources de chaque biome sur la carte', points: [
    'Une nouvelle case dans « Lieux et ressources » montre ce qui se récolte dans chaque biome. Clique sur une bulle pour le détail.',
  ] },
  { id: 8, date: '2026-12-28', titre: 'Une carte plus lisible, des onglets plus clairs', points: [
    'Les monstres ne cachent plus les zaaps, les villages et les gisements : leur bulle se place à côté.',
    'Seuls les monstres propres à un biome sont dessinés. Le Mouton Maudit et le Gardien du Pâturage vivent partout ailleurs.',
    'Tu peux masquer les monstres dans « Lieux et ressources », comme le reste.',
    'Les onglets de chaque partie se voient mieux. Sans l’extension, les écrans déjà utiles passent en premier.',
  ] },
  { id: 7, date: '2026-12-28', titre: 'Le site marche maintenant sans extension', points: [
    'Bestiaire, recettes, objets, quêtes, prérequis, zaaps et villages : tout ce qu’on a découvert est visible par tous, sans rien installer.',
    'Les gisements changent de place : c’est l’extension qui les repère, map par map, et les garde dans ton navigateur.',
    'Les builds aussi : crée un Moka imaginaire et compare tout l’équipement du jeu.',
    'L’extension devient un bonus. Elle ajoute ta partie : ton équipe, ton sac, tes récoltes et ce qu’il te manque.',
    'Tu as trouvé un butin ou une recette que le site ignore ? Il te le dit, et tu peux envoyer tes découvertes depuis « Aider le site ».',
  ] },
  { id: 6, date: '2026-12-28', titre: 'Les plats se voient en cuisine', extension: '1.30.4', points: [
    'Quand un Moka cuisine, sa piste montre l’image du plat, une fois par plat prévu.',
  ] },
  { id: 5, date: '2026-12-28', titre: 'Grandes récoltes de nouveau visibles', points: [
    'Au-delà de 40 unités, les symboles disparaissaient de la piste d’un Moka. Ils sont maintenant regroupés : « un symbole = 2 unités ».',
  ] },
  { id: 4, date: '2026-12-26', titre: 'Le premier chapitre dans Quêtes', points: [
    'La nouvelle quête du jeu est affichée en français, avec ses six parcours : tu vois tout de suite celui qui n’est pas fini.',
    'Les effets des runes reprennent les nouveaux textes du jeu, plus clairs.',
  ] },
  { id: 3, date: '2026-12-24', titre: 'Runes : la nouvelle règle du jeu', points: [
    'Le jeu compare maintenant les valeurs affichées sur la fiche de ton Moka pour savoir s’il peut porter une rune. Conseils et Builds font pareil.',
  ] },
  { id: 2, date: '2026-12-24', titre: 'Toutes les runes dans « À trouver »', points: [
    'La liste compte 46 runes au lieu de 26 : celles qui ne se fabriquent pas à l’atelier y sont aussi, avec leur effet.',
    'Un objet que tu n’as jamais eu et qu’un joueur vend apparaît dans « À acheter au marché ».',
    'Quand un butin est déjà connu, la fiche de l’objet dit sur quel monstre il a été trouvé.',
    'Cette page : tu y retrouveras ce qui change sur le site.',
  ] },
  { id: 1, date: '2026-12-24', titre: 'Ouverture du site', points: [
    'La carte du monde, avec ses biomes.',
    'Avec l’extension : tes Mokas, ton sac, tes quêtes, tes builds et les gisements que tu croises.',
  ] },
];
