export type GameStatus = 'available' | 'coming_soon' | 'in_development'

export interface GameInfo {
  id: string
  title: string
  slug: string
  icon: string
  tagline: string
  description: string
  status: GameStatus
  playersRange: string
  roundDuration: string
  difficulty: string
  category: string
  tags: string[]
  highlights: string[]
  actionLabel: string
  route?: string
  accentColor: string
}

export const GAME_CATALOG: GameInfo[] = [
  {
    id: 'flashguess',
    title: 'SpeedSmik (FlashGuess)',
    slug: 'speedsmik',
    icon: '⚡',
    tagline: 'Clone JKLM : Jeu de rapidité, culture générale et buzzers en temps réel',
    description:
      'Chaque manche dévoile une question. Tapez la bonne réponse avant vos adversaires pour marquer le maximum de points. Accumulez des séries de flammes et profitez de bonus de vitesse !',
    status: 'available',
    playersRange: '1 - 16 joueurs',
    roundDuration: '10 à 20s par manche',
    difficulty: 'Adaptative (Facile à Difficile)',
    category: 'Culture & Rapidité',
    tags: ['Trivia', 'Speedrun', 'Multijoueur', 'Temps Réel'],
    highlights: [
      'Multi-catégories (Histoire, Géo, Sciences, Cinéma, Warframe...)',
      'Mode Speedrun paramétrable par difficulté',
      'Séries de bonnes réponses avec multiplicateurs x1.5 et x2.0',
      'Détection automatique du 1er joueur à trouver',
    ],
    actionLabel: 'Rejoindre une arène',
    route: '/speedsmik',
    accentColor: '#6366f1',
  },
  {
    id: 'codenames',
    title: 'Codenames',
    slug: 'codenames',
    icon: '🕵️',
    tagline: 'Faites deviner vos mots secrets avec un seul indice et un nombre',
    description:
      'Deux équipes s’affrontent sur une grille de 25 mots. Le Maître-espion donne un mot-indice et le nombre de cartes liées ; ses Agents doivent retrouver tous les mots de leur couleur sans tomber sur l’Assassin !',
    status: 'available',
    playersRange: '4 - 16 joueurs',
    roundDuration: '10 à 20 min par partie',
    difficulty: 'Déduction & Association',
    category: 'Mots & Équipes',
    tags: ['Déduction', 'Mots', 'Équipe', 'Temps Réel'],
    highlights: [
      'Grille 5x5 générée avec plus de 250 mots français',
      'Vue secrète réservée aux Maîtres-espions (clé 9/8/7/1)',
      'Validation automatique des indices (1 mot, hors mots du plateau)',
      'Journal de mission & chat en temps réel',
    ],
    actionLabel: 'Ouvrir une table',
    route: '/codenames',
    accentColor: '#10b981',
  },
  {
    id: 'uno',
    title: 'UNO Custom',
    slug: 'uno',
    icon: '🃏',
    tagline: 'Le classique UNO avec vos propres règles maison (+2 sur +2, à la volée, doublons...)',
    description:
      'Débarrassez-vous de toutes vos cartes avant vos adversaires ! Personnalisez la table selon vos envies : cumul +2/+4, jeu à la volée, pose de doublons, règle du 7 & 0 et Contre-UNO.',
    status: 'available',
    playersRange: '2 - 10 joueurs',
    roundDuration: '5 à 15 min par partie',
    difficulty: 'Cartes & Stratégie',
    category: 'Cartes & Party Game',
    tags: ['Cartes', 'Custom Rules', 'Multijoueur', 'Temps Réel'],
    highlights: [
      'Cumul configurable : +2 sur +2, +2 sur +4, +4 sur +4, +4 sur +2',
      'Mode À la volée (interception hors tour) et pose de doublons',
      'Règle du 7 (échange de main) & 0 (rotation des mains)',
      'Bouton UNO ! et Contre-UNO en temps réel',
    ],
    actionLabel: 'Ouvrir une table',
    route: '/uno',
    accentColor: '#ef4444',
  },
  {
    id: 'bombparty',
    title: 'BombParty (Tic-Tac-Boom)',
    slug: 'bombparty',
    icon: '💣',
    tagline: 'Trouvez un mot contenant la syllabe avant l\'explosion !',
    description:
      'Une bombe avec une mèche allumée passe de joueur en joueur. Trouvez rapidement un mot français valide contenant les lettres affichées pour transmettre la bombe au joueur suivant avant l\'explosion fatale.',
    status: 'coming_soon',
    playersRange: '2 - 16 joueurs',
    roundDuration: 'Temps réel sous pression',
    difficulty: 'Progressif',
    category: 'Vocabulaire & Réflexe',
    tags: ['Mots', 'Dictionnaire', 'Bombe', 'Party Game'],
    highlights: [
      'Dictionnaire de plus de 300 000 mots français officiels',
      'Système de vies limitées avec mort subite finale',
      'Mèche de plus en plus rapide au fil des tours',
      'Gestion des lettres bonus pour recharger ses vies',
    ],
    actionLabel: 'Bientôt disponible',
    accentColor: '#ef4444',
  },
  {
    id: 'blindtest',
    title: 'Blindtest Musical',
    slug: 'blindtest',
    icon: '🎵',
    tagline: 'Reconnaissez l\'artiste ou le titre en quelques secondes',
    description:
      'Écoutez un extrait musical synchronisé et soyez le plus rapide à buzzer ou taper le bon titre ou l\'artiste. Des playlists variées pour tous les goûts musicaux.',
    status: 'coming_soon',
    playersRange: '2 - 20 joueurs',
    roundDuration: '15s d\'écoute par titre',
    difficulty: 'Tous niveaux',
    category: 'Musique & Audio',
    tags: ['Blindtest', 'Musique', 'Buzzer', 'Culture Pop'],
    highlights: [
      'Playlists : Pop, Rock, Rap, Années 80/90/2000, Anime, Jeux Vidéo',
      'Points proportionnels à la rapidité de détection',
      'Indices progressifs (année de sortie, première lettre)',
      'Intégration audio temps réel à faible latence',
    ],
    actionLabel: 'Bientôt disponible',
    accentColor: '#ec4899',
  },
  {
    id: 'quizroyale',
    title: 'Quiz Royale',
    slug: 'quizroyale',
    icon: '👑',
    tagline: 'Battle Royale de questions à élimination directe',
    description:
      'Tous les joueurs répondent en même temps à une succession de questions pièges. Chaque mauvaise réponse vous fait perdre un bouclier. Qui sera le dernier survivant dans l\'arène ?',
    status: 'in_development',
    playersRange: '4 - 50 joueurs',
    roundDuration: 'Survie continue',
    difficulty: 'Difficile',
    category: 'Survie & Battle Royale',
    tags: ['Battle Royale', 'Élimination', 'Compétition', 'Tension'],
    highlights: [
      'Jusqu\'à 50 joueurs simultanés dans une même partie',
      'Questions piégées à choix multiples et saisie libre',
      'Système de zone rétrécie et bonus de survie',
      'Podium et classement de fin de saison',
    ],
    actionLabel: 'En développement',
    accentColor: '#f59e0b',
  },
  {
    id: 'duocoop',
    title: 'Duo Enigmes Co-op',
    slug: 'duocoop',
    icon: '🤝',
    tagline: 'Coopérez à deux pour déchiffrer les indices croisés',
    description:
      'Formez des équipes de deux. Chaque coéquipier reçoit des indices complémentaires et uniques. Vous devez échanger et déduire la réponse secrète sans laisser vos adversaires intercepter la solution.',
    status: 'in_development',
    playersRange: '4 à 12 joueurs (équipes de 2)',
    roundDuration: '30s par énigme',
    difficulty: 'Moyen / Stratégique',
    category: 'Coopération & Équipe',
    tags: ['Coopération', 'Énigmes', 'Équipes', 'Communication'],
    highlights: [
      'Indices croisés asymétriques pour chaque joueur',
      'Canal vocal et texte privé pour chaque duo',
      'Mécanique de bluff pour tromper les équipes rivales',
    ],
    actionLabel: 'En développement',
    accentColor: '#10b981',
  },
]
