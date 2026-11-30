# ⚡ SpeedSmik (FlashGuess) — Documentation du Jeu

## Présentation
**SpeedSmik** est un jeu de quiz rapide multijoueur en temps réel inspiré de JKLM : chaque manche dévoile une question (texte et/ou image) issue de catégories configurables. Les joueurs doivent saisir la bonne réponse le plus vite possible pour marquer un maximum de points et enchaîner les séries.

---

## Architecture Isolée

### Frontend (`apps/web/src/games/speedsmik/`)
- [`index.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/index.ts) : point d'entrée du module (`Lobby`, `Arena`, `FlashGuess`, `useArenaSocket`, `getLocalPlayer`).
- [`pages/Lobby/`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/pages/Lobby/index.tsx) : hub de création et de sélection des arènes SpeedSmik (`/speedsmik`, `/speed-smik`).
- [`pages/Arena/`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/pages/Arena/index.tsx) : salle d'attente pré-partie et configuration des paramètres (`/arena/:arenaId`).
- [`pages/FlashGuess/`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/pages/FlashGuess/index.tsx) : écran de jeu temps réel, classement, séries et récapitulatif de fin de partie (`/play/:arenaId`).
- [`hooks/useArenaSocket.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/hooks/useArenaSocket.ts) : gestion de la connexion WebSocket (`/ws/arena/:arenaId`) et synchronisation de l'état de partie.

### Backend (`apps/api/games/speedsmik/`)
- [`index.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/index.ts) : plugin Elysia `speedsmikRoutes` regroupant toutes les routes HTTP/WS du jeu (dont les alias `/rooms` et `/rooms/:id`).
- [`routes/arenas.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/arenas.ts) : CRUD et état des arènes (`/arenas`).
- [`routes/arenaWs.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/arenaWs.ts) : serveur WebSocket de partie (`/ws/arena/:arenaId`).
- [`routes/questions.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/questions.ts) : API de consultation, filtrage et gestion des questions (`/questions`).
- [`routes/import.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/import.ts) : import/export Excel/CSV/Markdown et modération admin (`/admin/import`, `/admin/stats`, etc.).
- [`routes/templates.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/templates.ts) : modèles de configuration partageables (`/templates`).
- [`ws/roomManager.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/ws/roomManager.ts) : moteur temps réel des salles (`Room`, `RoomManager`, chrono, barème, séries).
- [`lib/initialQuestions.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/lib/initialQuestions.ts), [`lib/mutedQuestions.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/lib/mutedQuestions.ts), [`lib/verifiedQuestions.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/lib/verifiedQuestions.ts) : jeu de questions initial et modération (suspect/vérifié).

---

## Dépendances Partagées (Socle Commun)
- **Authentification & Utilisateurs** : `apps/api/routes/auth.ts`, `apps/api/routes/adminUsers.ts`, `apps/web/src/pages/Login`, `apps/web/src/pages/Profile`.
- **Base de données** : `packages/database` (Prisma).
- **UI & Utilitaires transverses** : `apps/web/src/components/` (`AppSidebar`, `ArenaChat`, `ArcadeBackground`, `Slider`, `TemplateModal`), `apps/web/src/utils/`, `apps/web/src/types/`.
