import { useEffect, useRef, useState, useCallback } from 'react'
import { WS_URL } from '../../../utils/config'
import { getLocalPlayer } from '../../speedsmik'
import type { UnoChatMessage, UnoColor, UnoRoomState, UnoRules } from '../types'

export function useUnoSocket(roomId: string | undefined) {
  const [room, setRoom] = useState<UnoRoomState | null>(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<UnoChatMessage[]>([])

  const wsRef = useRef<WebSocket | null>(null)
  const playerRef = useRef(getLocalPlayer())

  useEffect(() => {
    if (!roomId) return
    let closedByUser = false
    let reconnectTimer: number | null = null

    const connect = () => {
      const player = getLocalPlayer()
      playerRef.current = player
      const url = `${WS_URL}/ws/uno/${roomId}?playerId=${encodeURIComponent(player.id)}&playerName=${encodeURIComponent(player.name)}`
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
          } else if (msg.type === 'chat' && msg.message) {
            setChatMessages(prev => [...prev.slice(-49), msg.message])
          } else if (msg.type === 'error' && msg.message) {
            setError(msg.message)
          }
        } catch {
          // Ignore malformed JSON
        }
      }

      ws.onclose = () => {
        setConnected(false)
        if (!closedByUser) {
          reconnectTimer = window.setTimeout(connect, 2000)
        }
      }
    }

    connect()

    return () => {
      closedByUser = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      wsRef.current?.close()
    }
  }, [roomId])

  const send = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          ...payload,
          playerId: playerRef.current.id,
        })
      )
    }
  }, [])

  const updateRules = useCallback(
    (rules: Partial<UnoRules>) => send({ type: 'update_rules', rules }),
    [send]
  )

  const startGame = useCallback(() => send({ type: 'start' }), [send])

  const playCards = useCallback(
    (cardIds: string[], chosenColor?: UnoColor, swapTargetId?: string) =>
      send({ type: 'play', cardIds, chosenColor, swapTargetId }),
    [send]
  )

  const drawCard = useCallback(() => send({ type: 'draw' }), [send])
  const callUno = useCallback(() => send({ type: 'uno' }), [send])
  const counterUno = useCallback(
    (targetId: string) => send({ type: 'counter_uno', targetId }),
    [send]
  )
  const resetToLobby = useCallback(() => send({ type: 'reset' }), [send])
  const addBot = useCallback(() => send({ type: 'add_bot' }), [send])
  const removeBot = useCallback((botId: string) => send({ type: 'remove_bot', botId }), [send])
  const sendChat = useCallback((text: string) => send({ type: 'chat', text }), [send])
  const clearError = useCallback(() => setError(null), [])

  return {
    room,
    connected,
    error,
    clearError,
    chatMessages,
    myPlayerId: playerRef.current.id,
    updateRules,
    startGame,
    playCards,
    drawCard,
    callUno,
    counterUno,
    resetToLobby,
    addBot,
    removeBot,
    sendChat,
  }
}
