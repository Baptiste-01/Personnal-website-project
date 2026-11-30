# 🕵️ Codenames — Documentation du Jeu

## Vue d'ensemble
**Codenames** est un jeu de déduction multijoueur en équipe sur une grille de **25 mots (5×5)**, isolé dans ses propres modules :
- **Frontend** : `apps/web/src/games/codenames/`
- **Backend** : `apps/api/games/codenames/`

---

## Règles implémentées
1. **Équipes & Rôles** :
   - Deux équipes (**Rouge** et **Bleue**).
   - **Mode Classique (4+ joueurs)** : chaque équipe comporte **1 Maître-espion** (`spymaster`) et au moins **1 Agent** (`operative`).
   - **Mode Duo (2 joueurs, sans bot)** : 1 Maître-espion et 1 Agent dans la même équipe ; 10 à 11 mots à découvrir et 3 cases mortelles (Assassins) à éviter.
   - **Mode Démonstration Admin** : les comptes `isAdmin` peuvent lancer une démonstration solo avec des bots (`setup_admin_demo`) et basculer de rôle en direct (`admin_switch_role`).
   - Le Maître-espion voit la clé secrète des 25 cartes (9 mots pour l'équipe qui commence, 8 pour l'autre, 7 neutres, 1 Assassin noir).
   - Les Agents ne reçoivent jamais les couleurs des cartes non révélées côté serveur (`hidden`).
2. **Tour de jeu** :
   - **Phase Indice (`clue`)** : le Maître-espion actif saisit **1 seul mot** (validé côté serveur : sans espace, non présent/inclus dans un mot non révélé du plateau) et un **nombre de cartes liées** (`0` à `9` ou `∞`).
   - **Phase Recherche (`guess`)** : les Agents actifs cliquent sur les cartes. Un mot de leur couleur permet de continuer (jusqu'à `nombre + 1` essais, ou illimité si `0`/`∞`). Une carte neutre ou adverse termine le tour.
   - **Fin de partie** : toutes les cartes d'une équipe sont révélées, ou un Agent révèle l'**Assassin (`💀`)**, ce qui donne la victoire immédiate à l'équipe adverse.

---

## Architecture technique

### Backend (`apps/api/games/codenames/`)
- `words.ts` : Banque de plus de 250 mots français variés (`CODENAMES_WORDS`).
- `roomManager.ts` : `CodenamesRoom` et `CodenamesRoomManager` (gestion des tables en mémoire, projection sécurisée `getStateForPlayer`, machine à états et nettoyage des tables inactives).
- `index.ts` : Plugin Elysia `codenamesRoutes` :
  - `GET /api/codenames/rooms`
  - `POST /api/codenames/rooms`
  - `GET /api/codenames/rooms/:id`
  - `WS /ws/codenames/:roomId`

### Frontend (`apps/web/src/games/codenames/`)
- `types.ts` : Types TypeScript partagés.
- `hooks/useCodenamesSocket.ts` : Hook WebSocket avec reconnexion automatique, chat et actions de jeu.
- `pages/Lobby/index.tsx` : Liste des tables, création de table et accès par code (`/codenames`).
- `pages/Room/index.tsx` : Salon d'équipes, plateau 5×5 interactif, saisie/affichage des indices, journal de mission et chat (`/codenames/:roomId`).
- `Codenames.css` : Styles dédiés du plateau et des cartes.
