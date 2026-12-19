import Elysia from 'elysia'
import { unoRoomManager } from './roomManager'
import type { UnoColor, UnoRules } from './engine'

interface UnoWsData {
  params: { roomId: string }
  query?: { playerId?: string; playerName?: string }
  playerId?: string
}

function sendError(ws: any, message: string) {
  try {
    ws.send(JSON.stringify({ type: 'error', message }))
  } catch {
    // Ignore
  }
}

export const unoRoutes = new Elysia()
  .get('/api/uno/rooms', () => {
    return unoRoomManager.listSummaries()
  })
  .post('/api/uno/rooms', ({ body }) => {
    const parsed = (body ?? {}) as { name?: string }
    const room = unoRoomManager.createRoom(parsed.name)
    return room.getSummary()
  })
  .get('/api/uno/rooms/:id', ({ params, set }) => {
    const room = unoRoomManager.get(params.id)
    if (!room) {
      set.status = 404
      return { error: 'Table UNO introuvable.' }
    }
    return room.getSummary()
  })
  .delete('/api/uno/rooms/:id', ({ params, set }) => {
    const deleted = unoRoomManager.deleteRoom(params.id)
    if (!deleted) {
      set.status = 404
      return { error: 'Table UNO introuvable.' }
    }
    return { ok: true }
  })
  .ws('/ws/uno/:roomId', {
    open(ws) {
      const data = ws.data as UnoWsData
      const roomId = data.params.roomId
      if (!roomId) return
      unoRoomManager.getOrCreate(roomId)
      if (data.query?.playerId) {
        data.playerId = data.query.playerId
      }
    },

    message(ws, raw) {
      const data = ws.data as UnoWsData
      const roomId = data.params.roomId
      if (!roomId) return
      const room = unoRoomManager.getOrCreate(roomId)

      let msg: any
      try {
        msg = typeof raw === 'string' ? JSON.parse(raw) : raw
      } catch {
        sendError(ws, 'Message JSON invalide.')
        return
      }

      const playerId = msg.playerId || data.playerId
      if (!playerId) {
        sendError(ws, 'Identifiant joueur manquant.')
        return
      }
      data.playerId = playerId

      switch (msg.type) {
        case 'join': {
          const err = room.joinPlayer(
            playerId,
            msg.playerName || 'Joueur',
            msg.avatar ?? null,
            Boolean(msg.isAdmin),
            ws
          )
          if (err) sendError(ws, err)
          break
        }
        case 'update_rules': {
          const err = room.updateRules(playerId, (msg.rules || {}) as Partial<UnoRules>)
          if (err) sendError(ws, err)
          break
        }
        case 'add_bot': {
          const err = room.addBot(playerId)
          if (err) sendError(ws, err)
          break
        }
        case 'remove_bot': {
          const err = room.removeBot(playerId, String(msg.botId || ''))
          if (err) sendError(ws, err)
          break
        }
        case 'start': {
          const err = room.startGame(playerId)
          if (err) sendError(ws, err)
          break
        }
        case 'play': {
          const err = room.playCards(
            playerId,
            Array.isArray(msg.cardIds) ? msg.cardIds : [],
            msg.chosenColor as UnoColor | undefined,
            msg.swapTargetId as string | undefined
          )
          if (err) sendError(ws, err)
          break
        }
        case 'draw': {
          const err = room.drawCard(playerId)
          if (err) sendError(ws, err)
          break
        }
        case 'uno': {
          const err = room.callUno(playerId)
          if (err) sendError(ws, err)
          break
        }
        case 'counter_uno': {
          const err = room.counterUno(playerId, msg.targetId)
          if (err) sendError(ws, err)
          break
        }
        case 'reset': {
          const err = room.resetToLobby(playerId)
          if (err) sendError(ws, err)
          break
        }
        case 'chat': {
          room.addChatMessage(playerId, String(msg.text || ''))
          break
        }
        default:
          sendError(ws, `Action inconnue: ${msg.type}`)
      }
    },

    close(ws) {
      const data = ws.data as UnoWsData
      const roomId = data.params.roomId
      if (!roomId || !data.playerId) return
      const room = unoRoomManager.get(roomId)
      if (room) {
        room.detachSocket(data.playerId)
      }
    },
  })
