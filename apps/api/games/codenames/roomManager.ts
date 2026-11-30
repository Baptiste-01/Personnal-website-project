import { CODENAMES_WORDS } from './words'

export type Team = 'red' | 'blue'
export type Role = 'spymaster' | 'operative'
export type CardColor = 'red' | 'blue' | 'neutral' | 'assassin'
export type VisibleCardColor = CardColor | 'hidden'
export type RoomStatus = 'lobby' | 'playing' | 'finished'
export type TurnPhase = 'clue' | 'guess'

export interface CodenamesCard {
  index: number
  word: string
  color: CardColor
  revealed: boolean
  revealedBy?: string
}

export interface CodenamesPlayer {
  id: string
  name: string
  avatar?: string | null
  team: Team | null
  role: Role | null
  isHost: boolean
  isConnected: boolean
  ws?: any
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

export interface PublicRoomSummary {
  id: string
  name: string
  status: RoomStatus
  playerCount: number
  maxPlayers: number
  redRemaining: number
  blueRemaining: number
  createdAt: number
}

function normalizeWord(w: string): string {
  return w
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = copy[i]!
    copy[i] = copy[j]!
    copy[j] = tmp
  }
  return copy
}

export class CodenamesRoom {
  id: string
  name: string
  status: RoomStatus = 'lobby'
  players: Map<string, CodenamesPlayer> = new Map()
  cards: CodenamesCard[] = []
  startingTeam: Team = 'red'
  currentTurn: Team = 'red'
  phase: TurnPhase = 'clue'
  currentClue: Clue | null = null
  guessesRemaining = 0
  winner: Team | null = null
  winReason: 'cards' | 'assassin' | null = null
  logs: GameLogEntry[] = []
  clueHistory: Clue[] = []
  maxPlayers = 16
  createdAt = Date.now()
  lastActivityAt = Date.now()

  constructor(id: string, name: string) {
    this.id = id
    this.name = name
  }

  private touch() {
    this.lastActivityAt = Date.now()
  }

  private addLog(
    type: GameLogEntry['type'],
    text: string,
    team?: Team
  ) {
    const entry: GameLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      team,
      text,
      timestamp: Date.now(),
    }
    this.logs.push(entry)
    if (this.logs.length > 80) {
      this.logs = this.logs.slice(-80)
    }
  }

  getActivePlayerCount(): number {
    let count = 0
    for (const p of this.players.values()) {
      if (p.isConnected) count++
    }
    return count
  }

  getRemainingCounts(): { red: number; blue: number } {
    let red = 0
    let blue = 0
    for (const c of this.cards) {
      if (!c.revealed) {
        if (c.color === 'red') red++
        else if (c.color === 'blue') blue++
      }
    }
    return { red, blue }
  }

  getSummary(): PublicRoomSummary {
    const remaining = this.getRemainingCounts()
    return {
      id: this.id,
      name: this.name,
      status: this.status,
      playerCount: this.getActivePlayerCount(),
      maxPlayers: this.maxPlayers,
      redRemaining: remaining.red,
      blueRemaining: remaining.blue,
      createdAt: this.createdAt,
    }
  }

  joinPlayer(
    playerId: string,
    name: string,
    ws: any,
    avatar?: string | null
  ): CodenamesPlayer {
    this.touch()
    const existing = this.players.get(playerId)
    if (existing) {
      existing.name = name || existing.name
      if (avatar !== undefined) existing.avatar = avatar
      existing.ws = ws
      existing.isConnected = true
      this.ensureHost()
      this.broadcastState()
      return existing
    }

    const isFirst = this.players.size === 0
    const player: CodenamesPlayer = {
      id: playerId,
      name: name || 'Agent',
      avatar: avatar ?? null,
      team: null,
      role: null,
      isHost: isFirst,
      isConnected: true,
      ws,
    }
    this.players.set(playerId, player)
    this.addLog('system', `${player.name} a rejoint le salon.`)
    this.ensureHost()
    this.broadcastState()
    return player
  }

  disconnectPlayer(playerId: string) {
    this.touch()
    const player = this.players.get(playerId)
    if (!player) return
    player.isConnected = false
    player.ws = undefined
    if (player.isHost) {
      player.isHost = false
      this.ensureHost()
    }
    this.broadcastState()
  }

  private ensureHost() {
    const connected = Array.from(this.players.values()).filter(p => p.isConnected)
    if (connected.length === 0) return
    if (!connected.some(p => p.isHost)) {
      const first = connected[0]
      if (first) first.isHost = true
    }
  }

  setTeamRole(
    playerId: string,
    team: Team | null,
    role: Role | null
  ): { ok: boolean; error?: string } {
    this.touch()
    const player = this.players.get(playerId)
    if (!player) return { ok: false, error: 'Joueur introuvable.' }

    if (team && role === 'spymaster') {
      const taken = Array.from(this.players.values()).find(
        p => p.id !== playerId && p.isConnected && p.team === team && p.role === 'spymaster'
      )
      if (taken) {
        return {
          ok: false,
          error: `${taken.name} est déjà Maître-espion de l'équipe ${team === 'red' ? 'Rouge' : 'Bleue'}.`,
        }
      }
    }

    player.team = team
    player.role = team ? (role ?? 'operative') : null
    this.broadcastState()
    return { ok: true }
  }

  randomizeTeams(requesterId: string): { ok: boolean; error?: string } {
    this.touch()
    const requester = this.players.get(requesterId)
    if (!requester?.isHost) {
      return { ok: false, error: 'Seul l’hôte peut répartir les équipes.' }
    }
    const active = shuffle(Array.from(this.players.values()).filter(p => p.isConnected))
    if (active.length < 2) {
      return { ok: false, error: 'Il faut au moins 2 joueurs connectés.' }
    }

    active.forEach((p, idx) => {
      const team: Team = idx % 2 === 0 ? 'red' : 'blue'
      p.team = team
      // First player assigned to each team becomes Spymaster
      p.role = idx < 2 ? 'spymaster' : 'operative'
    })

    this.addLog('system', 'Les équipes et rôles ont été répartis aléatoirement.')
    this.broadcastState()
    return { ok: true }
  }

  startGame(requesterId: string): { ok: boolean; error?: string } {
    this.touch()
    const requester = this.players.get(requesterId)
    if (!requester?.isHost) {
      return { ok: false, error: 'Seul l’hôte peut lancer la partie.' }
    }

    const connected = Array.from(this.players.values()).filter(p => p.isConnected)
    const redSpy = connected.find(p => p.team === 'red' && p.role === 'spymaster')
    const blueSpy = connected.find(p => p.team === 'blue' && p.role === 'spymaster')
    const redOp = connected.find(p => p.team === 'red' && p.role === 'operative')
    const blueOp = connected.find(p => p.team === 'blue' && p.role === 'operative')

    if (!redSpy || !blueSpy || !redOp || !blueOp) {
      return {
        ok: false,
        error:
          'Chaque équipe (Rouge & Bleue) doit avoir 1 Maître-espion et au moins 1 Agent.',
      }
    }

    const startingTeam: Team = Math.random() < 0.5 ? 'red' : 'blue'
    const otherTeam: Team = startingTeam === 'red' ? 'blue' : 'red'

    const selectedWords = shuffle(CODENAMES_WORDS).slice(0, 25)
    const colors: CardColor[] = shuffle([
      ...Array<CardColor>(9).fill(startingTeam),
      ...Array<CardColor>(8).fill(otherTeam),
      ...Array<CardColor>(7).fill('neutral'),
      'assassin',
    ])

    this.cards = selectedWords.map((word, index) => ({
      index,
      word,
      color: colors[index]!,
      revealed: false,
    }))

    this.status = 'playing'
    this.startingTeam = startingTeam
    this.currentTurn = startingTeam
    this.phase = 'clue'
    this.currentClue = null
    this.guessesRemaining = 0
    this.winner = null
    this.winReason = null
    this.clueHistory = []
    this.addLog(
      'system',
      `Nouvelle partie ! L'équipe ${startingTeam === 'red' ? 'Rouge' : 'Bleue'} commence (9 mots).`,
      startingTeam
    )
    this.broadcastState()
    return { ok: true }
  }

  submitClue(
    playerId: string,
    rawWord: string,
    count: number
  ): { ok: boolean; error?: string } {
    this.touch()
    if (this.status !== 'playing' || this.phase !== 'clue') {
      return { ok: false, error: 'Ce n’est pas le moment de donner un indice.' }
    }

    const player = this.players.get(playerId)
    if (!player || player.team !== this.currentTurn || player.role !== 'spymaster') {
      return {
        ok: false,
        error: 'Seul le Maître-espion de l’équipe active peut donner un indice.',
      }
    }

    const trimmed = rawWord.trim()
    if (!trimmed || /\s/.test(trimmed)) {
      return { ok: false, error: 'L’indice doit être composé d’un seul mot (sans espace).' }
    }
    if (trimmed.length > 30) {
      return { ok: false, error: 'L’indice est trop long (30 caractères max).' }
    }

    const normClue = normalizeWord(trimmed)
    if (!normClue) {
      return { ok: false, error: 'Indice invalide.' }
    }

    for (const card of this.cards) {
      if (!card.revealed) {
        const normCard = normalizeWord(card.word)
        if (normCard === normClue || normCard.includes(normClue) || normClue.includes(normCard)) {
          if (normClue.length >= 3 || normClue === normCard) {
            return {
              ok: false,
              error: `Indice interdit : trop proche du mot "${card.word}" présent sur la grille.`,
            }
          }
        }
      }
    }

    if (!Number.isInteger(count) || count < -1 || count > 9) {
      return { ok: false, error: 'Le nombre de cartes liées doit être entre 0 et 9 (ou ∞).' }
    }

    const clue: Clue = {
      word: trimmed.toUpperCase(),
      count,
      team: this.currentTurn,
      by: player.name,
      timestamp: Date.now(),
    }

    this.currentClue = clue
    this.clueHistory.push(clue)
    this.phase = 'guess'
    this.guessesRemaining = count <= 0 ? 99 : count + 1

    const countLabel = count === -1 ? '∞' : String(count)
    this.addLog(
      'clue',
      `${player.name} donne l’indice : ${clue.word} (${countLabel})`,
      this.currentTurn
    )
    this.broadcastState()
    return { ok: true }
  }

  guessCard(playerId: string, cardIndex: number): { ok: boolean; error?: string } {
    this.touch()
    if (this.status !== 'playing' || this.phase !== 'guess') {
      return { ok: false, error: 'En attente d’un indice du Maître-espion.' }
    }

    const player = this.players.get(playerId)
    if (!player || player.team !== this.currentTurn || player.role !== 'operative') {
      return {
        ok: false,
        error: 'Seuls les Agents de l’équipe active peuvent désigner une carte.',
      }
    }

    const card = this.cards[cardIndex]
    if (!card || card.revealed) {
      return { ok: false, error: 'Carte invalide ou déjà révélée.' }
    }

    card.revealed = true
    card.revealedBy = player.name

    const colorLabel =
      card.color === 'red'
        ? 'Rouge'
        : card.color === 'blue'
          ? 'Bleue'
          : card.color === 'assassin'
            ? 'ASSASSIN'
            : 'Neutre'

    this.addLog(
      'guess',
      `${player.name} révèle "${card.word}" → ${colorLabel}`,
      this.currentTurn
    )

    // 1. Assassin check
    if (card.color === 'assassin') {
      const winner: Team = this.currentTurn === 'red' ? 'blue' : 'red'
      this.status = 'finished'
      this.winner = winner
      this.winReason = 'assassin'
      this.addLog(
        'win',
        `💀 L’Assassin a été révélé ! Victoire immédiate de l’équipe ${winner === 'red' ? 'Rouge' : 'Bleue'} !`,
        winner
      )
      this.broadcastState()
      return { ok: true }
    }

    // 2. All cards of a team revealed check
    const remaining = this.getRemainingCounts()
    if (remaining.red === 0) {
      this.status = 'finished'
      this.winner = 'red'
      this.winReason = 'cards'
      this.addLog('win', '🏆 L’équipe Rouge a trouvé tous ses mots !', 'red')
      this.broadcastState()
      return { ok: true }
    }
    if (remaining.blue === 0) {
      this.status = 'finished'
      this.winner = 'blue'
      this.winReason = 'cards'
      this.addLog('win', '🏆 L’équipe Bleue a trouvé tous ses mots !', 'blue')
      this.broadcastState()
      return { ok: true }
    }

    // 3. Correct guess vs wrong guess
    if (card.color === this.currentTurn) {
      this.guessesRemaining -= 1
      if (this.guessesRemaining <= 0) {
        this.switchTurn('Limite d’essais atteinte.')
      }
    } else {
      this.switchTurn(
        card.color === 'neutral'
          ? 'Carte neutre révélée.'
          : 'Carte adverse révélée !'
      )
    }

    this.broadcastState()
    return { ok: true }
  }

  endTurn(playerId: string): { ok: boolean; error?: string } {
    this.touch()
    if (this.status !== 'playing' || this.phase !== 'guess') {
      return { ok: false, error: 'Impossible de passer le tour maintenant.' }
    }
    const player = this.players.get(playerId)
    if (!player || player.team !== this.currentTurn || player.role !== 'operative') {
      return {
        ok: false,
        error: 'Seuls les Agents de l’équipe active peuvent terminer le tour.',
      }
    }

    this.switchTurn(`${player.name} termine le tour.`)
    this.broadcastState()
    return { ok: true }
  }

  private switchTurn(reason: string) {
    this.currentTurn = this.currentTurn === 'red' ? 'blue' : 'red'
    this.phase = 'clue'
    this.currentClue = null
    this.guessesRemaining = 0
    this.addLog(
      'turn',
      `${reason} Au tour de l’équipe ${this.currentTurn === 'red' ? 'Rouge' : 'Bleue'}.`,
      this.currentTurn
    )
  }

  resetToLobby(requesterId: string): { ok: boolean; error?: string } {
    this.touch()
    const requester = this.players.get(requesterId)
    if (!requester?.isHost) {
      return { ok: false, error: 'Seul l’hôte peut réinitialiser le salon.' }
    }
    this.status = 'lobby'
    this.cards = []
    this.currentClue = null
    this.guessesRemaining = 0
    this.winner = null
    this.winReason = null
    this.clueHistory = []
    this.addLog('system', 'Retour au salon pour configurer la prochaine manche.')
    this.broadcastState()
    return { ok: true }
  }

  sendChat(playerId: string, message: string) {
    this.touch()
    const player = this.players.get(playerId)
    const text = message.trim().slice(0, 200)
    if (!player || !text) return
    this.broadcast({
      type: 'chat',
      playerId: player.id,
      playerName: player.name,
      team: player.team,
      role: player.role,
      text,
      timestamp: Date.now(),
    })
  }

  getStateForPlayer(playerId: string) {
    const viewer = this.players.get(playerId)
    const canSeeKeycard =
      this.status === 'finished' || viewer?.role === 'spymaster'

    const remaining = this.getRemainingCounts()

    return {
      type: 'state',
      room: {
        id: this.id,
        name: this.name,
        status: this.status,
        startingTeam: this.startingTeam,
        currentTurn: this.currentTurn,
        phase: this.phase,
        currentClue: this.currentClue,
        guessesRemaining: this.guessesRemaining,
        winner: this.winner,
        winReason: this.winReason,
        redRemaining: remaining.red,
        blueRemaining: remaining.blue,
        clueHistory: this.clueHistory,
        logs: this.logs,
        players: Array.from(this.players.values())
          .filter(p => p.isConnected)
          .map(p => ({
            id: p.id,
            name: p.name,
            avatar: p.avatar ?? null,
            team: p.team,
            role: p.role,
            isHost: p.isHost,
          })),
        cards: this.cards.map(c => ({
          index: c.index,
          word: c.word,
          revealed: c.revealed,
          revealedBy: c.revealedBy,
          color: (c.revealed || canSeeKeycard ? c.color : 'hidden') as VisibleCardColor,
        })),
      },
    }
  }

  broadcastState() {
    for (const player of this.players.values()) {
      if (player.isConnected && player.ws) {
        try {
          player.ws.send(JSON.stringify(this.getStateForPlayer(player.id)))
        } catch {
          // Ignore broken socket
        }
      }
    }
  }

  broadcast(payload: unknown) {
    const serialized = JSON.stringify(payload)
    for (const player of this.players.values()) {
      if (player.isConnected && player.ws) {
        try {
          player.ws.send(serialized)
        } catch {
          // Ignore broken socket
        }
      }
    }
  }
}

class CodenamesRoomManager {
  private rooms: Map<string, CodenamesRoom> = new Map()

  constructor() {
    // Cleanup inactive empty rooms every 10 minutes
    setInterval(() => {
      const now = Date.now()
      for (const [id, room] of this.rooms.entries()) {
        if (room.getActivePlayerCount() === 0 && now - room.lastActivityAt > 30 * 60 * 1000) {
          this.rooms.delete(id)
        }
      }
    }, 10 * 60 * 1000)
  }

  createRoom(name?: string): CodenamesRoom {
    const id = `cn-${Math.random().toString(36).slice(2, 8)}`
    const cleanName = (name || '').trim() || `Table ${this.rooms.size + 1}`
    const room = new CodenamesRoom(id, cleanName)
    this.rooms.set(id, room)
    return room
  }

  get(id: string): CodenamesRoom | undefined {
    return this.rooms.get(id)
  }

  getOrCreate(id: string, name?: string): CodenamesRoom {
    const existing = this.rooms.get(id)
    if (existing) return existing
    const room = new CodenamesRoom(id, name || `Table ${id}`)
    this.rooms.set(id, room)
    return room
  }

  listSummaries(): PublicRoomSummary[] {
    return Array.from(this.rooms.values())
      .map(r => r.getSummary())
      .sort((a, b) => b.createdAt - a.createdAt)
  }
}

export const codenamesRoomManager = new CodenamesRoomManager()
