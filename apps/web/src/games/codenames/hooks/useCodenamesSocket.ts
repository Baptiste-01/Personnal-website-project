import { useEffect, useRef, useState, useCallback } from 'react'
import { WS_URL } from '../../../utils/config'
import { getLocalPlayer } from '../../speedsmik'
import type {
  CodenamesChatMessage,
  CodenamesRoomState,
  CodenamesSettings,
  Role,
  Team,
} from '../types'

export function useCodenamesSocket(roomId: string | undefined) {
  const [room, setRoom] = useState<CodenamesRoomState | null>(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<CodenamesChatMessage[]>([])

  const wsRef = useRef<WebSocket | null>(null)
  const playerRef = useRef(getLocalPlayer())

  useEffect(() => {
    if (!roomId) return
    let closedByUser = false
    let reconnectTimer: number | null = null

    const connect = () => {
      const player = getLocalPlayer()
      playerRef.current = player
      const url = `${WS_URL}/ws/codenames/${roomId}?playerId=${encodeURIComponent(player.id)}&playerName=${encodeURIComponent(player.name)}`
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        setConnected(true)
        setError(null)
        ws.send(
          JSON.stringify({
            type: 'join',
            playerId: player.id,
            playerName: player.name,
            avatar: player.avatarUrl ?? null,
            isAdmin: Boolean(player.isAdmin),
          })
        )
      }

      ws.onmessage = evt => {
        try {
          const msg = JSON.parse(evt.data)
          if (msg.type === 'state' && msg.room) {
            setRoom(msg.room)
          } else if (msg.type === 'error' && msg.message) {
            setError(msg.message)
          } else if (msg.type === 'chat') {
            setChatMessages(prev => [
              ...prev.slice(-60),
              {
                id: `${msg.timestamp}-${Math.random().toString(36).slice(2, 6)}`,
                playerId: msg.playerId,
                playerName: msg.playerName,
                team: msg.team ?? null,
                role: msg.role ?? null,
                text: msg.text,
                timestamp: msg.timestamp,
              },
            ])
          }
        } catch {
          // Ignore malformed packet
        }
      }

      ws.onclose = () => {
        setConnected(false)
        if (!closedByUser) {
          reconnectTimer = window.setTimeout(connect, 2000)
        }
      }

      ws.onerror = () => {
        setConnected(false)
      }
    }

    connect()

    return () => {
      closedByUser = true
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [roomId])

  const send = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          playerId: playerRef.current.id,
          ...payload,
        })
      )
    }
  }, [])

  const setTeamRole = useCallback(
    (team: Team | null, role: Role | null) => {
      setError(null)
      send({ type: 'set_team_role', team, role })
    },
    [send]
  )

  const randomizeTeams = useCallback(() => {
    setError(null)
    send({ type: 'randomize_teams' })
  }, [send])

  const updateSettings = useCallback(
    (settings: Partial<CodenamesSettings>) => {
      setError(null)
      send({ type: 'update_settings', settings })
    },
    [send]
  )

  const startGame = useCallback(() => {
    setError(null)
    send({ type: 'start_game' })
  }, [send])

  const submitClue = useCallback(
    (word: string, count: number) => {
      setError(null)
      send({ type: 'submit_clue', word, count })
    },
    [send]
  )

  const guessCard = useCallback(
    (cardIndex: number) => {
      setError(null)
      send({ type: 'guess_card', cardIndex })
    },
    [send]
  )

  const endTurn = useCallback(() => {
    setError(null)
    send({ type: 'end_turn' })
  }, [send])

  const resetToLobby = useCallback(() => {
    setError(null)
    send({ type: 'reset_to_lobby' })
  }, [send])

  const setupAdminDemo = useCallback(() => {
    setError(null)
    send({ type: 'setup_admin_demo' })
  }, [send])

  const adminSwitchRole = useCallback(
    (team: Team, role: Role) => {
      setError(null)
      send({ type: 'admin_switch_role', team, role })
    },
    [send]
  )

  const clearBots = useCallback(() => {
    setError(null)
    send({ type: 'clear_bots' })
  }, [send])

  const sendChat = useCallback(
    (message: string) => {
      if (!message.trim()) return
      send({ type: 'chat', message })
    },
    [send]
  )

  const clearError = useCallback(() => setError(null), [])

  return {
    room,
    connected,
    error,
    clearError,
    chatMessages,
    localPlayer: playerRef.current,
    setTeamRole,
    randomizeTeams,
    updateSettings,
    startGame,
    submitClue,
    guessCard,
    endTurn,
    resetToLobby,
    setupAdminDemo,
    adminSwitchRole,
    clearBots,
    sendChat,
  }
}
