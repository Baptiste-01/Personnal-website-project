# 📚 Documentation du Projet

## 🌟 Présentation Générale
Ce projet est un jeu multijoueur en ligne en temps réel inspiré de la plateforme JKLM, centré sur la rapidité d'esprit, la culture générale et le vocabulaire (notamment le mode **FlashGuess**).

### 🛠 Stack Technologique
- **Runtime & Gestionnaire de paquets :** Bun
- **Frontend :** React 18, Vite, TailwindCSS
- **Backend / API :** Serveur HTTP Bun modulaire, Prisma ORM
- **Base de données :** PostgreSQL conteneurisée via Docker Compose
- **Architecture :** Monorepo scindé en `apps/` (`web`, `api`) et `packages/` (`database`, `shared`)

---

## 📑 Index de Documentation des Tâches / Commits

Chaque commit/étape de développement fait l'objet d'une fiche normalisée (`Objectif`, `Plan d'action`, `Réalisation`, `Fichiers modifiés`, `Conclusion`) :

| N° | Date | Commit | Fiche de Documentation | Description |
|:---|:---:|:---:|:---|:---|
| **01** | 2026-04-22 | `5cf062a` | [Tache_01_2026-04-22.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_01_2026-04-22.md) | Initial commit |
| **02** | 2026-04-24 | `45224b4` | [Tache_02_2026-04-24.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_02_2026-04-24.md) | Read me & charte technique |
| **03** | 2026-04-24 | `a6b9070` | [Tache_03_2026-04-24.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_03_2026-04-24.md) | Prototype & socle monorepo Bun |
| **04** | 2026-04-28 | `d438716` | [Tache_04_2026-04-28.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_04_2026-04-28.md) | Issue template GitHub |
| **05** | 2026-04-28 | `e8f2be5` | [Tache_05_2026-04-28.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_05_2026-04-28.md) | Optimisations responsive design |
| **06** | 2026-05-12 | `ea557b0` | [Tache_06_2026-05-12.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_06_2026-05-12.md) | Guide de démarrage STARTUP.md |
| **07** | 2026-05-12 | `a5a9d45` | [Tache_07_2026-05-12.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_07_2026-05-12.md) | Mode FlashGuess v1 |
| **08** | 2026-05-14 | `802c201` | [Tache_08_2026-05-14.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_08_2026-05-14.md) | Importation Excel & routes API modulaires |
| **09** | 2026-05-15 | `a56b759` | [Tache_09_2026-05-15.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_09_2026-05-15.md) | Documentation bilingue & scripts Bun |
| **10** | 2026-06-06 | `a7b6f24` | [Tache_10_2026-06-06.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_10_2026-06-06.md) | Page de connexion & composant Slider |
| **11** | 2026-06-07 | `f7733c4` | [Tache_11_2026-06-07.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_11_2026-06-07.md) | Nettoyage Prisma & variables d'environnement |
| **12** | 2026-06-07 | `12f4cce` | [Tache_12_2026-06-07.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_12_2026-06-07.md) | Système d'authentification complet |
| **13** | 2026-06-30 | `485347e` | [Tache_13_2026-06-30.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_13_2026-06-30.md) | Page Profil & refonte Arène de jeu |
| **14** | 2026-08-31 | `2333e51` | [Tache_14_2026-08-31.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_14_2026-08-31.md) | Création et configuration d'arènes/lobbies |
| **15** | 2026-09-01 | `d5318dc` | [Tache_15_2026-09-01.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_15_2026-09-01.md) | Système de niveaux de difficulté par catégorie |
| **16** | 2026-09-01 | `9878d54` | [Tache_16_2026-09-01.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/Tache_16_2026-09-01.md) | Support des images et illustrations dans les questions |

| **17** | 2026-10-29 | `Workspace` | [Tache_17_2026-10-29.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_17_2026-10-29.md) | Expérience Utilisateur & Design Sonore (Web Audio, Confetti, Thèmes, Podium) |
| **18** | 2026-11-02 | `Workspace` | [Tache_18_2026-11-02.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_18_2026-11-02.md) | Sous-catégories par tags Excel & Responsivité mobile de l'Arène |
| **19** | 2026-11-02 | `Workspace` | [Tache_19_2026-11-02.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_19_2026-11-02.md) | Suppression des faux comptes & Gestion dynamique de la limite de joueurs |
| **20** | 2026-11-02 | `Workspace` | [Tache_20_2026-11-02.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_20_2026-11-02.md) | Correction import Excel questions visuelles multiples & Règles AGENTS.md |
| **21** | 2026-11-02 | `Workspace` | [Tache_21_2026-11-02.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_21_2026-11-02.md) | Multijoueur WebSocket Temps Réel & Partage en Ligne Gratuit (Cloudflare Tunnel) |
| **22** | 2026-11-03 | `Workspace` | [Tache_22_2026-11-03.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_22_2026-11-03.md) | Suppression des indices et des tags dans l'affichage des questions en jeu |
| **23** | 2026-11-03 | `Workspace` | [Tache_23_2026-11-03.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_23_2026-11-03.md) | Harmonisation du template Excel (colonne 'tag' optionnelle) & Importation flexible |
| **24** | 2026-11-04 | `Workspace` | [Tache_24_2026-11-04.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_24_2026-11-04.md) | Export complet des questions, Importation Markdown (.md), Aperçu visuel et Retrait définitif de la colonne Indice |
| **25** | 2026-11-05 | `Workspace` | [Tache_25_2026-11-05.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_25_2026-11-05.md) | Import/Export CSV, Suppression de questions/catégories & Ordre strict des difficultés (Easy, Normal, Hard) |
| **26** | 2026-11-05 | `Workspace` | [Tache_26_2026-11-05.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_26_2026-11-05.md) | Correction des doublons d'aperçu, fiabilisation des filtres et détection des questions inchangées lors de l'import |
| **27** | 2026-11-05 | `Workspace` | [Tache_27_2026-11-05.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_27_2026-11-05.md) | Correction scripts Windows (AppLocker), gestion des privilèges administrateur (isAdmin) et suppression d'arènes |
| **28** | 2026-11-06 | `Workspace` | [Tache_28_2026-11-06.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_28_2026-11-06.md) | Synchronisation en temps réel du compteur de joueurs et gestion du départ d'une arène |
| **29** | 2026-11-09 | `Workspace` | [Tache_29_2026-11-09.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_29_2026-11-09.md) | Système de modèles de partie (Templates) et partage multijoueur |
| **30** | 2026-11-10 | `Workspace` | [Tache_30_2026-11-10.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_30_2026-11-10.md) | Ban de tags, menus déroulants (>10 tags, `#Personnage`, Admin) & difficulté en arène |
| **31** | 2026-11-13 | `Workspace` | [Tache_31_2026-11-13.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_31_2026-11-13.md) | Mode Speedrun paramétrable par difficulté & Chat multijoueur en temps réel (Salon et FlashGuess) |
| **32** | 2026-11-17 | `Workspace` | [Tache_32_2026-11-17.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_32_2026-11-17.md) | Sourdine admin des questions erronées, indicateurs de séries, compteur 1er à répondre & statistiques de fin |
| **33** | 2026-11-18 | `Workspace` | [Tache_33_2026-11-18.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_33_2026-11-18.md) | Barre latérale (AppSidebar), hub multi-jeux, modération questions suspendues & gestion utilisateurs admin |
| **38** | 2026-11-20 | `Workspace` | [Tache_38_2026-11-20.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_38_2026-11-20.md) | Refonte layout global, sidebar pleine hauteur 100vh, réduction ergonomique et suppression doublons |
| **39** | 2026-11-24 | `Workspace` | [Tache_39_2026-11-24.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_39_2026-11-24.md) | Sélection et fiabilisation des catégories d'arène, déduplication Neon et résolution du minuteur multijoueur |
| **40** | 2026-11-25 | `Workspace` | [Tache_40_2026-11-25.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_40_2026-11-25.md) | Refonte UI FlashGuess, persistance des paramètres d'arène, barème dégressif et filtrage strict des difficultés par catégorie |
| **41** | 2026-11-27 | `Workspace` | [Tache_41_2026-11-27.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_41_2026-11-27.md) | Branche `feat/ui-improvements`, typographie hybride (`Pixelify Sans` / `Inter` / `Outfit`) & refonte classement SpeedSmik |
| **42** | 2026-11-27 | `Workspace` | [Tache_42_2026-11-27.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_42_2026-11-27.md) | Correction de la catégorie Mythologie & Légendes active par défaut malgré la désélection |
| **43** | 2026-11-27 | `Workspace` | [Tache_43_2026-11-27.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_43_2026-11-27.md) | Revue des questions posées en fin de partie (Vérifier / Suspect) & retrait du bouton suspect en jeu |
| **44** | 2026-11-27 | `Workspace` | [Tache_44_2026-11-27.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_44_2026-11-27.md) | Photo de profil et réinitialisation du mot de passe sur la page Profil |
| **45** | 2026-11-30 | `Workspace` | [Tache_45_2026-11-30.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_45_2026-11-30.md) | Correction de l'affichage des images sur Safari et des avatars joueurs dans SpeedSmik |
| **46** | 2026-11-30 | `Workspace` | [Tache_46_2026-11-30.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_46_2026-11-30.md) | Isolation modulaire de SpeedSmik (Frontend, Backend et documentation dédiée `games/speedsmik.md`) |
| **47** | 2026-11-30 | `Workspace` | [Tache_47_2026-11-30.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_47_2026-11-30.md) | Branche `feat/codenames-game` & implémentation complète du jeu multijoueur Codenames |
| **48** | 2026-11-30 | `Workspace` | [Tache_48_2026-11-30.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_48_2026-11-30.md) | Mode 2 joueurs (Duo) et Démonstration Admin avec bots pour Codenames |
| **49** | 2026-11-30 | `Workspace` | [Tache_49_2026-11-30.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_49_2026-11-30.md) | DA Neo-Arcade Smik Party, refonte des cartes, épuration UX et essais alignés sur l'indice (Codenames) |
| **50** | 2026-11-30 | `Workspace` | [Tache_50_2026-11-30.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_50_2026-11-30.md) | Lisibilité des chiffres Codenames, suppression manuelle & auto-suppression des parties vides (Codenames & SpeedSmik) |
| **51** | 2026-12-02 | `Workspace` | [Tache_51_2026-12-02.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_51_2026-12-02.md) | Égalité des cartes par équipe, paramètres de salon (rôles, taille de grille) & Mode Enfer (Codenames) |
| **52** | 2026-12-02 | `Workspace` | [Tache_52_2026-12-02.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_52_2026-12-02.md) | Refonte Neo-Arcade Codenames, thèmes personnalisables, tags des questions suspectes & anti-doublon en partie |
| **53** | 2026-12-07 | `Workspace` | [Tache_53_2026-12-07.md](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/documentation/fr/Tache_53_2026-12-07.md) | Édition des tags lors de la correction des questions suspectes & vérification depuis le gestionnaire Admin |
