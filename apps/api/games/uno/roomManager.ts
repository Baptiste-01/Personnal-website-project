import {
  createUnoDeck,
  DEFAULT_UNO_RULES,
  isCardPlayable,
  isExactJumpInMatch,
  shuffleDeck,
  type UnoCard,
  type UnoColor,
  type UnoRules,
} from './engine'

export type UnoPhase = 'lobby' | 'playing' | 'ended'

export interface UnoPlayer {
  id: string
  name: string
  avatar: string | null
  isAdmin: boolean
  isHost: boolean
  isBot: boolean
  connected: boolean
  hand: UnoCard[]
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

export interface UnoRoomStateForPlayer {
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

const MAX_PLAYERS = 10

export class UnoRoom {
  id: string
  name: string
  phase: UnoPhase = 'lobby'
  hostId: string | null = null
  players: UnoPlayer[] = []
  deck: UnoCard[] = []
  discardPile: UnoCard[] = []
  activeColor: UnoColor = 'red'
  direction: 1 | -1 = 1
  currentTurnIndex = 0
  pendingDrawCount = 0
  rules: UnoRules = { ...DEFAULT_UNO_RULES }
  winnerId: string | null = null
  winnerName: string | null = null
  logs: UnoLogEntry[] = []
  chat: UnoChatMessage[] = []
  createdAt: string = new Date().toISOString()

  private sockets = new Map<string, any>()
  private botTimer: ReturnType<typeof setTimeout> | null = null
  private botSeq = 0

  constructor(id: string, name?: string) {
    this.id = id
    this.name = name?.trim() || `Table UNO #${id.slice(0, 4).toUpperCase()}`
  }

  private addLog(message: string) {
    this.logs.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      message,
      timestamp: new Date().toISOString(),
    })
    if (this.logs.length > 40) {
      this.logs = this.logs.slice(-40)
    }
  }

  getSummary(): UnoRoomSummary {
    return {
      id: this.id,
      name: this.name,
      phase: this.phase,
      playerCount: this.players.length,
      maxPlayers: MAX_PLAYERS,
      rules: this.rules,
      createdAt: this.createdAt,
    }
  }

  getStateFor(playerId: string): UnoRoomStateForPlayer {
    const me = this.players.find(p => p.id === playerId)
    const currentPlayer = this.players[this.currentTurnIndex] ?? null
    return {
      id: this.id,
      name: this.name,
      phase: this.phase,
      hostId: this.hostId,
      players: this.players.map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        isHost: p.isHost,
        isBot: p.isBot,
        connected: p.connected,
        cardCount: p.hand.length,
        calledUno: p.calledUno,
        unoVulnerable: p.unoVulnerable,
      })),
      myHand: me ? me.hand : [],
      topCard: this.discardPile.length > 0 ? (this.discardPile[this.discardPile.length - 1] ?? null) : null,
      recentDiscard: this.discardPile.slice(-5),
      activeColor: this.activeColor,
      direction: this.direction,
      currentTurnPlayerId: this.phase === 'playing' && currentPlayer ? currentPlayer.id : null,
      pendingDrawCount: this.pendingDrawCount,
      deckCount: this.deck.length,
      discardCount: this.discardPile.length,
      rules: this.rules,
      winnerId: this.winnerId,
      winnerName: this.winnerName,
      logs: this.logs,
    }
  }

  attachSocket(playerId: string, ws: any) {
    this.sockets.set(playerId, ws)
  }

  detachSocket(playerId: string) {
    this.sockets.delete(playerId)
    const player = this.players.find(p => p.id === playerId)
    if (player) {
      player.connected = false
    }
    this.broadcastState()
  }

  broadcastState() {
    for (const [pid, ws] of this.sockets.entries()) {
      try {
        ws.send(JSON.stringify({ type: 'state', room: this.getStateFor(pid) }))
      } catch {
        // Ignore broken sockets
      }
    }
  }

  broadcastChat(msg: UnoChatMessage) {
    const payload = JSON.stringify({ type: 'chat', message: msg })
    for (const ws of this.sockets.values()) {
      try {
        ws.send(payload)
      } catch {
        // Ignore
      }
    }
  }

  joinPlayer(
    playerId: string,
    playerName: string,
    avatar: string | null,
    isAdmin: boolean,
    ws: any
  ): string | null {
    this.attachSocket(playerId, ws)
    const existing = this.players.find(p => p.id === playerId)
    if (existing) {
      existing.name = playerName || existing.name
      existing.avatar = avatar ?? existing.avatar
      existing.connected = true
      this.broadcastState()
      return null
    }

    if (this.players.length >= MAX_PLAYERS) {
      return 'La table UNO est complète (10 joueurs max).'
    }

    if (this.phase === 'playing') {
      return 'La partie est déjà en cours.'
    }

    const isHost = this.players.length === 0
    if (isHost) this.hostId = playerId

    this.players.push({
      id: playerId,
      name: playerName || 'Joueur',
      avatar,
      isAdmin,
      isHost,
      isBot: false,
      connected: true,
      hand: [],
      calledUno: false,
      unoVulnerable: false,
    })

    this.addLog(`${playerName || 'Joueur'} a rejoint la table.`)
    this.broadcastState()
    return null
  }

  addBot(playerId: string): string | null {
    if (playerId !== this.hostId) {
      return "Seul l'hôte peut ajouter un bot."
    }
    if (this.phase !== 'lobby') {
      return 'Impossible d’ajouter un bot pendant une partie.'
    }
    if (this.players.length >= MAX_PLAYERS) {
      return 'La table UNO est complète (10 joueurs max).'
    }
    this.botSeq += 1
    const botId = `bot-${Date.now()}-${this.botSeq}`
    const botName = `Bot ${this.botSeq}`
    this.players.push({
      id: botId,
      name: botName,
      avatar: null,
      isAdmin: false,
      isHost: false,
      isBot: true,
      connected: true,
      hand: [],
      calledUno: false,
      unoVulnerable: false,
    })
    this.addLog(`🤖 ${botName} a rejoint la table.`)
    this.broadcastState()
    return null
  }

  removeBot(playerId: string, botId: string): string | null {
    if (playerId !== this.hostId) {
      return "Seul l'hôte peut retirer un bot."
    }
    if (this.phase !== 'lobby') {
      return 'Impossible de retirer un bot pendant une partie.'
    }
    const idx = this.players.findIndex(p => p.id === botId && p.isBot)
    if (idx === -1) return 'Bot introuvable.'
    const [removed] = this.players.splice(idx, 1)
    if (removed) {
      this.addLog(`🤖 ${removed.name} a quitté la table.`)
    }
    this.broadcastState()
    return null
  }

  private clearBotTimer() {
    if (this.botTimer) {
      clearTimeout(this.botTimer)
      this.botTimer = null
    }
  }

  private scheduleBotTurnIfNeeded() {
    this.clearBotTimer()
    if (this.phase !== 'playing') return
    const current = this.players[this.currentTurnIndex]
    if (!current || !current.isBot) return
    this.botTimer = setTimeout(() => {
      this.executeBotTurn(current.id)
    }, 900)
  }

  private executeBotTurn(botId: string) {
    if (this.phase !== 'playing') return
    const current = this.players[this.currentTurnIndex]
    if (!current || current.id !== botId || !current.isBot) return

    const topCard = this.discardPile[this.discardPile.length - 1]
    if (!topCard) return

    const playable = current.hand.filter(c =>
      isCardPlayable(c, topCard, this.activeColor, this.pendingDrawCount, this.rules)
    )

    if (playable.length === 0) {
      this.drawCard(botId)
      return
    }

    const chosen = playable[0]!
    let cardIds = [chosen.id]
    if (this.rules.playDuplicates) {
      cardIds = current.hand.filter(c => c.value === chosen.value).map(c => c.id)
    }

    let chosenColor: UnoColor | undefined
    const lastCard = current.hand.find(c => c.id === cardIds[cardIds.length - 1])
    if (lastCard?.color === 'wild') {
      const counts: Record<UnoColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 }
      for (const c of current.hand) {
        if (c.color !== 'wild') counts[c.color] += 1
      }
      chosenColor = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] as UnoColor) || 'red'
    }

    let swapTargetId: string | undefined
    if (this.rules.sevenZeroSwap && lastCard?.value === '7') {
      const others = this.players.filter(p => p.id !== botId)
      others.sort((a, b) => a.hand.length - b.hand.length)
      swapTargetId = others[0]?.id
    }

    if (current.hand.length - cardIds.length === 1 && Math.random() < 0.85) {
      current.calledUno = true
    }

    this.playCards(botId, cardIds, chosenColor, swapTargetId)
  }

  updateRules(playerId: string, partial: Partial<UnoRules>): string | null {
    if (playerId !== this.hostId) {
      return "Seul l'hôte peut modifier les règles."
    }
    if (this.phase === 'playing') {
      return 'Impossible de modifier les règles pendant une partie.'
    }
    const initialCards =
      typeof partial.initialCards === 'number'
        ? Math.min(10, Math.max(5, Math.floor(partial.initialCards)))
        : this.rules.initialCards

    this.rules = {
      ...this.rules,
      ...partial,
      initialCards,
    }
    this.addLog("L'hôte a mis à jour les règles de la partie.")
    this.broadcastState()
    return null
  }

  startGame(playerId: string): string | null {
    if (playerId !== this.hostId) {
      return "Seul l'hôte peut lancer la partie."
    }
    if (this.players.length < 2) {
      return 'Il faut au moins 2 joueurs pour démarrer.'
    }

    this.deck = createUnoDeck()
    this.discardPile = []
    this.direction = 1
    this.pendingDrawCount = 0
    this.winnerId = null
    this.winnerName = null

    for (const p of this.players) {
      p.hand = this.drawFromDeck(this.rules.initialCards)
      p.calledUno = false
      p.unoVulnerable = false
    }

    // Pick a non-wild starting card
    let firstCard = this.deck.pop()!
    while (firstCard.color === 'wild') {
      this.deck.unshift(firstCard)
      firstCard = this.deck.pop()!
    }
    this.discardPile.push(firstCard)
    this.activeColor = firstCard.color as UnoColor
    this.currentTurnIndex = 0
    this.phase = 'playing'

    this.clearBotTimer()
    this.addLog(`La partie commence ! Première carte : ${this.formatCard(firstCard)}.`)
    this.broadcastState()
    this.scheduleBotTurnIfNeeded()
    return null
  }

  private drawFromDeck(count: number): UnoCard[] {
    const drawn: UnoCard[] = []
    for (let i = 0; i < count; i++) {
      if (this.deck.length === 0) {
        if (this.discardPile.length <= 1) break
        const top = this.discardPile.pop()!
        this.deck = shuffleDeck(this.discardPile)
        this.discardPile = [top]
      }
      const card = this.deck.pop()
      if (card) drawn.push(card)
    }
    return drawn
  }

  private advanceTurn(steps = 1) {
    const count = this.players.length
    if (count === 0) return
    this.currentTurnIndex =
      (((this.currentTurnIndex + this.direction * steps) % count) + count) % count
  }

  private formatCard(card: UnoCard): string {
    const colorMap: Record<string, string> = {
      red: 'Rouge',
      blue: 'Bleu',
      green: 'Vert',
      yellow: 'Jaune',
      wild: 'Joker',
    }
    const valMap: Record<string, string> = {
      skip: 'Passer',
      reverse: 'Inverser',
      draw2: '+2',
      wild: 'Joker',
      wild4: '+4',
    }
    const v = valMap[card.value] ?? card.value
    return card.color === 'wild' ? v : `${v} ${colorMap[card.color]}`
  }

  playCards(
    playerId: string,
    cardIds: string[],
    chosenColor?: UnoColor,
    swapTargetId?: string
  ): string | null {
    if (this.phase !== 'playing') return "La partie n'est pas en cours."
    if (!cardIds || cardIds.length === 0) return 'Aucune carte sélectionnée.'

    const playerIndex = this.players.findIndex(p => p.id === playerId)
    if (playerIndex === -1) return 'Joueur introuvable.'
    const player = this.players[playerIndex]
    if (!player) return 'Joueur introuvable.'

    const topCard = this.discardPile[this.discardPile.length - 1]
    if (!topCard) return 'Erreur de défausse.'

    const cardsToPlay: UnoCard[] = []
    for (const cid of cardIds) {
      const found = player.hand.find(c => c.id === cid)
      if (!found) return 'Carte introuvable dans votre main.'
      cardsToPlay.push(found)
    }

    if (cardsToPlay.length > 1) {
      if (!this.rules.playDuplicates) {
        return 'La règle "Poser des doublons" est désactivée.'
      }
      const firstVal = cardsToPlay[0]!.value
      if (!cardsToPlay.every(c => c.value === firstVal)) {
        return 'Tous les doublons posés ensemble doivent avoir la même valeur.'
      }
    }

    const isMyTurn = playerIndex === this.currentTurnIndex
    const firstCard = cardsToPlay[0]!

    if (!isMyTurn) {
      if (!this.rules.jumpIn) {
        return "Ce n'est pas votre tour."
      }
      if (this.pendingDrawCount > 0) {
        return 'Impossible d’intercepter pendant une pénalité de pioche.'
      }
      if (!isExactJumpInMatch(firstCard, topCard)) {
        return 'À la volée : la carte doit être exactement identique à la carte du dessus.'
      }
      // Jump-in! Move turn to this player
      this.currentTurnIndex = playerIndex
      this.addLog(`⚡ ${player.name} joue à la volée !`)
    } else {
      if (
        !isCardPlayable(
          firstCard,
          topCard,
          this.activeColor,
          this.pendingDrawCount,
          this.rules
        )
      ) {
        return 'Cette carte ne peut pas être jouée maintenant.'
      }
    }

    // Remove cards from hand & push to discard
    const idSet = new Set(cardIds)
    player.hand = player.hand.filter(c => !idSet.has(c.id))
    for (const c of cardsToPlay) {
      this.discardPile.push(c)
    }

    const lastCard = cardsToPlay[cardsToPlay.length - 1]!
    if (lastCard.color === 'wild') {
      this.activeColor = chosenColor || 'red'
    } else {
      this.activeColor = lastCard.color as UnoColor
    }

    // Check UNO state
    if (player.hand.length === 1) {
      if (this.rules.allowUnoCounter && !player.calledUno) {
        player.unoVulnerable = true
      }
    } else {
      player.calledUno = false
      player.unoVulnerable = false
    }

    // Check win
    if (player.hand.length === 0) {
      this.phase = 'ended'
      this.winnerId = player.id
      this.winnerName = player.name
      this.addLog(`🏆 ${player.name} remporte la partie !`)
      this.broadcastState()
      return null
    }

    // Apply special card effects
    let stepAdvance = 1
    if (lastCard.value === 'draw2') {
      this.pendingDrawCount += 2 * cardsToPlay.length
    } else if (lastCard.value === 'wild4') {
      this.pendingDrawCount += 4 * cardsToPlay.length
    } else if (lastCard.value === 'skip') {
      stepAdvance = 1 + cardsToPlay.length
    } else if (lastCard.value === 'reverse') {
      if (this.players.length === 2) {
        // In 2-player UNO, reverse acts like skip
        if (cardsToPlay.length % 2 === 1) {
          stepAdvance = 2
        }
      } else {
        if (cardsToPlay.length % 2 === 1) {
          this.direction = (this.direction * -1) as 1 | -1
        }
      }
    } else if (this.rules.sevenZeroSwap) {
      if (lastCard.value === '7' && swapTargetId && swapTargetId !== player.id) {
        const target = this.players.find(p => p.id === swapTargetId)
        if (target) {
          const temp = player.hand
          player.hand = target.hand
          target.hand = temp
          this.addLog(`🔄 ${player.name} échange sa main avec ${target.name} (règle du 7) !`)
        }
      } else if (lastCard.value === '0') {
        const hands = this.players.map(p => p.hand)
        const n = this.players.length
        for (let i = 0; i < n; i++) {
          const fromIdx = (((i - this.direction) % n) + n) % n
          this.players[i]!.hand = hands[fromIdx]!
        }
        this.addLog('🌀 Rotation des mains pour tous les joueurs (règle du 0) !')
      }
    }

    this.addLog(
      `${player.name} joue ${cardsToPlay.map(c => this.formatCard(c)).join(' + ')}.`
    )
    this.advanceTurn(stepAdvance)
    this.broadcastState()
    this.scheduleBotTurnIfNeeded()
    return null
  }

  drawCard(playerId: string): string | null {
    if (this.phase !== 'playing') return "La partie n'est pas en cours."
    const playerIndex = this.players.findIndex(p => p.id === playerId)
    if (playerIndex !== this.currentTurnIndex) return "Ce n'est pas votre tour."

    const player = this.players[playerIndex]
    if (!player) return 'Joueur introuvable.'
    player.calledUno = false
    player.unoVulnerable = false

    if (this.pendingDrawCount > 0) {
      const drawn = this.drawFromDeck(this.pendingDrawCount)
      player.hand.push(...drawn)
      this.addLog(`${player.name} pioche ${drawn.length} carte(s) de pénalité.`)
      this.pendingDrawCount = 0
      this.advanceTurn(1)
      this.broadcastState()
      this.scheduleBotTurnIfNeeded()
      return null
    }

    const topCard = this.discardPile[this.discardPile.length - 1]
    if (this.rules.drawUntilPlayable && topCard) {
      let drawnCount = 0
      let foundPlayable = false
      while (drawnCount < 15) {
        const [card] = this.drawFromDeck(1)
        if (!card) break
        player.hand.push(card)
        drawnCount++
        if (isCardPlayable(card, topCard, this.activeColor, 0, this.rules)) {
          foundPlayable = true
          break
        }
      }
      this.addLog(
        `${player.name} pioche ${drawnCount} carte(s)${foundPlayable ? ' et trouve une carte jouable !' : '.'}`
      )
      if (!foundPlayable) {
        this.advanceTurn(1)
      }
      this.broadcastState()
      return null
    }

    const drawn = this.drawFromDeck(1)
    player.hand.push(...drawn)
    this.addLog(`${player.name} pioche 1 carte.`)
    this.advanceTurn(1)
    this.broadcastState()
    this.scheduleBotTurnIfNeeded()
    return null
  }

  callUno(playerId: string): string | null {
    const player = this.players.find(p => p.id === playerId)
    if (!player) return 'Joueur introuvable.'
    if (player.hand.length > 2) {
      return 'Vous ne pouvez dire UNO que lorsque vous avez 1 ou 2 cartes.'
    }
    player.calledUno = true
    player.unoVulnerable = false
    this.addLog(`🔥 ${player.name} crie UNO !`)
    this.broadcastState()
    return null
  }

  counterUno(callerId: string, targetId: string): string | null {
    if (!this.rules.allowUnoCounter) return 'Le Contre-UNO est désactivé.'
    const caller = this.players.find(p => p.id === callerId)
    const target = this.players.find(p => p.id === targetId)
    if (!caller || !target) return 'Joueur introuvable.'
    if (!target.unoVulnerable || target.hand.length !== 1) {
      return `${target.name} n'est pas vulnérable au Contre-UNO.`
    }
    const penalty = this.drawFromDeck(2)
    target.hand.push(...penalty)
    target.unoVulnerable = false
    target.calledUno = false
    this.addLog(`🚨 ${caller.name} attrape ${target.name} en Contre-UNO ! (+2 cartes)`)
    this.broadcastState()
    return null
  }

  resetToLobby(playerId: string): string | null {
    if (playerId !== this.hostId) {
      return "Seul l'hôte peut réinitialiser la table."
    }
    this.clearBotTimer()
    this.phase = 'lobby'
    this.deck = []
    this.discardPile = []
    this.pendingDrawCount = 0
    this.winnerId = null
    this.winnerName = null
    for (const p of this.players) {
      p.hand = []
      p.calledUno = false
      p.unoVulnerable = false
    }
    this.addLog('Retour au salon.')
    this.broadcastState()
    return null
  }

  addChatMessage(playerId: string, text: string) {
    const player = this.players.find(p => p.id === playerId)
    if (!player || !text.trim()) return
    const msg: UnoChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      playerName: player.name,
      text: text.trim().slice(0, 300),
      timestamp: new Date().toISOString(),
    }
    this.chat.push(msg)
    if (this.chat.length > 50) this.chat = this.chat.slice(-50)
    this.broadcastChat(msg)
  }
}

class UnoRoomManager {
  private rooms = new Map<string, UnoRoom>()

  listSummaries(): UnoRoomSummary[] {
    return Array.from(this.rooms.values()).map(r => r.getSummary())
  }

  createRoom(name?: string): UnoRoom {
    const id = Math.random().toString(36).slice(2, 8)
    const room = new UnoRoom(id, name)
    this.rooms.set(id, room)
    return room
  }

  get(id: string): UnoRoom | undefined {
    return this.rooms.get(id)
  }

  getOrCreate(id: string): UnoRoom {
    let room = this.rooms.get(id)
    if (!room) {
      room = new UnoRoom(id)
      this.rooms.set(id, room)
    }
    return room
  }

  deleteRoom(id: string): boolean {
    return this.rooms.delete(id)
  }
}

export const unoRoomManager = new UnoRoomManager()
