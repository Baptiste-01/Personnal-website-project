# 🕵️ Codenames — Game Documentation

## Overview
**Codenames** is a multiplayer team word-deduction game played on a **5×5 (25-word) grid**, isolated into dedicated modules:
- **Frontend**: `apps/web/src/games/codenames/`
- **Backend**: `apps/api/games/codenames/`

---

## Implemented Rules
1. **Teams & Roles**:
   - Two teams (**Red** and **Blue**).
   - **Classic Mode (4+ players)**: each team has **1 Spymaster** (`spymaster`) and at least **1 Operative** (`operative`).
   - **Duo Mode (2 players, no bots)**: 1 Spymaster and 1 Operative in the same team; 10–11 words to discover while avoiding 3 lethal Assassin cards.
   - **Admin Demo Mode**: accounts with `isAdmin` can launch a solo demonstration filled with bots (`setup_admin_demo`) and switch roles live (`admin_switch_role`).
   - Spymasters see the secret keycard of all 25 cards (9 for the starting team, 8 for the other team, 7 neutral, 1 black Assassin).
   - Operatives never receive unrevealed card colors from the server (`hidden`).
2. **Turn Flow**:
   - **Clue Phase (`clue`)**: The active Spymaster submits **a single word** (server-validated: no spaces, not matching/overlapping any unrevealed word on the board) and a **count of linked cards** (`0`–`9` or `∞`).
   - **Guess Phase (`guess`)**: Active Operatives click cards. Finding their own team's color lets them keep guessing (up to `count + 1` guesses, or unlimited for `0`/`∞`). Clicking a neutral or opponent card ends the turn.
   - **Game End**: All words of one team are revealed, or an Operative reveals the **Assassin (`💀`)**, granting immediate victory to the opposing team.

---

## Technical Architecture

### Backend (`apps/api/games/codenames/`)
- `words.ts`: Curated French word bank (`CODENAMES_WORDS`, 250+ words).
- `roomManager.ts`: `CodenamesRoom` and `CodenamesRoomManager` (in-memory rooms, per-player state projection `getStateForPlayer`, turn state machine, inactive room cleanup).
- `index.ts`: Elysia plugin `codenamesRoutes`:
  - `GET /api/codenames/rooms`
  - `POST /api/codenames/rooms`
  - `GET /api/codenames/rooms/:id`
  - `WS /ws/codenames/:roomId`

### Frontend (`apps/web/src/games/codenames/`)
- `types.ts`: Shared TypeScript interfaces.
- `hooks/useCodenamesSocket.ts`: WebSocket hook with auto-reconnect, room chat, and game actions.
- `pages/Lobby/index.tsx`: Table browser, room creation, and join-by-code (`/codenames`).
- `pages/Room/index.tsx`: Team & role setup, interactive 5×5 board, clue input/display, mission log, and chat (`/codenames/:roomId`).
- `Codenames.css`: Dedicated board and card styles.
