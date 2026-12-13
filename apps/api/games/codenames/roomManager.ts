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
  isAdmin?: boolean
  isBot?: boolean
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

export interface CodenamesSettings {
  maxSpymastersPerTeam: number
  maxOperativesPerTeam: number
  cardsPerTeam: number
  hellMode: boolean
  singleTeamMode?: boolean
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
  mode: 'classic' | 'duo' | 'solo' = 'classic'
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
  maxPlayers = 10
  settings: CodenamesSettings = {
    maxSpymastersPerTeam: 1,
    maxOperativesPerTeam: 4,
    cardsPerTeam: 8,
    hellMode: false,
    singleTeamMode: false,
  }
  gridColumns = 5
  createdAt = Date.now()
  lastActivityAt = Date.now()
  private botTimer: ReturnType<typeof setTimeout> | null = null
  private emptyDeleteTimer: ReturnType<typeof setTimeout> | null = null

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

  getHumanPlayerCount(): number {
    let count = 0
    for (const p of this.players.values()) {
      if (p.isConnected && !p.isBot) count++
    }
    return count
  }

  destroy() {
    this.clearBotTimer()
    if (this.emptyDeleteTimer) {
      clearTimeout(this.emptyDeleteTimer)
      this.emptyDeleteTimer = null
    }
    for (const p of this.players.values()) {
      try {
        p.ws?.close?.()
      } catch {}
    }
    this.players.clear()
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
    avatar?: string | null,
    isAdmin = false
  ): CodenamesPlayer {
    this.touch()
    if (this.emptyDeleteTimer) {
      clearTimeout(this.emptyDeleteTimer)
      this.emptyDeleteTimer = null
    }
    const existing = this.players.get(playerId)
    if (existing) {
      existing.name = name || existing.name
      if (avatar !== undefined) existing.avatar = avatar
      if (isAdmin) existing.isAdmin = true
      existing.ws = ws
      existing.isConnected = true
      this.ensureHost()
      this.broadcastState()
      return existing
    }

    const isFirst = Array.from(this.players.values()).filter(p => !p.isBot).length === 0
    const player: CodenamesPlayer = {
      id: playerId,
      name: name || 'Agent',
      avatar: avatar ?? null,
      team: null,
      role: null,
      isHost: isFirst,
      isAdmin,
      isBot: false,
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

    if (this.getHumanPlayerCount() === 0) {
      if (this.emptyDeleteTimer) clearTimeout(this.emptyDeleteTimer)
      this.emptyDeleteTimer = setTimeout(() => {
        if (this.getHumanPlayerCount() === 0) {
          codenamesRoomManager.deleteRoom(this.id)
        }
      }, 10_000)
    }
  }

  private ensureHost() {
    const connected = Array.from(this.players.values()).filter(
      p => p.isConnected && !p.isBot
    )
    if (connected.length === 0) return
    if (!connected.some(p => p.isHost)) {
      const first = connected[0]
      if (first) first.isHost = true
    }
  }

  private computeGridLayout(mode: 'classic' | 'duo' | 'solo') {
    const teamCards = this.settings.cardsPerTeam
    if (mode === 'solo') {
      const soloPresets = [
        { total: 16, cols: 4 },
        { total: 20, cols: 5 },
        { total: 25, cols: 5 },
        { total: 30, cols: 6 },
        { total: 36, cols: 6 },
        { total: 42, cols: 7 },
        { total: 49, cols: 7 },
        { total: 56, cols: 8 },
        { total: 64, cols: 8 },
      ]
      const minTotal = Math.max(16, teamCards + 1)
      const chosen = soloPresets.find(p => p.total >= minTotal) ?? soloPresets[soloPresets.length - 1]!
      return {
        totalCards: chosen.total,
        columns: chosen.cols,
        teamCards,
        assassins: chosen.total - teamCards,
        neutrals: 0,
      }
    }
    const activeCards = mode === 'duo' ? teamCards : teamCards * 2

    const presets = [
      { total: 25, cols: 5 },
      { total: 30, cols: 6 },
      { total: 36, cols: 6 },
      { total: 42, cols: 7 },
      { total: 49, cols: 7 },
      { total: 56, cols: 8 },
      { total: 64, cols: 8 },
    ]

    if (this.settings.hellMode) {
      const targetNeutrals = Math.max(2, Math.round(teamCards * 0.25))
      const minAssassins = Math.max(targetNeutrals * 3, Math.round(teamCards * 1.1))
      const minTotal = activeCards + minAssassins + targetNeutrals
      const chosen = presets.find(p => p.total >= minTotal) ?? presets[presets.length - 1]!
      const remaining = chosen.total - activeCards
      const neutrals = Math.min(targetNeutrals, Math.max(1, Math.floor(remaining * 0.2)))
      const assassins = remaining - neutrals

      return {
        totalCards: chosen.total,
        columns: chosen.cols,
        teamCards,
        assassins,
        neutrals,
      }
    }

    const assassins = mode === 'duo' ? 3 : 1
    const minNeutrals = Math.max(4, Math.round(teamCards * 0.75))
    const minTotal = activeCards + assassins + minNeutrals
    const chosen = presets.find(p => p.total >= minTotal) ?? presets[presets.length - 1]!
    const neutrals = chosen.total - activeCards - assassins

    return {
      totalCards: chosen.total,
      columns: chosen.cols,
      teamCards,
      assassins,
      neutrals,
    }
  }

  updateSettings(
    requesterId: string,
    partial: Partial<CodenamesSettings>
  ): { ok: boolean; error?: string } {
    this.touch()
    const requester = this.players.get(requesterId)
    if (!requester?.isHost && !requester?.isAdmin) {
      return { ok: false, error: 'Seul l’hôte peut modifier les paramètres.' }
    }
    if (this.status !== 'lobby') {
      return { ok: false, error: 'Les paramètres ne peuvent être modifiés que dans le salon.' }
    }

    const clampInt = (val: unknown, min: number, max: number, fallback: number) => {
      const n = Number(val)
      if (!Number.isFinite(n)) return fallback
      return Math.max(min, Math.min(max, Math.round(n)))
    }

    const nextSingleTeam =
      partial.singleTeamMode !== undefined
        ? Boolean(partial.singleTeamMode)
        : Boolean(this.settings.singleTeamMode)

    const next: CodenamesSettings = {
      maxSpymastersPerTeam:
        partial.maxSpymastersPerTeam !== undefined
          ? clampInt(partial.maxSpymastersPerTeam, 1, 3, this.settings.maxSpymastersPerTeam)
          : this.settings.maxSpymastersPerTeam,
      maxOperativesPerTeam:
        partial.maxOperativesPerTeam !== undefined
          ? clampInt(partial.maxOperativesPerTeam, 1, 8, this.settings.maxOperativesPerTeam)
          : this.settings.maxOperativesPerTeam,
      cardsPerTeam:
        partial.cardsPerTeam !== undefined
          ? clampInt(partial.cardsPerTeam, nextSingleTeam ? 1 : 4, nextSingleTeam ? 25 : 15, this.settings.cardsPerTeam)
          : this.settings.cardsPerTeam,
      hellMode:
        partial.hellMode !== undefined ? Boolean(partial.hellMode) : this.settings.hellMode,
      singleTeamMode: nextSingleTeam,
    }

    this.settings = next
    this.maxPlayers = (next.maxSpymastersPerTeam + next.maxOperativesPerTeam) * 2
    this.broadcastState()
    return { ok: true }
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
      const currentSpies = Array.from(this.players.values()).filter(
        p => p.id !== playerId && p.isConnected && p.team === team && p.role === 'spymaster'
      )
      if (currentSpies.length >= this.settings.maxSpymastersPerTeam) {
        return {
          ok: false,
          error: `Le nombre maximum de Maîtres-espions (${this.settings.maxSpymastersPerTeam}) est atteint pour l'équipe ${team === 'red' ? '1' : '2'}.`,
        }
      }
    }

    if (team && (!role || role === 'operative')) {
      const currentOps = Array.from(this.players.values()).filter(
        p => p.id !== playerId && p.isConnected && p.team === team && p.role === 'operative'
      )
      if (currentOps.length >= this.settings.maxOperativesPerTeam) {
        return {
          ok: false,
          error: `Le nombre maximum d'Agents (${this.settings.maxOperativesPerTeam}) est atteint pour l'équipe ${team === 'red' ? '1' : '2'}.`,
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
    const active = shuffle(
      Array.from(this.players.values()).filter(p => p.isConnected && !p.isBot)
    )
    if (active.length < 2) {
      return { ok: false, error: 'Il faut au moins 2 joueurs humains connectés.' }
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
    if (!requester?.isHost && !requester?.isAdmin) {
      return { ok: false, error: 'Seul l’hôte peut lancer la partie.' }
    }

    const connected = Array.from(this.players.values()).filter(p => p.isConnected)
    const redPlayers = connected.filter(p => p.team === 'red')
    const bluePlayers = connected.filter(p => p.team === 'blue')

    const redSpy = redPlayers.find(p => p.role === 'spymaster')
    const blueSpy = bluePlayers.find(p => p.role === 'spymaster')
    const redOp = redPlayers.find(p => p.role === 'operative')
    const blueOp = bluePlayers.find(p => p.role === 'operative')

    const isClassicReady = Boolean(redSpy && blueSpy && redOp && blueOp)
    const isRedDuoReady = Boolean(redSpy && redOp && bluePlayers.length === 0)
    const isBlueDuoReady = Boolean(blueSpy && blueOp && redPlayers.length === 0)

    if (this.settings.singleTeamMode) {
      if (!isRedDuoReady && !isBlueDuoReady) {
        return {
          ok: false,
          error:
            'Mode 1 Équipe : 1 Maître-espion + au moins 1 Agent dans la même équipe (0 joueur dans l’autre équipe).',
        }
      }
      this.mode = 'solo'
    } else {
      if (!isClassicReady && !isRedDuoReady && !isBlueDuoReady) {
        return {
          ok: false,
          error:
            'Mode Classique (4+ joueurs) : 1 Maître-espion + 1 Agent par équipe. Mode Duo (2 joueurs) : 1 Maître-espion + 1 Agent dans la même équipe.',
        }
      }
      this.mode = isClassicReady ? 'classic' : 'duo'
    }
    const startingTeam: Team = isRedDuoReady
      ? 'red'
      : isBlueDuoReady
        ? 'blue'
        : Math.random() < 0.5
          ? 'red'
          : 'blue'
    const otherTeam: Team = startingTeam === 'red' ? 'blue' : 'red'

    const layout = this.computeGridLayout(this.mode)
    this.gridColumns = layout.columns

    const selectedWords = shuffle(CODENAMES_WORDS).slice(0, layout.totalCards)
    let colors: CardColor[]
    if (this.mode === 'solo') {
      colors = shuffle([
        ...Array<CardColor>(layout.teamCards).fill(startingTeam),
        ...Array<CardColor>(layout.assassins).fill('assassin'),
      ])
    } else if (this.mode === 'duo') {
      colors = shuffle([
        ...Array<CardColor>(layout.teamCards).fill(startingTeam),
        ...Array<CardColor>(layout.neutrals).fill('neutral'),
        ...Array<CardColor>(layout.assassins).fill('assassin'),
      ])
    } else {
      colors = shuffle([
        ...Array<CardColor>(layout.teamCards).fill(startingTeam),
        ...Array<CardColor>(layout.teamCards).fill(otherTeam),
        ...Array<CardColor>(layout.neutrals).fill('neutral'),
        ...Array<CardColor>(layout.assassins).fill('assassin'),
      ])
    }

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
    const hellSuffix = this.settings.hellMode ? ` — Mode Enfer (${layout.assassins} cartes mortelles)` : ''
    this.addLog(
      'system',
      this.mode === 'solo'
        ? `Nouvelle partie en Mode 1 Équipe ! L'équipe ${startingTeam === 'red' ? '1' : '2'} doit découvrir ${layout.teamCards} mots en évitant ${layout.assassins} cartes élimination.`
        : this.mode === 'duo'
        ? `Nouvelle partie en Mode Duo (sans bot) ! L'équipe ${startingTeam === 'red' ? '1' : '2'} doit découvrir ${layout.teamCards} mots en évitant ${layout.assassins} cartes mortelles${this.settings.hellMode ? ' (Mode Enfer)' : ''}.`
        : `Nouvelle partie ! L'équipe ${startingTeam === 'red' ? '1' : '2'} commence (${layout.teamCards} mots par équipe${hellSuffix}).`,
      startingTeam
    )
    this.broadcastState()
    this.scheduleBotTurnIfNeeded()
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

    const maxClueCount = Math.max(9, this.settings.cardsPerTeam)
    if (!Number.isInteger(count) || count < -1 || count > maxClueCount) {
      return {
        ok: false,
        error: `Le nombre de cartes liées doit être entre 0 et ${maxClueCount} (ou ∞).`,
      }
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
    this.guessesRemaining = count <= 0 ? 99 : count

    const countLabel = count === -1 ? '∞' : String(count)
    this.addLog(
      'clue',
      `${player.name} donne l’indice : ${clue.word} (${countLabel})`,
      this.currentTurn
    )
    this.broadcastState()
    this.scheduleBotTurnIfNeeded()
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

    this.addLog(
      'guess',
      `${player.name} révèle "${card.word}"`,
      card.color === 'red' || card.color === 'blue' ? card.color : this.currentTurn
    )

    // 1. Assassin check
    if (card.color === 'assassin') {
      if (this.mode === 'solo' || this.mode === 'duo') {
        const assassinCount = this.cards.filter(c => c.color === 'assassin').length
        this.status = 'finished'
        this.winner = null
        this.winReason = 'assassin'
        this.addLog(
          'win',
          `Case mortelle révélée ! Défaite en Mode Duo (${assassinCount} cartes mortelles).`,
          this.currentTurn
        )
      } else {
        const winner: Team = this.currentTurn === 'red' ? 'blue' : 'red'
        this.status = 'finished'
        this.winner = winner
        this.winReason = 'assassin'
        this.addLog(
          'win',
          `L’Assassin a été révélé ! Victoire de l’équipe ${winner === 'red' ? '1' : '2'}.`,
          winner
        )
      }
      this.broadcastState()
      return { ok: true }
    }

    // 2. All cards of a team revealed check
    const remaining = this.getRemainingCounts()
    if ((this.mode === 'solo' || this.mode === 'duo') && remaining[this.startingTeam] === 0) {
      this.status = 'finished'
      this.winner = this.startingTeam
      this.winReason = 'cards'
      this.addLog('win', 'Victoire ! Tous les mots ont été trouvés.', this.startingTeam)
      this.broadcastState()
      return { ok: true }
    }
    if (this.mode === 'classic' && remaining.red === 0) {
      this.status = 'finished'
      this.winner = 'red'
      this.winReason = 'cards'
      this.addLog('win', 'Victoire ! Tous les mots ont été trouvés.', 'red')
      this.broadcastState()
      return { ok: true }
    }
    if (this.mode === 'classic' && remaining.blue === 0) {
      this.status = 'finished'
      this.winner = 'blue'
      this.winReason = 'cards'
      this.addLog('win', 'Victoire ! Tous les mots ont été trouvés.', 'blue')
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
    this.scheduleBotTurnIfNeeded()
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
    this.scheduleBotTurnIfNeeded()
    return { ok: true }
  }

  private switchTurn(reason: string) {
    if (this.mode === 'duo' || this.mode === 'solo') {
      this.phase = 'clue'
      this.currentClue = null
      this.guessesRemaining = 0
      this.addLog(
        'turn',
        `${reason} Nouveau tour pour l’équipe ${this.currentTurn === 'red' ? 'Rouge' : 'Bleue'}.`,
        this.currentTurn
      )
      return
    }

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

  private clearBotTimer() {
    if (this.botTimer) {
      clearTimeout(this.botTimer)
      this.botTimer = null
    }
  }

  private scheduleBotTurnIfNeeded() {
    this.clearBotTimer()
    if (this.status !== 'playing') return

    const activePlayers = Array.from(this.players.values()).filter(
      p => p.isConnected && p.team === this.currentTurn
    )

    if (this.phase === 'clue') {
      const spymaster = activePlayers.find(p => p.role === 'spymaster')
      if (!spymaster?.isBot) return

      this.botTimer = setTimeout(() => {
        if (this.status !== 'playing' || this.phase !== 'clue') return
        const candidates = [
          'MISSION',
          'SIGNAL',
          'ÉNIGME',
          'HORIZON',
          'STRATÉGIE',
          'MYSTÈRE',
          'ALLIANCE',
          'VECTEUR',
          'OPÉRATION',
          'SYSTÈME',
        ]
        const unrevealedNorm = this.cards
          .filter(c => !c.revealed)
          .map(c => normalizeWord(c.word))
        const validWord =
          candidates.find(w => {
            const nw = normalizeWord(w)
            return !unrevealedNorm.some(
              cardW => cardW === nw || cardW.includes(nw) || nw.includes(cardW)
            )
          }) || 'ALPHA'
        const remainingTeamCards = this.cards.filter(
          c => !c.revealed && c.color === this.currentTurn
        ).length
        const count = Math.min(2, Math.max(1, remainingTeamCards))
        this.submitClue(spymaster.id, validWord, count)
      }, 1200)
      return
    }

    if (this.phase === 'guess') {
      const operatives = activePlayers.filter(p => p.role === 'operative')
      const hasHumanOp = operatives.some(p => !p.isBot)
      const botOp = operatives.find(p => p.isBot)
      if (hasHumanOp || !botOp) return

      this.botTimer = setTimeout(() => {
        if (this.status !== 'playing' || this.phase !== 'guess') return
        const unrevealed = this.cards.filter(c => !c.revealed && c.color !== 'assassin')
        const ownCards = unrevealed.filter(c => c.color === this.currentTurn)
        const pool =
          ownCards.length > 0 && Math.random() < 0.78 ? ownCards : unrevealed
        const target = pool[Math.floor(Math.random() * pool.length)]
        if (target) {
          this.guessCard(botOp.id, target.index)
        } else {
          this.endTurn(botOp.id)
        }
      }, 1300)
    }
  }

  setupAdminDemo(requesterId: string): { ok: boolean; error?: string } {
    this.touch()
    const requester = this.players.get(requesterId)
    if (!requester?.isAdmin) {
      return { ok: false, error: 'Action réservée aux administrateurs.' }
    }

    this.clearBotTimer()
    // Remove previous bots cleanly
    for (const [id, p] of this.players.entries()) {
      if (p.isBot) this.players.delete(id)
    }

    if (!requester.team || !requester.role) {
      requester.team = 'red'
      requester.role = 'operative'
    }

    const ensureSlot = (team: Team, role: Role, botId: string, botName: string) => {
      const exists = Array.from(this.players.values()).some(
        p => p.isConnected && p.team === team && p.role === role
      )
      if (!exists) {
        this.players.set(botId, {
          id: botId,
          name: botName,
          avatar: null,
          team,
          role,
          isHost: false,
          isAdmin: false,
          isBot: true,
          isConnected: true,
        })
      }
    }

    ensureSlot('red', 'spymaster', 'bot-red-spy', 'Espion-1')
    ensureSlot('red', 'operative', 'bot-red-op', 'Agent-1')
    ensureSlot('blue', 'spymaster', 'bot-blue-spy', 'Espion-2')
    ensureSlot('blue', 'operative', 'bot-blue-op', 'Agent-2')

    this.addLog('system', `Démonstration Admin lancée par ${requester.name} avec des bots.`)
    return this.startGame(requesterId)
  }

  adminSwitchRole(
    requesterId: string,
    team: Team,
    role: Role
  ): { ok: boolean; error?: string } {
    this.touch()
    const requester = this.players.get(requesterId)
    if (!requester?.isAdmin) {
      return { ok: false, error: 'Action réservée aux administrateurs.' }
    }

    // If another bot holds this spymaster slot, move the bot to operative and update its name
    if (role === 'spymaster') {
      for (const p of this.players.values()) {
        if (p.id !== requesterId && p.team === team && p.role === 'spymaster') {
          if (p.isBot) {
            p.role = 'operative'
            p.name = team === 'red' ? 'Agent-1' : 'Agent-2'
          } else {
            return {
              ok: false,
              error: `${p.name} est déjà Maître-espion de cette équipe.`,
            }
          }
        }
      }
    }

    requester.team = team
    requester.role = role
    this.broadcastState()
    this.scheduleBotTurnIfNeeded()
    return { ok: true }
  }

  clearBots(requesterId: string): { ok: boolean; error?: string } {
    this.touch()
    const requester = this.players.get(requesterId)
    if (!requester?.isAdmin && !requester?.isHost) {
      return { ok: false, error: 'Action réservée à l’hôte ou un administrateur.' }
    }
    this.clearBotTimer()
    for (const [id, p] of this.players.entries()) {
      if (p.isBot) this.players.delete(id)
    }
    this.status = 'lobby'
    this.cards = []
    this.currentClue = null
    this.guessesRemaining = 0
    this.winner = null
    this.winReason = null
    this.addLog('system', 'Bots de démonstration retirés.')
    this.broadcastState()
    return { ok: true }
  }

  resetToLobby(requesterId: string): { ok: boolean; error?: string } {
    this.touch()
    const requester = this.players.get(requesterId)
    if (!requester?.isHost && !requester?.isAdmin) {
      return { ok: false, error: 'Seul l’hôte peut réinitialiser le salon.' }
    }
    this.clearBotTimer()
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
        mode: this.mode,
        settings: this.settings,
        gridColumns: this.gridColumns,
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
            isAdmin: Boolean(p.isAdmin),
            isBot: Boolean(p.isBot),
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
    // Cleanup inactive empty rooms every 60 seconds
    setInterval(() => {
      const now = Date.now()
      for (const [id, room] of this.rooms.entries()) {
        if (room.getHumanPlayerCount() === 0 && now - room.lastActivityAt > 60 * 1000) {
          room.destroy()
          this.rooms.delete(id)
        }
      }
    }, 60 * 1000)
  }

  deleteRoom(id: string): boolean {
    const room = this.rooms.get(id)
    if (!room) return false
    room.destroy()
    this.rooms.delete(id)
    return true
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
