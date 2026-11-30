# ⚡ SpeedSmik (FlashGuess) — Game Documentation

## Overview
**SpeedSmik** is a real-time multiplayer speed-quiz game inspired by JKLM: each round reveals a question (text and/or image) from configurable categories. Players race to submit the right answer first to earn maximum points and build streaks.

---

## Isolated Architecture

### Frontend (`apps/web/src/games/speedsmik/`)
- [`index.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/index.ts): module entry point (`Lobby`, `Arena`, `FlashGuess`, `useArenaSocket`, `getLocalPlayer`).
- [`pages/Lobby/`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/pages/Lobby/index.tsx): SpeedSmik arena browser and creation hub (`/speedsmik`, `/speed-smik`).
- [`pages/Arena/`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/pages/Arena/index.tsx): pre-game waiting room and settings (`/arena/:arenaId`).
- [`pages/FlashGuess/`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/pages/FlashGuess/index.tsx): real-time gameplay screen, live leaderboard, streaks, and end-game summary (`/play/:arenaId`).
- [`hooks/useArenaSocket.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/web/src/games/speedsmik/hooks/useArenaSocket.ts): WebSocket client (`/ws/arena/:arenaId`) and game state synchronization.

### Backend (`apps/api/games/speedsmik/`)
- [`index.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/index.ts): Elysia `speedsmikRoutes` plugin bundling all HTTP/WS routes for the game (including `/rooms` and `/rooms/:id` aliases).
- [`routes/arenas.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/arenas.ts): arena listing and state (`/arenas`).
- [`routes/arenaWs.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/arenaWs.ts): gameplay WebSocket endpoint (`/ws/arena/:arenaId`).
- [`routes/questions.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/questions.ts): question query, filtering, and management (`/questions`).
- [`routes/import.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/import.ts): Excel/CSV/Markdown import/export and admin moderation (`/admin/import`, `/admin/stats`, etc.).
- [`routes/templates.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/routes/templates.ts): shareable game configuration templates (`/templates`).
- [`ws/roomManager.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/ws/roomManager.ts): real-time room engine (`Room`, `RoomManager`, timer, scoring, streaks).
- [`lib/initialQuestions.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/lib/initialQuestions.ts), [`lib/mutedQuestions.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/lib/mutedQuestions.ts), [`lib/verifiedQuestions.ts`](file:///c:/Users/bapti/Desktop/Moi/Projet-Perso/Personnal-website-project/apps/api/games/speedsmik/lib/verifiedQuestions.ts): initial question seed and moderation stores.

---

## Shared Platform Dependencies
- **Auth & Users**: `apps/api/routes/auth.ts`, `apps/api/routes/adminUsers.ts`, `apps/web/src/pages/Login`, `apps/web/src/pages/Profile`.
- **Database**: `packages/database` (Prisma).
- **Shared UI & Utilities**: `apps/web/src/components/` (`AppSidebar`, `ArenaChat`, `ArcadeBackground`, `Slider`, `TemplateModal`), `apps/web/src/utils/`, `apps/web/src/types/`.
