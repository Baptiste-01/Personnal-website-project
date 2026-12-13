export type Team = 'red' | 'blue'
export type Role = 'spymaster' | 'operative'
export type VisibleCardColor = 'red' | 'blue' | 'neutral' | 'assassin' | 'hidden'
export type RoomStatus = 'lobby' | 'playing' | 'finished'
export type TurnPhase = 'clue' | 'guess'

export interface CodenamesCard {
  index: number
  word: string
  revealed: boolean
  revealedBy?: string
  color: VisibleCardColor
}

export interface CodenamesPlayer {
  id: string
  name: string
  avatar?: string | null
  team: Team | null
  role: Role | null
  isHost: boolean
  isAdmin?: boolean
  isBot?: boolean
}

export interface Clue {
  word: string
  count: number // 0..9, or -1 for unlimited (∞)
  team: Team
  by: string
  timestamp: number
}

export interface GameLogEntry {
  id: string
  type: 'system' | 'clue' | 'guess' | 'turn' | 'win'
  team?: Team
  text: string
  timestamp: number
}

export interface CodenamesSettings {
  maxSpymastersPerTeam: number
  maxOperativesPerTeam: number
  cardsPerTeam: number
  hellMode: boolean
  singleTeamMode?: boolean
}

export interface CodenamesRoomState {
  id: string
  name: string
  status: RoomStatus
  mode: 'classic' | 'duo' | 'solo'
  settings: CodenamesSettings
  gridColumns: number
  startingTeam: Team
  currentTurn: Team
  phase: TurnPhase
  currentClue: Clue | null
  guessesRemaining: number
  winner: Team | null
  winReason: 'cards' | 'assassin' | null
  redRemaining: number
  blueRemaining: number
  clueHistory: Clue[]
  logs: GameLogEntry[]
  players: CodenamesPlayer[]
  cards: CodenamesCard[]
}

export interface CodenamesSummary {
  id: string
  name: string
  status: RoomStatus
  playerCount: number
  maxPlayers: number
  redRemaining: number
  blueRemaining: number
  createdAt: number
}

export interface CodenamesChatMessage {
  id: string
  playerId: string
  playerName: string
  team: Team | null
  role: Role | null
  text: string
  timestamp: number
}
