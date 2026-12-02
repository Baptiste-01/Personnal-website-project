import Elysia from 'elysia'
import { codenamesRoomManager, type Role, type Team } from './roomManager'

interface CodenamesWsData {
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

export const codenamesRoutes = new Elysia()
  .get('/api/codenames/rooms', () => {
    return codenamesRoomManager.listSummaries()
  })
  .post('/api/codenames/rooms', ({ body }) => {
    const parsed = (body ?? {}) as { name?: string }
    const room = codenamesRoomManager.createRoom(parsed.name)
    return room.getSummary()
  })
  .get('/api/codenames/rooms/:id', ({ params, set }) => {
    const room = codenamesRoomManager.get(params.id)
    if (!room) {
      set.status = 404
      return { error: 'Table Codenames introuvable.' }
    }
    return room.getSummary()
  })
  .delete('/api/codenames/rooms/:id', ({ params, set }) => {
    const deleted = codenamesRoomManager.deleteRoom(params.id)
    if (!deleted) {
      set.status = 404
      return { error: 'Table Codenames introuvable.' }
    }
    return { ok: true }
  })
  .ws('/ws/codenames/:roomId', {
    open(ws) {
      const data = ws.data as CodenamesWsData
      const roomId = data.params.roomId
      if (!roomId) return
      codenamesRoomManager.getOrCreate(roomId)
      if (data.query?.playerId) {
        data.playerId = data.query.playerId
      }
    },

    message(ws, raw) {
      const data = ws.data as CodenamesWsData
      const roomId = data.params.roomId
      if (!roomId) return

      let msg: any
      try {
        msg = typeof raw === 'string' ? JSON.parse(raw) : raw
      } catch {
        return
      }

      const room = codenamesRoomManager.getOrCreate(roomId)

      if (msg.type === 'join') {
        const playerId = String(msg.playerId || data.playerId || '').trim()
        const playerName = String(msg.playerName || 'Agent').trim()
        const avatar = typeof msg.avatar === 'string' ? msg.avatar : null
        const isAdmin = Boolean(msg.isAdmin)
        if (!playerId) return
        data.playerId = playerId
        room.joinPlayer(playerId, playerName, ws, avatar, isAdmin)
        return
      }

      const playerId = data.playerId || String(msg.playerId || '').trim()
      if (!playerId) {
        sendError(ws, 'Joueur non authentifié dans ce salon.')
        return
      }

      switch (msg.type) {
        case 'set_team_role': {
          const team = (msg.team === 'red' || msg.team === 'blue' ? msg.team : null) as Team | null
          const role = (msg.role === 'spymaster' || msg.role === 'operative' ? msg.role : null) as Role | null
          const res = room.setTeamRole(playerId, team, role)
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'randomize_teams': {
          const res = room.randomizeTeams(playerId)
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'update_settings': {
          const res = room.updateSettings(playerId, msg.settings ?? {})
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'start_game': {
          const res = room.startGame(playerId)
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'submit_clue': {
          const res = room.submitClue(
            playerId,
            String(msg.word || ''),
            Number(msg.count)
          )
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'guess_card': {
          const res = room.guessCard(playerId, Number(msg.cardIndex))
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'end_turn': {
          const res = room.endTurn(playerId)
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'reset_to_lobby': {
          const res = room.resetToLobby(playerId)
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'setup_admin_demo': {
          const res = room.setupAdminDemo(playerId)
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'admin_switch_role': {
          const team = (msg.team === 'blue' ? 'blue' : 'red') as Team
          const role = (msg.role === 'spymaster' ? 'spymaster' : 'operative') as Role
          const res = room.adminSwitchRole(playerId, team, role)
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'clear_bots': {
          const res = room.clearBots(playerId)
          if (!res.ok && res.error) sendError(ws, res.error)
          break
        }

        case 'chat': {
          room.sendChat(playerId, String(msg.message || ''))
          break
        }
      }
    },

    close(ws) {
      const data = ws.data as CodenamesWsData
      const roomId = data.params.roomId
      const playerId = data.playerId
      if (!roomId || !playerId) return
      const room = codenamesRoomManager.get(roomId)
      if (room) {
        room.disconnectPlayer(playerId)
      }
    },
  })
