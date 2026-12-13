import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { API_URL } from '../../../../utils/config'
import { useCodenamesSocket } from '../../hooks/useCodenamesSocket'
import type { CodenamesCard, Team } from '../../types'
import '../../Codenames.css'

export default function CodenamesRoom() {
  const { roomId } = useParams<{ roomId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const {
    room,
    connected,
    error,
    clearError,
    chatMessages,
    localPlayer,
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
  } = useCodenamesSocket(roomId)

  const [clueWord, setClueWord] = useState('')
  const [clueCount, setClueCount] = useState<number>(1)
  const [chatInput, setChatInput] = useState('')
  const [copied, setCopied] = useState(false)
  const demoTriggeredRef = useRef(false)

  useEffect(() => {
    document.title = room ? `Codenames — ${room.name}` : 'Codenames — Table'
  }, [room?.name])

  useEffect(() => {
    if (
      !demoTriggeredRef.current &&
      connected &&
      room?.status === 'lobby' &&
      localPlayer.isAdmin &&
      searchParams.get('demo') === '1'
    ) {
      demoTriggeredRef.current = true
      setupAdminDemo()
      setSearchParams({}, { replace: true })
    }
  }, [connected, room?.status, localPlayer.isAdmin, searchParams, setupAdminDemo, setSearchParams])

  const me = room?.players.find(p => p.id === localPlayer.id)
  const isHost = Boolean(me?.isHost)
  const isAdmin = Boolean(localPlayer.isAdmin)
  const hasBots = Boolean(room?.players.some(p => p.isBot))
  const isSpymaster = me?.role === 'spymaster'
  const isMyTurn = room?.status === 'playing' && me?.team === room.currentTurn
  const canGiveClue = Boolean(isMyTurn && isSpymaster && room?.phase === 'clue')
  const canGuess = Boolean(isMyTurn && me?.role === 'operative' && room?.phase === 'guess')

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    })
  }

  const handleDeleteTable = async () => {
    if (!roomId) return
    try {
      await fetch(`${API_URL}/api/codenames/rooms/${roomId}`, { method: 'DELETE' })
    } catch {}
    navigate('/codenames')
  }

  const handleClueSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!clueWord.trim()) return
    submitClue(clueWord.trim(), clueCount)
    setClueWord('')
  }

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim()) return
    sendChat(chatInput)
    setChatInput('')
  }

  const getCardClassName = (card: CodenamesCard) => {
    const classes = ['cn-card']
    if (card.revealed) {
      classes.push(`cn-card--revealed-${card.color}`)
    } else {
      if (card.color !== 'hidden') {
        classes.push(`cn-card--key-${card.color}`)
      }
      if (canGuess) {
        classes.push('cn-card--clickable')
      }
    }
    return classes.join(' ')
  }

  const renderTeamRoster = (team: Team) => {
    const teamPlayers = room?.players.filter(p => p.team === team) || []
    const spymasters = teamPlayers.filter(p => p.role === 'spymaster')
    const operatives = teamPlayers.filter(p => p.role === 'operative')
    const maxSpies = room?.settings?.maxSpymastersPerTeam ?? 1
    const maxOps = room?.settings?.maxOperativesPerTeam ?? 4
    const isMeSpy = spymasters.some(p => p.id === localPlayer.id)
    const isMeOp = operatives.some(p => p.id === localPlayer.id)
    const isRed = team === 'red'

    return (
      <div className={`cn-team-box cn-team-box--${team}`}>
        <div className="cn-team-header">
          <strong style={{ color: isRed ? '#fca5a5' : '#93c5fd', fontSize: '1.05rem' }}>
            {isRed ? 'Équipe 1' : 'Équipe 2'}
          </strong>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`cn-btn cn-btn--sm cn-btn--${team}`}
              disabled={!isMeSpy && spymasters.length >= maxSpies}
              onClick={() => setTeamRole(team, 'spymaster')}
            >
              {isMeSpy ? 'Maître-espion (actif)' : 'Devenir Maître-espion'}
            </button>
            <button
              type="button"
              className={`cn-btn cn-btn--sm cn-btn--${team}`}
              disabled={!isMeOp && operatives.length >= maxOps}
              onClick={() => setTeamRole(team, 'operative')}
            >
              <strong>{isMeOp ? 'Agent (actif)' : 'Rejoindre Agent'}</strong>
            </button>
          </div>
        </div>

        <div className="cn-player-list">
          <div style={{ fontSize: '0.78rem', color: '#9ca3af', textTransform: 'uppercase' }}>
            Maîtres-espions ({spymasters.length}/{maxSpies})
          </div>
          {spymasters.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: '#6b7280', fontStyle: 'italic' }}>
              Aucun Maître-espion
            </div>
          ) : (
            spymasters.map(spymaster => (
              <div key={spymaster.id} className="cn-player-chip">
                <div className="cn-player-chip-left">
                  {spymaster.avatar ? (
                    <img src={spymaster.avatar} alt="" className="cn-avatar" />
                  ) : (
                    <span className="cn-avatar">{spymaster.name.charAt(0).toUpperCase()}</span>
                  )}
                  <span>{spymaster.name}</span>
                </div>
                {spymaster.isHost && <span style={{ fontSize: '0.75rem', color: '#fbbf24' }}>Hôte</span>}
              </div>
            ))
          )}

          <div
            style={{
              fontSize: '0.78rem',
              color: '#9ca3af',
              textTransform: 'uppercase',
              marginTop: '0.4rem',
            }}
          >
            <strong>Agents ({operatives.length}/{maxOps})</strong>
          </div>
          {operatives.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: '#6b7280', fontStyle: 'italic' }}>
              Aucun Agent
            </div>
          ) : (
            operatives.map(p => (
              <div key={p.id} className="cn-player-chip">
                <div className="cn-player-chip-left">
                  {p.avatar ? (
                    <img src={p.avatar} alt="" className="cn-avatar" />
                  ) : (
                    <span className="cn-avatar">{p.name.charAt(0).toUpperCase()}</span>
                  )}
                  <strong>{p.name}</strong>
                </div>
                {p.isHost && <span style={{ fontSize: '0.75rem', color: '#fbbf24' }}>Hôte</span>}
              </div>
            ))
          )}
        </div>
      </div>
    )
  }

  if (!room) {
    return (
      <div className="cn-page">
        <div className="cn-panel">
          <p style={{ margin: 0 }}>
            {connected ? 'Chargement de la table Codenames...' : 'Connexion au salon en cours...'}
          </p>
        </div>
      </div>
    )
  }

  const unassigned = room.players.filter(p => !p.team)

  return (
    <div className="cn-page">
      <div className="cn-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="cn-btn cn-btn--secondary cn-btn--sm"
            onClick={() => navigate('/codenames')}
          >
            ← Tables
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 800, fontSize: '1.1rem' }}>{room.name}</span>
              {room.status !== 'lobby' && room.mode === 'duo' && (
                <span className="cn-badge">Mode Duo (2 joueurs)</span>
              )}
              {room.status !== 'lobby' && room.mode === 'solo' && (
                <span className="cn-badge">Mode 1 Équipe (Élimination)</span>
              )}
              {room.settings?.hellMode && (
                <span className="cn-badge cn-badge--hell">Mode Enfer</span>
              )}
              {hasBots && <span className="cn-badge">Démo Bots</span>}
            </div>
            <div style={{ fontSize: '0.78rem', color: connected ? '#34d399' : '#f87171' }}>
              {connected ? `● Connecté (${room.players.length} joueurs)` : '○ Reconnexion...'}
            </div>
          </div>
        </div>

        {room.status !== 'lobby' && (
          <div className="cn-scoreboard">
            {(room.mode === 'classic' || room.startingTeam === 'red') && (
              <div
                title="Équipe 1"
                className={`cn-score-pill cn-score-pill--red ${
                  room.status === 'playing' && room.currentTurn === 'red'
                    ? 'cn-score-pill--active'
                    : ''
                }`}
              >
                <span>{room.redRemaining}</span>
              </div>
            )}
            {(room.mode === 'classic' || room.startingTeam === 'blue') && (
              <div
                title="Équipe 2"
                className={`cn-score-pill cn-score-pill--blue ${
                  room.status === 'playing' && room.currentTurn === 'blue'
                    ? 'cn-score-pill--active'
                    : ''
                }`}
              >
                <span>{room.blueRemaining}</span>
              </div>
            )}
            {room.mode === 'duo' && (
              <div
                className="cn-score-pill"
                style={{
                  background: 'rgba(24, 24, 27, 0.9)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  color: '#fca5a5',
                }}
              >
                <span>Assassins : 3</span>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="cn-btn cn-btn--secondary cn-btn--sm"
            onClick={handleCopyLink}
          >
            {copied ? 'Lien copié !' : 'Inviter'}
          </button>
          {isHost && room.status !== 'lobby' && (
            <button
              type="button"
              className="cn-btn cn-btn--secondary cn-btn--sm"
              onClick={resetToLobby}
            >
              Équipes / Salon
            </button>
          )}
          {(isHost || isAdmin) && (
            <button
              type="button"
              className="cn-btn cn-btn--red cn-btn--sm"
              onClick={handleDeleteTable}
              title="Supprimer cette table"
            >
              Supprimer
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="cn-error-banner">
          <span>⚠️ {error}</span>
          <button type="button" className="cn-btn cn-btn--sm cn-btn--secondary" onClick={clearError}>
            OK
          </button>
        </div>
      )}

      {room.status === 'lobby' ? (
        <div>
          <div className="cn-teams-setup">
            {renderTeamRoster('red')}
            {renderTeamRoster('blue')}
          </div>

          <div className="cn-panel cn-settings-panel">
            <div className="cn-settings-header">
              <div>
                <strong>Paramètres de la partie</strong>
                <span className="cn-settings-sub">
                  {(isHost || isAdmin)
                    ? 'Configurez les rôles, la taille de la grille et la difficulté.'
                    : 'Seul l’hôte peut modifier ces paramètres.'}
                </span>
              </div>
              {room.settings?.hellMode && (
                <span className="cn-badge cn-badge--hell">Mode Enfer actif</span>
              )}
            </div>

            <div className="cn-settings-grid">
              <label className="cn-setting-item">
                <span>Espions / équipe</span>
                <select
                  className="cn-select"
                  disabled={!isHost && !isAdmin}
                  value={room.settings?.maxSpymastersPerTeam ?? 1}
                  onChange={e => updateSettings({ maxSpymastersPerTeam: Number(e.target.value) })}
                >
                  {[1, 2, 3].map(n => (
                    <option key={n} value={n}>
                      {n} espion{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="cn-setting-item">
                <span>Agents / équipe</span>
                <select
                  className="cn-select"
                  disabled={!isHost && !isAdmin}
                  value={room.settings?.maxOperativesPerTeam ?? 4}
                  onChange={e => updateSettings({ maxOperativesPerTeam: Number(e.target.value) })}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                    <option key={n} value={n}>
                      {n} agent{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="cn-setting-item">
                <span>Cartes à trouver / équipe</span>
                <select
                  className="cn-select"
                  disabled={!isHost && !isAdmin}
                  value={room.settings?.cardsPerTeam ?? 8}
                  onChange={e => updateSettings({ cardsPerTeam: Number(e.target.value) })}
                >
                  {(room.settings?.singleTeamMode
                    ? [3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 20]
                    : [5, 6, 7, 8, 9, 10, 11, 12, 14, 15]
                  ).map(n => {
                    if (room.settings?.singleTeamMode) {
                      const gridTotal =
                        [16, 20, 25, 30, 36, 42, 49, 56, 64].find(t => t >= Math.max(16, n + 1)) ?? 64
                      return (
                        <option key={n} value={n}>
                          {n} cartes (grille {gridTotal})
                        </option>
                      )
                    }
                    const hell = Boolean(room.settings?.hellMode)
                    const minTotal = hell
                      ? n * 2 +
                        Math.max(
                          Math.max(2, Math.round(n * 0.25)) * 3,
                          Math.round(n * 1.1)
                        ) +
                        Math.max(2, Math.round(n * 0.25))
                      : n * 2 + 1 + Math.max(4, Math.round(n * 0.75))
                    const gridTotal =
                      [25, 30, 36, 42, 49, 56, 64].find(t => t >= minTotal) ?? 64
                    return (
                      <option key={n} value={n}>
                        {n} cartes (grille {gridTotal})
                      </option>
                    )
                  })}
                </select>
              </label>

              <div className="cn-setting-item">
                <span>Mode 1 Équipe (Élimination)</span>
                <button
                  type="button"
                  disabled={!isHost && !isAdmin}
                  className={`cn-btn cn-btn--sm ${room.settings?.singleTeamMode ? 'cn-btn--primary' : 'cn-btn--secondary'}`}
                  onClick={() => updateSettings({ singleTeamMode: !room.settings?.singleTeamMode })}
                >
                  {room.settings?.singleTeamMode ? '1 Équipe : ACTIVÉ' : '1 Équipe : Désactivé'}
                </button>
              </div>

              <div className="cn-setting-item">
                <span>Mode Enfer (cartes mortelles +)</span>
                <button
                  type="button"
                  disabled={!isHost && !isAdmin}
                  className={`cn-btn cn-btn--sm ${room.settings?.hellMode ? 'cn-btn--hell' : 'cn-btn--secondary'}`}
                  onClick={() => updateSettings({ hellMode: !room.settings?.hellMode })}
                >
                  {room.settings?.hellMode ? 'Enfer : ACTIVÉ' : 'Enfer : Désactivé'}
                </button>
              </div>
            </div>
          </div>

          <div className="cn-panel" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <div>
              <strong>Spectateurs / Non assignés ({unassigned.length}) :</strong>{' '}
              <span style={{ color: '#9ca3af', fontSize: '0.9rem' }}>
                {unassigned.length > 0 ? unassigned.map(p => p.name).join(', ') : 'Aucun'}
              </span>
              <div style={{ fontSize: '0.82rem', color: '#9ca3af', marginTop: '0.35rem' }}>
                💡 <strong>À 2 joueurs (Mode Duo)</strong> : placez 1 Maître-espion et 1 Agent dans la même équipe pour lancer la partie.
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    className="cn-btn cn-btn--primary"
                    onClick={setupAdminDemo}
                  >
                    🛠️ Lancer Démonstration Admin (Bots)
                  </button>
                  {hasBots && (
                    <button
                      type="button"
                      className="cn-btn cn-btn--secondary"
                      onClick={clearBots}
                    >
                      🧹 Retirer les Bots
                    </button>
                  )}
                </>
              )}
              {(isHost || isAdmin) ? (
                <>
                  <button
                    type="button"
                    className="cn-btn cn-btn--secondary"
                    onClick={randomizeTeams}
                  >
                    🎲 Répartir aléatoirement
                  </button>
                  <button
                    type="button"
                    className="cn-btn cn-btn--primary"
                    onClick={startGame}
                  >
                    🚀 Lancer la partie
                  </button>
                </>
              ) : (
                <span style={{ color: '#9ca3af', fontSize: '0.9rem' }}>
                  En attente que l’hôte lance la partie...
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="cn-game-layout">
          <div>
            {isAdmin && (
              <div
                className="cn-panel"
                style={{
                  marginBottom: '1rem',
                  padding: '0.75rem 1rem',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                }}
              >
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#a5b4fc' }}>
                  Démo Admin — Basculer votre rôle :
                </span>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="cn-btn cn-btn--sm cn-btn--red"
                    onClick={() => adminSwitchRole('red', 'spymaster')}
                  >
                    Espion 1
                  </button>
                  <button
                    type="button"
                    className="cn-btn cn-btn--sm cn-btn--red"
                    onClick={() => adminSwitchRole('red', 'operative')}
                  >
                    <strong>Agent 1</strong>
                  </button>
                  <button
                    type="button"
                    className="cn-btn cn-btn--sm cn-btn--blue"
                    onClick={() => adminSwitchRole('blue', 'spymaster')}
                  >
                    Espion 2
                  </button>
                  <button
                    type="button"
                    className="cn-btn cn-btn--sm cn-btn--blue"
                    onClick={() => adminSwitchRole('blue', 'operative')}
                  >
                    <strong>Agent 2</strong>
                  </button>
                  {hasBots && (
                    <button
                      type="button"
                      className="cn-btn cn-btn--sm cn-btn--secondary"
                      onClick={clearBots}
                    >
                      Retirer Bots
                    </button>
                  )}
                </div>
              </div>
            )}

            {room.status === 'finished' && (room.winner || room.mode === 'duo' || room.mode === 'solo') && (
              <div
                className={`cn-winner-banner cn-winner-banner--${
                  room.winner ?? 'red'
                }`}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1.2rem' }}>
                    {room.winner
                      ? `🏆 Victoire de l’équipe ${room.winner === 'red' ? 'Rouge' : 'Bleue'} !`
                      : room.mode === 'solo'
                        ? '💀 Défaite en Mode 1 Équipe !'
                        : '💀 Défaite en Mode Duo !'}
                  </div>
                  <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>
                    {room.winReason === 'assassin'
                      ? room.mode === 'solo'
                        ? 'Une carte élimination (💀) a été révélée.'
                        : room.mode === 'duo'
                          ? 'Une des 3 cases mortelles (💀 Assassin) a été révélée.'
                          : 'L’équipe adverse a révélé l’Assassin (💀).'
                      : 'Tous les mots de l’équipe ont été découverts.'}
                  </div>
                </div>
                {isHost && (
                  <div style={{ display: 'flex', gap: '0.6rem' }}>
                    <button type="button" className="cn-btn cn-btn--primary" onClick={startGame}>
                      🔄 Rejouer
                    </button>
                    <button type="button" className="cn-btn cn-btn--secondary" onClick={resetToLobby}>
                      Changer les équipes
                    </button>
                  </div>
                )}
              </div>
            )}

            {room.status === 'playing' && (
              <div className="cn-clue-bar">
                {room.phase === 'clue' ? (
                  canGiveClue ? (
                    <form className="cn-clue-form" onSubmit={handleClueSubmit}>
                      <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                        👁️ Votre indice ({room.currentTurn === 'red' ? 'Rouge' : 'Bleu'}) :
                      </span>
                      <input
                        type="text"
                        className="cn-input"
                        style={{ maxWidth: '240px' }}
                        placeholder="1 seul mot (ex: OCÉAN)"
                        value={clueWord}
                        onChange={e => setClueWord(e.target.value)}
                        maxLength={30}
                      />
                      <select
                        className="cn-select"
                        value={clueCount}
                        onChange={e => setClueCount(Number(e.target.value))}
                        aria-label="Nombre de cartes liées"
                      >
                        {Array.from(
                          { length: Math.max(9, room.settings?.cardsPerTeam ?? 8) + 1 },
                          (_, n) => n
                        ).map(n => (
                          <option key={n} value={n}>
                            {n} carte{n > 1 ? 's' : ''}
                          </option>
                        ))}
                        <option value={-1}>∞ (Illimité)</option>
                      </select>
                      <button type="submit" className="cn-btn cn-btn--primary">
                        Envoyer l’indice
                      </button>
                    </form>
                  ) : (
                    <div style={{ fontWeight: 600 }}>
                      En attente de l’indice du{' '}
                      <span style={{ color: room.currentTurn === 'red' ? '#fca5a5' : '#93c5fd' }}>
                        Maître-espion
                      </span>
                      ...
                    </div>
                  )
                ) : (
                  <>
                    <div className="cn-clue-display">
                      <span
                        style={{
                          fontSize: '0.88rem',
                          fontWeight: 700,
                          color: room.currentTurn === 'red' ? '#fca5a5' : '#93c5fd',
                        }}
                      >
                        Indice :
                      </span>
                      <span className="cn-clue-word">{room.currentClue?.word}</span>
                      <span className="cn-clue-count">
                        {room.currentClue?.count === -1 ? '∞' : room.currentClue?.count}
                      </span>
                      <span style={{ fontSize: '0.86rem', color: '#d1d5db' }}>
                        ({room.guessesRemaining >= 90 ? 'illimité' : `${room.guessesRemaining} essai(s) restant(s)`})
                      </span>
                    </div>

                    {canGuess && (
                      <button
                        type="button"
                        className="cn-btn cn-btn--secondary cn-btn--sm"
                        onClick={endTurn}
                      >
                        Terminer le tour
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            <div
              className={`cn-board ${
                me?.team ? `cn-board--team-${me.team}` : ''
              }`}
              style={{
                gridTemplateColumns: `repeat(${room.gridColumns || 5}, minmax(0, 1fr))`,
              }}
            >
              {room.cards.map(card => (
                <button
                  key={card.index}
                  type="button"
                  disabled={!canGuess || card.revealed}
                  onClick={() => canGuess && !card.revealed && guessCard(card.index)}
                  className={getCardClassName(card)}
                >
                  <span className="cn-card-index">
                    #{String(card.index + 1).padStart(2, '0')}
                  </span>
                  <span className="cn-card-word">{card.word}</span>
                  {card.revealed && (
                    <span className="cn-card-tag">
                      {card.color === 'assassin' ? (
                        'ASSASSIN'
                      ) : (
                        <strong>{card.revealedBy || 'Révélée'}</strong>
                      )}
                    </span>
                  )}
                  {!card.revealed && card.color === 'assassin' && (
                    <span className="cn-card-tag">ASSASSIN</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <aside className="cn-side-stack">
            <div className="cn-panel">
              <h3 className="cn-panel-title">Équipes</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
                <div>
                  <span style={{ color: '#fca5a5', fontWeight: 700 }}>Équipe 1 : </span>
                  {room.players
                    .filter(p => p.team === 'red')
                    .map((p, idx) => (
                      <span key={p.id}>
                        {idx > 0 ? ', ' : ''}
                        {p.role === 'operative' ? <strong>{p.name}</strong> : p.name}
                      </span>
                    ))}
                </div>
                <div>
                  <span style={{ color: '#93c5fd', fontWeight: 700 }}>Équipe 2 : </span>
                  {room.players
                    .filter(p => p.team === 'blue')
                    .map((p, idx) => (
                      <span key={p.id}>
                        {idx > 0 ? ', ' : ''}
                        {p.role === 'operative' ? <strong>{p.name}</strong> : p.name}
                      </span>
                    ))}
                </div>
                {me && (
                  <div
                    style={{
                      marginTop: '0.25rem',
                      color:
                        me.team === 'red'
                          ? '#fca5a5'
                          : me.team === 'blue'
                            ? '#93c5fd'
                            : '#a5b4fc',
                    }}
                  >
                    Votre rôle :{' '}
                    {me.role === 'spymaster' ? (
                      'Maître-espion'
                    ) : (
                      <strong>Agent</strong>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="cn-panel">
              <h3 className="cn-panel-title">Journal de mission</h3>
              <div className="cn-log-list">
                {room.logs.slice().reverse().map(log => (
                  <div
                    key={log.id}
                    className={`cn-log-item ${log.team ? `cn-log-item--${log.team}` : ''}`}
                  >
                    {log.text}
                  </div>
                ))}
              </div>
            </div>

            <div className="cn-panel">
              <h3 className="cn-panel-title">💬 Chat du salon</h3>
              <div className="cn-log-list" style={{ maxHeight: '150px' }}>
                {chatMessages.length === 0 ? (
                  <div style={{ color: '#6b7280', fontSize: '0.82rem' }}>Aucun message.</div>
                ) : (
                  chatMessages.map(m => (
                    <div key={m.id} className="cn-log-item">
                      <strong>{m.playerName} :</strong> {m.text}
                    </div>
                  ))
                )}
              </div>
              <form className="cn-chat-form" onSubmit={handleChatSubmit}>
                <input
                  type="text"
                  className="cn-input"
                  style={{ padding: '0.45rem 0.7rem', fontSize: '0.85rem' }}
                  placeholder="Message..."
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  maxLength={200}
                />
                <button type="submit" className="cn-btn cn-btn--primary cn-btn--sm">
                  Envoyer
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
