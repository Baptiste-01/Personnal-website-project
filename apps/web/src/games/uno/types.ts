export type UnoColor = 'red' | 'blue' | 'green' | 'yellow'
export type UnoCardColor = UnoColor | 'wild'

export type UnoCardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4'

export interface UnoCard {
  id: string
  color: UnoCardColor
  value: UnoCardValue
}

export interface UnoRules {
  stackDraw2OnDraw2: boolean
  stackDraw2OnDraw4: boolean
  stackDraw4OnDraw4: boolean
  stackDraw4OnDraw2: boolean
  jumpIn: boolean
  playDuplicates: boolean
  drawUntilPlayable: boolean
  sevenZeroSwap: boolean
  allowUnoCounter: boolean
  initialCards: number
}

export type UnoPhase = 'lobby' | 'playing' | 'ended'

export interface UnoPublicPlayer {
  id: string
  name: string
  avatar: string | null
  isHost: boolean
  isBot: boolean
  connected: boolean
  cardCount: number
  calledUno: boolean
  unoVulnerable: boolean
}

export interface UnoLogEntry {
  id: string
  message: string
  timestamp: string
}

export interface UnoChatMessage {
  id: string
  playerId: string
  playerName: string
  text: string
  timestamp: string
}

export interface UnoRoomSummary {
  id: string
  name: string
  phase: UnoPhase
  playerCount: number
  maxPlayers: number
  rules: UnoRules
  createdAt: string
}

export interface UnoRoomState {
  id: string
  name: string
  phase: UnoPhase
  hostId: string | null
  players: UnoPublicPlayer[]
  myHand: UnoCard[]
  topCard: UnoCard | null
  recentDiscard: UnoCard[]
  activeColor: UnoColor
  direction: 1 | -1
  currentTurnPlayerId: string | null
  pendingDrawCount: number
  deckCount: number
  discardCount: number
  rules: UnoRules
  winnerId: string | null
  winnerName: string | null
  logs: UnoLogEntry[]
}
