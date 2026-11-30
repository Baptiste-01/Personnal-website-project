import { useState, useEffect, useRef, useCallback } from 'react'
import type { PlayerSummary, Question, AskedQuestion, GameSettings, ChatMessage } from '../../../types'
import { soundManager } from '../../../utils/sound'
import { triggerVictoryConfetti, triggerStreakConfetti } from '../../../utils/confetti'
import { WS_URL } from '../../../utils/config'

export function getLocalPlayer(): { id: string; name: string; isAdmin: boolean; avatarUrl: string | null } {
  try {
    const raw = localStorage.getItem('auth_user')
    if (raw) {
      const u = JSON.parse(raw)
      const name = u.displayName || u.username || 'Vous'
      const id = u.id || `user_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`
      const avatarUrl = typeof u.avatarUrl === 'string' && u.avatarUrl.trim() ? u.avatarUrl.trim() : null
      return { id, name, isAdmin: Boolean(u.isAdmin), avatarUrl }
    }
  } catch {}

  let anonId = sessionStorage.getItem('sp_anon_id')
  if (!anonId) {
    anonId = `guest_${Math.random().toString(36).slice(2, 9)}`
    sessionStorage.setItem('sp_anon_id', anonId)
  }

  let anonName = sessionStorage.getItem('sp_anon_name')
  if (!anonName) {
    anonName = `Joueur ${Math.floor(100 + Math.random() * 900)}`
    sessionStorage.setItem('sp_anon_name', anonName)
  }

  return { id: anonId, name: anonName, isAdmin: false, avatarUrl: null }
}

export type RoomStatus = 'waiting' | 'starting' | 'playing' | 'reveal' | 'finished'

export interface UseArenaSocketOptions {
  arenaId?: string
  initialSettings?: Partial<GameSettings>
  onGameStarted?: () => void
  onGameRestarted?: () => void
}

export function useArenaSocket({
  arenaId,
  initialSettings,
  onGameStarted,
  onGameRestarted,
}: UseArenaSocketOptions) {
  const [connected, setConnected] = useState(false)
  const [selfId, setSelfId] = useState<string>(() => getLocalPlayer().id)
  const [selfName, setSelfName] = useState<string>(() => getLocalPlayer().name)
  const [isAdmin, setIsAdmin] = useState<boolean>(() => getLocalPlayer().isAdmin)
  const [isHost, setIsHost] = useState(false)
  const [players, setPlayers] = useState<PlayerSummary[]>([])
  const [roomStatus, setRoomStatus] = useState<RoomStatus>('waiting')
  const [settings, setSettings] = useState<GameSettings | null>(null)
  const [mutedQuestions, setMutedQuestions] = useState<string[]>([])
  const [verifiedQuestions, setVerifiedQuestions] = useState<string[]>([])
  const [askedQuestions, setAskedQuestions] = useState<AskedQuestion[]>([])

  // Game state
  const [currentRound, setCurrentRound] = useState(0)
  const [totalRounds, setTotalRounds] = useState(10)
  const [isInfinite, setIsInfinite] = useState(false)
  const [timeLeft, setTimeLeft] = useState(20)
  const [roundMaxTime, setRoundMaxTime] = useState(20)
  const [isSpeedrun, setIsSpeedrun] = useState(false)
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null)
  const [revealedAnswer, setRevealedAnswer] = useState<string | null>(null)
  const [acceptedAnswers, setAcceptedAnswers] = useState<string[]>([])
  const [answerFeedback, setAnswerFeedback] = useState<'none' | 'correct' | 'wrong'>('none')
  const [lastEarnedPoints, setLastEarnedPoints] = useState<number>(0)
  const [wasFirstAnswerer, setWasFirstAnswerer] = useState<boolean>(false)
  const [leaderboard, setLeaderboard] = useState<PlayerSummary[]>([])
  const [podium, setPodium] = useState<PlayerSummary[]>([])
  const [winner, setWinner] = useState<PlayerSummary | null>(null)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [roomError, setRoomError] = useState<string | null>(null)

  const socketRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<any>(null)
  const onGameStartedRef = useRef(onGameStarted)
  const onGameRestartedRef = useRef(onGameRestarted)
  const roundDeadlineRef = useRef<number | null>(null)

  useEffect(() => {
    onGameStartedRef.current = onGameStarted
    onGameRestartedRef.current = onGameRestarted
  }, [onGameStarted, onGameRestarted])

  // Connect to Elysia WebSocket
  useEffect(() => {
    if (!arenaId) return

    let isUnmounted = false
    const player = getLocalPlayer()
    setSelfId(player.id)
    setSelfName(player.name)
    setIsAdmin(player.isAdmin)

    const wsUrl = `${WS_URL}/ws/arena/${arenaId}?playerId=${encodeURIComponent(player.id)}&playerName=${encodeURIComponent(player.name)}`

    function connect() {
      if (isUnmounted) return

      const ws = new WebSocket(wsUrl)
      socketRef.current = ws

      ws.onopen = () => {
        if (isUnmounted) {
          ws.close()
          return
        }
        setConnected(true)

        // Send join payload
        const joinMsg = {
          type: 'join',
          playerId: player.id,
          playerName: player.name,
          avatarUrl: player.avatarUrl,
          settings: initialSettings,
        }
        ws.send(JSON.stringify(joinMsg))
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          handleMessage(msg)
        } catch {
          // ignore invalid messages
        }
      }

      ws.onclose = () => {
        if (isUnmounted) return
        setConnected(false)
        // Auto-reconnect attempt
        reconnectTimeoutRef.current = setTimeout(connect, 2000)
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connect()

    return () => {
      isUnmounted = true
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (socketRef.current) {
        socketRef.current.close()
      }
    }
  }, [arenaId])

  const handleMessage = useCallback((msg: any) => {
    if (!msg || typeof msg !== 'object') return

    switch (msg.type) {
      case 'room_state': {
        const room = msg.room
        if (msg.selfId) setSelfId(msg.selfId)
        if (typeof msg.isHost === 'boolean') setIsHost(msg.isHost)
        if (room) {
          setRoomStatus(room.status)
          if (room.settings) setSettings(room.settings)
          if (Array.isArray(room.players)) setPlayers(room.players)
          if (typeof room.currentRound === 'number') setCurrentRound(room.currentRound)
          if (typeof room.totalRounds === 'number') setTotalRounds(room.totalRounds)
          if (typeof room.isInfinite === 'boolean') setIsInfinite(room.isInfinite)
          if (typeof room.timeLeft === 'number') {
            setTimeLeft(room.timeLeft)
            if (room.status === 'playing') {
              roundDeadlineRef.current = Date.now() + room.timeLeft * 1000
            }
          }
          if (typeof room.timePerRound === 'number') setRoundMaxTime(room.timePerRound)
          if (typeof room.isSpeedrun === 'boolean') setIsSpeedrun(room.isSpeedrun)
          if (room.question && room.question.text) setCurrentQuestion(room.question)
          if (room.revealedAnswer) setRevealedAnswer(room.revealedAnswer)
          if (Array.isArray(room.askedQuestions)) setAskedQuestions(room.askedQuestions)
          if (Array.isArray(room.chatMessages)) setChatMessages(room.chatMessages)
        }
        break
      }

      case 'player_status_change': {
        if (Array.isArray(msg.players)) {
          setPlayers(msg.players)
        }
        break
      }

      case 'player_joined': {
        if (Array.isArray(msg.players)) {
          setPlayers(msg.players)
        }
        break
      }

      case 'player_left': {
        if (Array.isArray(msg.players)) {
          setPlayers(msg.players)
        }
        if (msg.newHostId) {
          const currentId = getLocalPlayer().id
          setIsHost(msg.newHostId === currentId)
        }
        break
      }

      case 'player_ready': {
        if (Array.isArray(msg.players)) {
          setPlayers(msg.players)
        }
        break
      }

      case 'settings_updated': {
        setRoomError(null)
        if (msg.settings) {
          setSettings(msg.settings)
        }
        break
      }

      case 'room_error': {
        if (typeof msg.message === 'string') {
          setRoomError(msg.message)
        }
        break
      }

      case 'game_started': {
        setRoomError(null)
        setRoomStatus('playing')
        setAnswerFeedback('none')
        setRevealedAnswer(null)
        setAcceptedAnswers([])
        setLastEarnedPoints(0)
        setWasFirstAnswerer(false)
        setLeaderboard([])
        setPodium([])
        setWinner(null)
        setAskedQuestions([])
        soundManager.playClick()
        if (onGameStartedRef.current) {
          onGameStartedRef.current()
        }
        break
      }

      case 'new_round': {
        setRoomStatus('playing')
        setCurrentRound(msg.round)
        if (typeof msg.totalRounds === 'number') setTotalRounds(msg.totalRounds)
        if (typeof msg.isInfinite === 'boolean') setIsInfinite(msg.isInfinite)
        if (typeof msg.timePerRound === 'number') {
          setTimeLeft(msg.timePerRound)
          setRoundMaxTime(msg.timePerRound)
          roundDeadlineRef.current = Date.now() + msg.timePerRound * 1000
        }
        setIsSpeedrun(Boolean(msg.isSpeedrun))
        if (msg.question) setCurrentQuestion(msg.question)
        if (typeof msg.nextImageUrl === 'string' && msg.nextImageUrl) {
          const preloadImg = new Image()
          preloadImg.src = msg.nextImageUrl
        }
        if (Array.isArray(msg.players)) setPlayers(msg.players)

        // Reset per-round states
        setAnswerFeedback('none')
        setRevealedAnswer(null)
        setAcceptedAnswers([])
        setLastEarnedPoints(0)
        setWasFirstAnswerer(false)
        break
      }

      case 'tick': {
        if (typeof msg.timeLeft === 'number') {
          setTimeLeft(msg.timeLeft)
          roundDeadlineRef.current = Date.now() + msg.timeLeft * 1000
          if (msg.timeLeft <= 5 && msg.timeLeft > 0) {
            soundManager.playWarning()
          }
        }
        break
      }

      case 'answer_result': {
        if (msg.isCorrect) {
          soundManager.playCorrect()
          setAnswerFeedback('correct')
          if (typeof msg.points === 'number') {
            setLastEarnedPoints(msg.points)
          }
          if (msg.isFirst) {
            setWasFirstAnswerer(true)
          }
          if (msg.streak && msg.streak >= 3) {
            triggerStreakConfetti()
          }
        } else {
          soundManager.playWrong()
          setAnswerFeedback('wrong')
          setTimeout(() => {
            setAnswerFeedback(prev => (prev === 'wrong' ? 'none' : prev))
          }, 600)
        }
        break
      }

      case 'player_answered': {
        // Update players list with the new score, streak & first answers count
        setPlayers(prev =>
          prev.map(p =>
            p.id === msg.playerId
              ? {
                  ...p,
                  score: msg.score,
                  streak: msg.streak,
                  bestStreak:
                    typeof msg.bestStreak === 'number'
                      ? msg.bestStreak
                      : Math.max(p.bestStreak, msg.streak),
                  firstAnswersCount:
                    typeof msg.firstAnswersCount === 'number'
                      ? msg.firstAnswersCount
                      : p.firstAnswersCount,
                  hasAnswered: true,
                  answeredCorrectly: msg.isCorrect,
                  answerTime: msg.answerTime ?? p.answerTime,
                }
              : p
          )
        )
        break
      }

      case 'round_end': {
        roundDeadlineRef.current = null
        setRoomStatus('reveal')
        if (msg.answer) setRevealedAnswer(msg.answer)
        if (Array.isArray(msg.acceptedAnswers)) setAcceptedAnswers(msg.acceptedAnswers)
        if (Array.isArray(msg.players)) setPlayers(msg.players)
        break
      }

      case 'game_over': {
        roundDeadlineRef.current = null
        setRoomStatus('finished')
        soundManager.playVictory()
        triggerVictoryConfetti()

        if (Array.isArray(msg.leaderboard)) setLeaderboard(msg.leaderboard)
        if (Array.isArray(msg.podium)) setPodium(msg.podium)
        if (msg.winner) setWinner(msg.winner)
        if (Array.isArray(msg.askedQuestions)) setAskedQuestions(msg.askedQuestions)
        break
      }

      case 'game_restarted': {
        roundDeadlineRef.current = null
        setRoomStatus('waiting')
        setAnswerFeedback('none')
        setRevealedAnswer(null)
        setWasFirstAnswerer(false)
        setLeaderboard([])
        setPodium([])
        setWinner(null)
        setAskedQuestions([])
        if (msg.room && Array.isArray(msg.room.players)) {
          setPlayers(msg.room.players)
        }
        if (onGameRestartedRef.current) {
          onGameRestartedRef.current()
        }
        break
      }

      case 'chat_message': {
        setChatMessages(prev => {
          if (prev.some(m => m.id === msg.id)) return prev
          return [...prev.slice(-49), msg]
        })
        break
      }

      case 'question_muted': {
        const qId = String(msg.questionId)
        setMutedQuestions(prev => (prev.includes(qId) ? prev : [...prev, qId]))
        setVerifiedQuestions(prev => prev.filter(id => id !== qId))
        setCurrentQuestion(prev => (prev && String(prev.id) === qId ? { ...prev, isMuted: true, isVerified: false } : prev))
        setAskedQuestions(prev =>
          prev.map(q => (String(q.id) === qId ? { ...q, isMuted: true, isVerified: false } : q))
        )
        break
      }

      case 'question_verified': {
        const qId = String(msg.questionId)
        setVerifiedQuestions(prev => (prev.includes(qId) ? prev : [...prev, qId]))
        setMutedQuestions(prev => prev.filter(id => id !== qId))
        setCurrentQuestion(prev => (prev && String(prev.id) === qId ? { ...prev, isMuted: false, isVerified: true } : prev))
        setAskedQuestions(prev =>
          prev.map(q => (String(q.id) === qId ? { ...q, isMuted: false, isVerified: true } : q))
        )
        break
      }
    }
  }, [])

  // Send actions
  const send = useCallback((payload: Record<string, unknown>) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(payload))
    }
  }, [])

  const sendReady = useCallback(
    (isReady?: boolean) => {
      send({ type: 'toggle_ready', isReady })
    },
    [send]
  )

  const updateSettings = useCallback(
    (newSettings: Partial<GameSettings>) => {
      send({ type: 'update_settings', settings: newSettings })
    },
    [send]
  )

  const startGame = useCallback(
    (customSettings?: Partial<GameSettings>) => {
      send({ type: 'start_game', settings: customSettings })
    },
    [send]
  )

  const submitAnswer = useCallback(
    (answer: string) => {
      send({ type: 'submit_answer', answer })
    },
    [send]
  )

  const restartGame = useCallback(() => {
    send({ type: 'restart_game' })
  }, [send])

  const sendChatMessage = useCallback(
    (text: string) => {
      send({ type: 'chat_message', text })
    },
    [send]
  )

  const requestCurrentRound = useCallback(() => {
    send({ type: 'request_current_round' })
  }, [send])

  const muteQuestion = useCallback(
    (questionId: string | number, reason?: string) => {
      send({ type: 'admin_mute_question', questionId: String(questionId), reason })
    },
    [send]
  )

  const verifyQuestion = useCallback(
    (questionId: string | number) => {
      send({ type: 'admin_verify_question', questionId: String(questionId) })
    },
    [send]
  )

  const leaveArena = useCallback(() => {
    try {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(
          JSON.stringify({
            type: 'leave',
            playerId: selfId,
          })
        )
      }
    } catch {}
  }, [send, selfId])

  // Recovery: if room is in progress but client missed the question packet, request it
  useEffect(() => {
    if (connected && (roomStatus === 'playing' || roomStatus === 'reveal') && !currentQuestion) {
      const timer = setTimeout(() => {
        requestCurrentRound()
      }, 800)
      return () => clearTimeout(timer)
    }
  }, [connected, roomStatus, currentQuestion, requestCurrentRound])

  // Resilient Client-Side Countdown Timer: Interpolates smoothly between server ticks
  useEffect(() => {
    if (roomStatus !== 'playing') {
      roundDeadlineRef.current = null
      return
    }

    const interval = setInterval(() => {
      if (roundDeadlineRef.current) {
        const remaining = Math.max(0, Math.ceil((roundDeadlineRef.current - Date.now()) / 1000))
        setTimeLeft(prev => (prev !== remaining ? remaining : prev))
      }
    }, 250)

    return () => clearInterval(interval)
  }, [roomStatus])

  // Watchdog Recovery: If local timer reaches 0 but no round_end received after grace period, sync state
  useEffect(() => {
    if (connected && roomStatus === 'playing' && timeLeft === 0) {
      const graceTimeout = setTimeout(() => {
        if (roomStatus === 'playing' && timeLeft === 0) {
          requestCurrentRound()
        }
      }, 1500)
      return () => clearTimeout(graceTimeout)
    }
  }, [connected, roomStatus, timeLeft, requestCurrentRound])

  // Periodic heartbeat (ping) to prevent proxy idle disconnection (Render / Cloudflare / Nginx)
  useEffect(() => {
    if (!connected) return
    const pingInterval = setInterval(() => {
      send({ type: 'ping' })
    }, 15000)
    return () => clearInterval(pingInterval)
  }, [connected, send])

  const myPlayer = players.find(p => p.id === selfId)

  return {
    connected,
    selfId,
    selfName,
    isAdmin,
    isHost,
    myPlayer,
    players,
    roomStatus,
    settings,
    currentRound,
    totalRounds,
    isInfinite,
    timeLeft,
    roundMaxTime,
    isSpeedrun,
    currentQuestion,
    mutedQuestions,
    verifiedQuestions,
    askedQuestions,
    revealedAnswer,
    acceptedAnswers,
    answerFeedback,
    lastEarnedPoints,
    wasFirstAnswerer,
    leaderboard,
    podium,
    winner,
    chatMessages,
    roomError,
    actions: {
      sendReady,
      updateSettings,
      startGame,
      submitAnswer,
      restartGame,
      sendChatMessage,
      requestCurrentRound,
      muteQuestion,
      verifyQuestion,
      leaveArena,
    },
  }
}

