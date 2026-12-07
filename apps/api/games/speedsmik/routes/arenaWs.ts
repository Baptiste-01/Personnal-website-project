import Elysia from 'elysia'
import prisma from '../../../lib/prisma'
import { roomManager, type GameSettings } from '../ws/roomManager'

interface WsData {
  params: { arenaId: string }
  query?: { playerId?: string; playerName?: string }
  playerId?: string
  playerName?: string
}

const emptyArenaTimers = new Map<string, ReturnType<typeof setTimeout>>()

function cancelEmptyArenaTimer(arenaId: string) {
  const timer = emptyArenaTimers.get(arenaId)
  if (timer) {
    clearTimeout(timer)
    emptyArenaTimers.delete(arenaId)
  }
}

function syncArenaSettingsToDb(arenaId: string, incoming: Partial<GameSettings>) {
  const dbUpdate: { categories?: string[]; difficulty?: string; maxPlayers?: number } = {}
  if (Array.isArray(incoming.categories) && incoming.categories.length > 0) {
    dbUpdate.categories = incoming.categories
  }
  if (typeof incoming.difficulty === 'string' && incoming.difficulty) {
    dbUpdate.difficulty = incoming.difficulty
  }
  if (typeof incoming.maxPlayers === 'number' && incoming.maxPlayers > 0) {
    dbUpdate.maxPlayers = incoming.maxPlayers
  }
  if (Object.keys(dbUpdate).length > 0) {
    prisma.arena
      .update({
        where: { id: arenaId },
        data: dbUpdate,
      })
      .catch(() => {})
  }
}

export const arenaWs = new Elysia()
  .ws('/ws/arena/:arenaId', {
    open(ws) {
      const data = ws.data as WsData
      const arenaId = data.params.arenaId
      if (!arenaId) return

      cancelEmptyArenaTimer(arenaId)

      if (data.query?.playerId) {
        data.playerId = data.query.playerId
      }
      if (data.query?.playerName) {
        data.playerName = data.query.playerName
      }

      // Pre-warm room immediately in memory
      const room = roomManager.getOrCreate(arenaId, 'Arène')

      // Non-blocking metadata enrichment from DB (only on first load, never overwrite custom host settings)
      if (!room.dbMetadataLoaded) {
        room.dbMetadataLoaded = true
        prisma.arena
          .findUnique({ where: { id: arenaId } })
          .then(arena => {
            if (arena) {
              room.name = arena.name
              if (!room.hasCustomSettings) {
                if (arena.maxPlayers) {
                  room.settings.maxPlayers = arena.maxPlayers
                }
                if (Array.isArray(arena.categories) && arena.categories.length > 0) {
                  room.settings.categories = arena.categories
                }
                if (arena.difficulty) {
                  room.settings.difficulty = arena.difficulty
                }
              }
            }
          })
          .catch(() => {})
      }
    },

    async message(ws, raw) {
      const data = ws.data as WsData
      const arenaId = data.params.arenaId
      if (!arenaId) return

      let msg: any
      try {
        msg = typeof raw === 'string' ? JSON.parse(raw) : raw
      } catch {
        return
      }

      if (!msg || typeof msg !== 'object') return

      const room = roomManager.getOrCreate(arenaId)

      // Keep active player socket and online status synchronized
      const effectivePlayerId = data.playerId || (typeof msg.playerId === 'string' ? msg.playerId : undefined)
      if (effectivePlayerId) {
        const player = room.players.get(effectivePlayerId)
        if (player) {
          player.ws = ws
          player.isOnline = true
          if (player.disconnectTimeout) {
            clearTimeout(player.disconnectTimeout)
            player.disconnectTimeout = null
          }
        }
      }

      switch (msg.type) {
        case 'ping': {
          try {
            ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }))
          } catch {}
          break
        }

        case 'join': {
          const playerId = String(msg.playerId || data.playerId || data.query?.playerId || `p_${Math.random().toString(36).slice(2, 9)}`)
          const playerName = String(msg.playerName || data.playerName || data.query?.playerName || 'Anonyme')
          let avatarUrl: string | null | undefined =
            typeof msg.avatarUrl === 'string'
              ? (msg.avatarUrl.trim() || null)
              : msg.avatarUrl === null
                ? null
                : undefined

          if (avatarUrl === undefined && !playerId.startsWith('guest_') && !playerId.startsWith('p_')) {
            try {
              const dbUser = await prisma.user.findUnique({
                where: { id: playerId },
                select: { avatarUrl: true },
              })
              if (dbUser) avatarUrl = dbUser.avatarUrl ?? null
            } catch {}
          }

          data.playerId = playerId
          data.playerName = playerName

          // Optional initial settings injection if host creates with parameters
          if (msg.settings && typeof msg.settings === 'object' && room.players.size === 0) {
            room.settings = {
              ...room.settings,
              ...(msg.settings as Partial<GameSettings>),
            }
          }

          const player = room.addOrUpdatePlayer(playerId, playerName, ws, avatarUrl)

          // Send current state to newly joined player
          ws.send(
            JSON.stringify({
              type: 'room_state',
              selfId: playerId,
              isHost: player.isHost,
              room: room.getState(),
            })
          )

          // If game is active, immediately deliver the current question so player is never stuck
          if (room.status === 'playing' || room.status === 'reveal') {
            const q = room.getCurrentQuestion()
            if (q) {
              const isSpeedrun = room.isQuestionSpeedrun(q)
              const roundTime = isSpeedrun ? room.getQuestionSpeedrunTime(q) : room.settings.timePerRound
              ws.send(
                JSON.stringify({
                  type: 'new_round',
                  round: room.currentRoundIndex,
                  totalRounds: room.settings.infiniteRounds ? 0 : room.settings.roundCount,
                  isInfinite: room.settings.infiniteRounds,
                  timePerRound: room.currentRoundTime || roundTime,
                  isSpeedrun,
                  speedrunTime: room.currentRoundTime || roundTime,
                  question: room.getPublicQuestion(q),
                  players: room.getPlayerSummaries(),
                })
              )
            }
          }

          // Broadcast to everyone else
          room.broadcast(
            {
              type: 'player_joined',
              player: {
                id: player.id,
                name: player.name,
                isHost: player.isHost,
                isReady: player.isReady,
                score: player.score,
                streak: player.streak,
                bestStreak: player.bestStreak,
                hasAnswered: player.hasAnswered,
                answeredCorrectly: player.answeredCorrectly,
                answerTime: player.answerTime,
              },
              players: room.getPlayerSummaries(),
            },
            playerId
          )

          // Sync active player count to DB
          prisma.arena
            .update({
              where: { id: arenaId },
              data: { players: room.getActivePlayerCount() },
            })
            .catch(() => {})

          break
        }

        case 'leave': {
          let playerId = String(msg.playerId || data.playerId || data.query?.playerId || '')
          if (!playerId) {
            for (const [id, p] of room.players.entries()) {
              if (p.ws === ws || (ws.raw && p.ws?.raw === ws.raw)) {
                playerId = id
                break
              }
            }
          }
          if (!playerId) return

          room.removePlayer(playerId)

          const activeCount = room.getActivePlayerCount()
          prisma.arena
            .update({
              where: { id: arenaId },
              data: {
                players: activeCount,
                ...(activeCount === 0 ? { status: 'waiting' } : {}),
              },
            })
            .catch(() => {})
          break
        }

        case 'toggle_ready': {
          const playerId = data.playerId
          if (!playerId) return
          const player = room.players.get(playerId)
          if (!player) return

          player.isReady = typeof msg.isReady === 'boolean' ? msg.isReady : !player.isReady

          room.broadcast({
            type: 'player_ready',
            playerId,
            isReady: player.isReady,
            players: room.getPlayerSummaries(),
          })
          break
        }

        case 'update_settings': {
          const playerId = data.playerId
          if (!playerId) return
          const player = room.players.get(playerId)
          if (!player || !player.isHost) return

          if (msg.settings && typeof msg.settings === 'object') {
            const incoming = msg.settings as Partial<GameSettings>
            room.hasCustomSettings = true
            room.updateSettings(incoming)
            syncArenaSettingsToDb(arenaId, incoming)
          }
          break
        }

        case 'start_game': {
          const playerId = data.playerId
          if (!playerId) return
          const player = room.players.get(playerId)
          if (!player || !player.isHost) return

          if (msg.settings && typeof msg.settings === 'object') {
            const incoming = msg.settings as Partial<GameSettings>
            room.hasCustomSettings = true
            room.settings = {
              ...room.settings,
              ...incoming,
            }
            syncArenaSettingsToDb(arenaId, incoming)
          }

          const started = await room.startGame()

          // Update arena status to 'playing' in DB only if game actually started
          if (started) {
            prisma.arena
              .update({
                where: { id: arenaId },
                data: { status: 'playing' },
              })
              .catch(() => {})
          }

          break
        }

        case 'submit_answer': {
          const playerId = data.playerId
          if (!playerId || typeof msg.answer !== 'string') return
          room.submitAnswer(playerId, msg.answer)
          break
        }

        case 'restart_game': {
          const playerId = data.playerId
          if (!playerId) return
          const player = room.players.get(playerId)
          if (!player || !player.isHost) return

          room.resetToLobby()

          prisma.arena
            .update({
              where: { id: arenaId },
              data: { status: 'waiting' },
            })
            .catch(() => {})

          break
        }

        case 'request_current_round': {
          if (room.status === 'playing' || room.status === 'reveal') {
            const q = room.getCurrentQuestion()
            if (q) {
              ws.send(
                JSON.stringify({
                  type: 'new_round',
                  round: room.currentRoundIndex,
                  totalRounds: room.settings.infiniteRounds ? 0 : room.settings.roundCount,
                  isInfinite: room.settings.infiniteRounds,
                  timePerRound: room.settings.timePerRound,
                  question: room.getPublicQuestion(q),
                  players: room.getPlayerSummaries(),
                })
              )
            }
          }
          break
        }

        case 'chat_message': {
          const playerId = data.playerId
          if (!playerId) return
          const player = room.players.get(playerId)
          if (!player) return

          const text = String(msg.text || '').trim().slice(0, 150)
          if (!text) return

          room.addChatMessage({
            playerId: player.id,
            playerName: player.name,
            text,
          })
          break
        }

        case 'admin_mute_question': {
          const playerId = data.playerId
          if (!playerId) return
          const player = room.players.get(playerId)
          if (!player) return

          const questionId = String(msg.questionId || '').trim()
          if (!questionId) return

          const reason = typeof msg.reason === 'string' ? msg.reason.trim() : undefined
          await room.muteQuestion(questionId, reason, player.name)
          break
        }

        case 'admin_verify_question': {
          const playerId = data.playerId
          if (!playerId) return
          const player = room.players.get(playerId)
          if (!player) return

          const questionId = String(msg.questionId || '').trim()
          if (!questionId) return

          await room.verifyQuestion(questionId, player.name)
          break
        }
      }
    },

    close(ws) {
      const data = ws.data as WsData
      const arenaId = data.params.arenaId
      let playerId = data.playerId || data.query?.playerId

      if (!arenaId) return

      const room = roomManager.get(arenaId)
      if (!room) return

      if (!playerId) {
        for (const [id, p] of room.players.entries()) {
          if (p.ws === ws || (ws.raw && p.ws?.raw === ws.raw)) {
            playerId = id
            break
          }
        }
      }

      if (!playerId) return

      const player = room.players.get(playerId)
      // If a newer socket is already active for this player (e.g. fast page transition /arena -> /play),
      // ignore the close event of the previous stale socket!
      if (
        player &&
        player.ws &&
        player.ws !== ws &&
        (!ws.raw || player.ws.raw !== ws.raw)
      ) {
        return
      }

      // Graceful disconnect (does not destroy the room instantly on route transitions)
      room.handlePlayerDisconnect(playerId, ws)

      // Sync active player count to DB
      const activeCount = room.getActivePlayerCount()
      prisma.arena
        .update({
          where: { id: arenaId },
          data: {
            players: activeCount,
            ...(activeCount === 0 ? { status: 'waiting' } : {}),
          },
        })
        .catch(() => {})

      // Auto-delete user-created arenas when 0 players remain after a 15s grace period
      if (activeCount === 0) {
        cancelEmptyArenaTimer(arenaId)
        const timer = setTimeout(async () => {
          emptyArenaTimers.delete(arenaId)
          const currentRoom = roomManager.get(arenaId)
          if (currentRoom && currentRoom.getActivePlayerCount() > 0) return

          try {
            const dbArena = await prisma.arena.findUnique({ where: { id: arenaId } })
            if (dbArena && dbArena.name !== 'Arène Principale') {
              await prisma.arena.delete({ where: { id: arenaId } })
              roomManager.forceRemove(arenaId)
              console.log(`🧹 [SpeedSmik] Arène vide "${dbArena.name}" (${arenaId}) supprimée automatiquement.`)
            }
          } catch {
            // Ignore if already deleted
          }
        }, 15_000)
        emptyArenaTimers.set(arenaId, timer)
      }
    },
  })
