import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useUnoSocket } from '../../hooks/useUnoSocket'
import type { UnoCard, UnoColor, UnoRules } from '../../types'
import {
  drawCardSound,
  playCardSound,
  specialCardSound,
  unoSound,
  winSound,
} from '../../utils/sounds'
import '../../Uno.css'

const COLOR_LABELS: Record<UnoColor, string> = {
  red: 'Rouge',
  blue: 'Bleu',
  green: 'Vert',
  yellow: 'Jaune',
}

const COLOR_HEX: Record<UnoColor, string> = {
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#eab308',
}

function formatCardSymbol(value: UnoCard['value']): string {
  switch (value) {
    case 'skip':
      return '⊘'
    case 'reverse':
      return '⇄'
    case 'draw2':
      return '+2'
    case 'wild':
      return '★'
    case 'wild4':
      return '+4'
    default:
      return value
  }
}

function isCardPlayableClient(
  card: UnoCard,
  topCard: UnoCard | null,
  activeColor: UnoColor,
  pendingDrawCount: number,
  rules: UnoRules
): boolean {
  if (!topCard) return false
  if (pendingDrawCount > 0) {
    if (topCard.value === 'draw2') {
      if (card.value === 'draw2' && rules.stackDraw2OnDraw2) return true
      if (card.value === 'wild4' && rules.stackDraw4OnDraw2) return true
      return false
    }
    if (topCard.value === 'wild4') {
      if (card.value === 'wild4' && rules.stackDraw4OnDraw4) return true
      if (card.value === 'draw2' && rules.stackDraw2OnDraw4) return true
      return false
    }
    return false
  }
  if (card.color === 'wild') return true
  if (card.color === activeColor) return true
  if (card.value === topCard.value) return true
  return false
}

const SPECIAL_LABELS: Partial<Record<UnoCard['value'], string>> = {
  skip: '⊘ TOUR PASSÉ !',
  reverse: '⇄ SENS INVERSÉ !',
  draw2: '+2 CARTES !',
  wild: '★ JOKER !',
  wild4: '+4 CARTES !',
}

const RULE_ITEMS: { key: keyof Omit<UnoRules, 'initialCards'>; label: string; desc: string }[] = [
  { key: 'stackDraw2OnDraw2', label: '+2 sur +2', desc: 'Cumuler un +2 sur un +2' },
  { key: 'stackDraw2OnDraw4', label: '+2 sur +4', desc: 'Répondre à un +4 avec un +2' },
  { key: 'stackDraw4OnDraw4', label: '+4 sur +4', desc: 'Cumuler un +4 sur un +4' },
  { key: 'stackDraw4OnDraw2', label: '+4 sur +2', desc: 'Répondre à un +2 avec un +4' },
  { key: 'jumpIn', label: 'À la volée', desc: 'Jouer hors tour avec une carte identique' },
  { key: 'playDuplicates', label: 'Poser des doublons', desc: 'Jouer plusieurs cartes de même valeur en 1 tour' },
  { key: 'drawUntilPlayable', label: 'Pioche infinie', desc: 'Piocher jusqu’à obtenir une carte jouable' },
  { key: 'sevenZeroSwap', label: 'Règle du 7 & 0', desc: '7 = échanger sa main, 0 = rotation des mains' },
  { key: 'allowUnoCounter', label: 'Contre-UNO', desc: '+2 cartes si oubli de crier UNO' },
]

export default function UnoRoom() {
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const {
    room,
    connected,
    error,
    clearError,
    chatMessages,
    myPlayerId,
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
  } = useUnoSocket(roomId)

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [pendingWildIds, setPendingWildIds] = useState<string[] | null>(null)
  const [pendingSwapIds, setPendingSwapIds] = useState<string[] | null>(null)
  const [chatInput, setChatInput] = useState('')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [specialBanner, setSpecialBanner] = useState<{ id: string; text: string } | null>(null)
  const [reverseTornadoId, setReverseTornadoId] = useState<string | null>(null)
  const [skippedPlayerId, setSkippedPlayerId] = useState<string | null>(null)
  const [drawAnimKey, setDrawAnimKey] = useState<number>(0)

  const prevTopCardIdRef = useRef<string | null>(null)
  const prevDeckCountRef = useRef<number | null>(null)
  const prevPhaseRef = useRef<string | null>(null)

  useEffect(() => {
    if (!room) return
    const topId = room.topCard?.id ?? null
    if (prevTopCardIdRef.current && topId && prevTopCardIdRef.current !== topId && room.topCard) {
      if (room.topCard.value === 'reverse') {
        setReverseTornadoId(topId)
        if (soundEnabled) specialCardSound()
      } else if (room.topCard.value === 'skip') {
        const curIdx = room.players.findIndex(p => p.id === room.currentTurnPlayerId)
        if (curIdx !== -1 && room.players.length > 0) {
          const skippedIdx = (((curIdx - room.direction) % room.players.length) + room.players.length) % room.players.length
          setSkippedPlayerId(room.players[skippedIdx]?.id ?? null)
        }
        if (soundEnabled) specialCardSound()
      } else {
        const specialText = SPECIAL_LABELS[room.topCard.value]
        if (specialText) {
          setSpecialBanner({ id: topId, text: specialText })
          if (soundEnabled) specialCardSound()
        } else {
          if (soundEnabled) playCardSound()
        }
      }
    } else if (
      prevDeckCountRef.current !== null &&
      room.deckCount < prevDeckCountRef.current &&
      room.phase === 'playing'
    ) {
      setDrawAnimKey(k => k + 1)
      if (soundEnabled) drawCardSound()
    }

    if (prevPhaseRef.current !== 'ended' && room.phase === 'ended') {
      if (soundEnabled) winSound()
    }

    prevTopCardIdRef.current = topId
    prevDeckCountRef.current = room.deckCount
    prevPhaseRef.current = room.phase
  }, [room, soundEnabled])

  if (!room) {
    return (
      <div className="uno-page">
        <p>Connexion à la table UNO...</p>
      </div>
    )
  }

  const isHost = room.hostId === myPlayerId
  const isMyTurn = room.phase === 'playing' && room.currentTurnPlayerId === myPlayerId
  const me = room.players.find(p => p.id === myPlayerId)
  const canPlayAnyCard = room.myHand.some(c =>
    isCardPlayableClient(c, room.topCard, room.activeColor, room.pendingDrawCount, room.rules)
  )
  const showUnoButton =
    Boolean(me) &&
    !me?.calledUno &&
    ((me?.cardCount === 2 && isMyTurn && canPlayAnyCard) || me?.cardCount === 1)

  const submitPlay = (cardIds: string[], chosenColor?: UnoColor, swapTargetId?: string) => {
    const cards = room.myHand.filter(c => cardIds.includes(c.id))
    const last = cards[cards.length - 1]
    if (!last) return

    if (last.color === 'wild' && !chosenColor) {
      setPendingWildIds(cardIds)
      return
    }
    if (room.rules.sevenZeroSwap && last.value === '7' && !swapTargetId && room.players.length > 1) {
      setPendingSwapIds(cardIds)
      return
    }

    playCards(cardIds, chosenColor, swapTargetId)
    setSelectedIds([])
    setPendingWildIds(null)
    setPendingSwapIds(null)
  }

  const handleCardClick = (card: UnoCard) => {
    if (room.phase !== 'playing') return
    if (room.rules.playDuplicates) {
      setSelectedIds(prev =>
        prev.includes(card.id) ? prev.filter(id => id !== card.id) : [...prev, card.id]
      )
    } else {
      submitPlay([card.id])
    }
  }

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim()) return
    sendChat(chatInput)
    setChatInput('')
  }

  return (
    <div className="uno-page">
      <div className="uno-header">
        <div>
          <h1 className="uno-title">
            🃏 {room.name}
            <span className="uno-badge">{connected ? 'En ligne' : 'Reconnexion...'}</span>
          </h1>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            className="uno-btn"
            onClick={() => setSoundEnabled(s => !s)}
            title={soundEnabled ? 'Couper le son' : 'Activer le son'}
          >
            {soundEnabled ? '🔊 Son' : '🔇 Muet'}
          </button>
          {isHost && room.phase !== 'lobby' && (
            <button className="uno-btn" onClick={resetToLobby}>
              Retour au salon
            </button>
          )}
          <button className="uno-btn" onClick={() => navigate('/uno')}>
            Quitter la table
          </button>
        </div>
      </div>

      {error && (
        <div className="uno-error-banner">
          <span>{error}</span>
          <button className="uno-btn" onClick={clearError} style={{ padding: '0.25rem 0.6rem' }}>
            OK
          </button>
        </div>
      )}

      <div className="uno-grid">
        <div>
          {/* Players bar */}
          <div className="uno-players-bar">
            {room.players.map(p => (
              <div
                key={p.id}
                className={`uno-player-chip ${
                  room.currentTurnPlayerId === p.id ? 'active' : ''
                }`}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    {p.isBot ? '🤖 ' : ''}{p.name} {p.isHost ? '👑' : ''} {p.id === myPlayerId ? '(Vous)' : ''}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                    {room.phase === 'lobby' ? (p.connected ? 'Prêt' : 'Hors ligne') : `${p.cardCount} carte(s)`}
                    {p.calledUno && p.cardCount === 1 ? ' • 🔥 UNO!' : ''}
                  </div>
                </div>
                {isHost && room.phase === 'lobby' && p.isBot && (
                  <button
                    className="uno-btn"
                    style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                    onClick={() => removeBot(p.id)}
                    title="Retirer ce bot"
                  >
                    ×
                  </button>
                )}
                {room.phase === 'playing' &&
                  room.rules.allowUnoCounter &&
                  p.unoVulnerable &&
                  p.id !== myPlayerId && (
                    <button
                      className="uno-btn uno-btn-primary"
                      style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                      onClick={() => counterUno(p.id)}
                    >
                      Contre-UNO !
                    </button>
                  )}
              </div>
            ))}
          </div>

          {/* LOBBY PHASE */}
          {room.phase === 'lobby' && (
            <div className="uno-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Règles personnalisées</h2>
                {isHost ? (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      className="uno-btn"
                      onClick={addBot}
                      disabled={room.players.length >= 10}
                    >
                      + Ajouter un bot
                    </button>
                    <button
                      className="uno-btn uno-btn-primary"
                      onClick={startGame}
                      disabled={room.players.length < 2}
                    >
                      Lancer la partie ({room.players.length}/10)
                    </button>
                  </div>
                ) : (
                  <span style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
                    En attente de l’hôte pour démarrer...
                  </span>
                )}
              </div>

              <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <label style={{ fontSize: '0.9rem', color: '#cbd5e1' }}>
                  Cartes de départ : <strong>{room.rules.initialCards}</strong>
                </label>
                {isHost && (
                  <input
                    type="range"
                    min={5}
                    max={10}
                    value={room.rules.initialCards}
                    onChange={e => updateRules({ initialCards: Number(e.target.value) })}
                  />
                )}
              </div>

              <div className="uno-rules-grid">
                {RULE_ITEMS.map(item => (
                  <label key={item.key} className="uno-rule-toggle">
                    <input
                      type="checkbox"
                      checked={Boolean(room.rules[item.key])}
                      disabled={!isHost}
                      onChange={e => updateRules({ [item.key]: e.target.checked })}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{item.label}</div>
                      <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{item.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* PLAYING / ENDED PHASE */}
          {room.phase !== 'lobby' && (
            <>
              <div className="uno-table-center">
                {room.phase === 'ended' ? (
                  <div style={{ textAlign: 'center' }}>
                    <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fbbf24' }}>
                      🏆 {room.winnerName} remporte la partie !
                    </h2>
                    {isHost && (
                      <button
                        className="uno-btn uno-btn-primary"
                        style={{ marginTop: '1rem' }}
                        onClick={resetToLobby}
                      >
                        Rejouer (Retour au salon)
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Opponents around the table with face-down cards */}
                    <div className="uno-opponents-ring">
                      {room.players
                        .filter(p => p.id !== myPlayerId)
                        .map(p => {
                          const visibleCards = Math.min(p.cardCount, 10)
                          const extraCards = p.cardCount - visibleCards
                          return (
                            <div
                              key={p.id}
                              className={`uno-opponent-seat ${
                                room.currentTurnPlayerId === p.id ? 'active' : ''
                              }`}
                            >
                              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                                {p.isBot ? '🤖 ' : ''}
                                {p.name}
                                {p.calledUno && p.cardCount === 1 ? ' 🔥' : ''}
                              </div>
                              <div className="uno-mini-hand" title={`${p.cardCount} carte(s)`}>
                                {Array.from({ length: visibleCards }).map((_, idx) => (
                                  <div key={idx} className="uno-mini-card-back" />
                                ))}
                                {extraCards > 0 && (
                                  <span style={{ fontSize: '0.75rem', marginLeft: '6px', color: '#cbd5e1', fontWeight: 700 }}>
                                    +{extraCards}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                                {p.cardCount} carte{p.cardCount > 1 ? 's' : ''}
                              </div>
                              {skippedPlayerId === p.id && (
                                <div key={`${room.topCard?.id}-skip`} className="uno-skipped-badge">
                                  🚫
                                </div>
                              )}
                            </div>
                          )
                        })}
                    </div>

                    <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <span>
                        Couleur active :{' '}
                        <span
                          className="uno-color-dot"
                          style={{ background: COLOR_HEX[room.activeColor] }}
                        />{' '}
                        <strong>{COLOR_LABELS[room.activeColor]}</strong>
                      </span>
                      <span>Sens : {room.direction === 1 ? '↻ Horaire' : '↺ Anti-horaire'}</span>
                      {room.pendingDrawCount > 0 && (
                        <span style={{ color: '#f87171', fontWeight: 800 }}>
                          Pénalité en cours : +{room.pendingDrawCount}
                        </span>
                      )}
                    </div>

                    <div className="uno-piles" style={{ position: 'relative' }}>
                      {specialBanner && (
                        <div key={specialBanner.id} className="uno-special-banner">
                          {specialBanner.text}
                        </div>
                      )}
                      {reverseTornadoId && (
                        <div key={reverseTornadoId} className="uno-reverse-tornado">
                          <span>🔄</span>
                          <span>🌪️</span>
                        </div>
                      )}
                      {/* Stacked Deck */}
                      <div style={{ textAlign: 'center' }}>
                        <div className="uno-deck-stack">
                          <div className="uno-deck-layer" style={{ transform: 'translate(-4px, -4px)' }} />
                          <div className="uno-deck-layer" style={{ transform: 'translate(-2px, -2px)' }} />
                          <div
                            className="uno-card uno-card-back"
                            style={{ position: 'relative' }}
                            onClick={() => isMyTurn && drawCard()}
                            title={isMyTurn ? 'Piocher une carte' : 'Attendez votre tour'}
                          >
                            <span style={{ fontSize: '0.95rem', letterSpacing: '0.05em' }}>UNO</span>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                              {room.deckCount}
                            </span>
                          </div>
                          {drawAnimKey > 0 && (
                            <div key={drawAnimKey} className="uno-draw-fly" />
                          )}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.4rem' }}>
                          Pioche
                        </div>
                      </div>

                      {/* Stacked Discard Pile */}
                      <div style={{ textAlign: 'center' }}>
                        <div className="uno-discard-stack">
                          {(room.recentDiscard && room.recentDiscard.length > 0
                            ? room.recentDiscard
                            : room.topCard
                              ? [room.topCard]
                              : []
                          ).map((card, idx, arr) => {
                            const isTop = idx === arr.length - 1
                            const angle = isTop ? 0 : ((idx % 2 === 0 ? -1 : 1) * (6 + idx * 3))
                            const offset = isTop ? 0 : (idx - arr.length + 1) * 2
                            return (
                              <div
                                key={card.id}
                                className={`uno-card uno-card-${card.color} ${isTop ? 'uno-card-drop' : ''}`}
                                style={{
                                  transform: `rotate(${angle}deg) translate(${offset}px, ${offset}px)`,
                                  zIndex: idx + 1,
                                }}
                              >
                                <span>{formatCardSymbol(card.value)}</span>
                              </div>
                            )
                          })}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.4rem' }}>
                          Défausse ({room.discardCount})
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                      {isMyTurn ? (
                        <button className="uno-btn uno-btn-primary" onClick={drawCard}>
                          {room.pendingDrawCount > 0
                            ? `Piocher +${room.pendingDrawCount}`
                            : 'Piocher une carte'}
                        </button>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>
                          {room.rules.jumpIn
                            ? '⚡ À la volée actif : vous pouvez jouer une carte exactement identique !'
                            : 'En attente du tour adverse...'}
                        </span>
                      )}

                      {showUnoButton && (
                        <button
                          className="uno-btn uno-btn-uno"
                          onClick={() => {
                            if (soundEnabled) unoSound()
                            callUno()
                          }}
                        >
                          UNO !
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {room.phase === 'playing' && (
                <div className="uno-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <h3 style={{ fontWeight: 700 }}>Votre main ({room.myHand.length})</h3>
                    {room.rules.playDuplicates && selectedIds.length > 0 && (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="uno-btn uno-btn-primary"
                          onClick={() => submitPlay(selectedIds)}
                        >
                          Jouer la sélection ({selectedIds.length})
                        </button>
                        <button className="uno-btn" onClick={() => setSelectedIds([])}>
                          Annuler
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="uno-hand">
                    {room.myHand.map(card => {
                      const isSelected = selectedIds.includes(card.id)
                      return (
                        <div
                          key={card.id}
                          className={`uno-card uno-card-${card.color} playable ${
                            isSelected ? 'selected' : ''
                          }`}
                          onClick={() => handleCardClick(card)}
                        >
                          <span>{formatCardSymbol(card.value)}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sidebar: Logs & Chat */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="uno-panel">
            <h3 style={{ fontWeight: 700, marginBottom: '0.6rem' }}>Journal de partie</h3>
            <div className="uno-logs">
              {room.logs.map(log => (
                <div key={log.id}>{log.message}</div>
              ))}
            </div>
          </div>

          <div className="uno-panel">
            <h3 style={{ fontWeight: 700, marginBottom: '0.6rem' }}>Chat</h3>
            <div className="uno-chat-messages">
              {chatMessages.map(m => (
                <div key={m.id}>
                  <strong>{m.playerName} :</strong> {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} className="uno-chat-box">
              <input
                className="uno-input"
                placeholder="Envoyer un message..."
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                maxLength={300}
              />
            </form>
          </div>
        </div>
      </div>

      {/* Wild color picker modal */}
      {pendingWildIds && (
        <div className="uno-modal-backdrop">
          <div className="uno-modal">
            <h3 style={{ fontWeight: 700, fontSize: '1.15rem' }}>Choisissez une couleur</h3>
            <div className="uno-color-picker">
              {(['red', 'blue', 'green', 'yellow'] as UnoColor[]).map(c => (
                <button
                  key={c}
                  className="uno-btn"
                  style={{ background: COLOR_HEX[c], color: c === 'yellow' ? '#1e293b' : '#fff' }}
                  onClick={() => submitPlay(pendingWildIds, c)}
                >
                  {COLOR_LABELS[c]}
                </button>
              ))}
            </div>
            <button
              className="uno-btn"
              style={{ marginTop: '1rem' }}
              onClick={() => setPendingWildIds(null)}
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* 7-rule swap target modal */}
      {pendingSwapIds && (
        <div className="uno-modal-backdrop">
          <div className="uno-modal">
            <h3 style={{ fontWeight: 700, fontSize: '1.15rem' }}>Échanger votre main avec :</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem' }}>
              {room.players
                .filter(p => p.id !== myPlayerId)
                .map(p => (
                  <button
                    key={p.id}
                    className="uno-btn uno-btn-primary"
                    onClick={() => submitPlay(pendingSwapIds, undefined, p.id)}
                  >
                    {p.name} ({p.cardCount} cartes)
                  </button>
                ))}
            </div>
            <button
              className="uno-btn"
              style={{ marginTop: '1rem' }}
              onClick={() => setPendingSwapIds(null)}
            >
              Annuler
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
