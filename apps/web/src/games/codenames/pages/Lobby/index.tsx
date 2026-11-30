import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_URL } from '../../../../utils/config'
import { getLocalPlayer } from '../../../speedsmik'
import type { CodenamesSummary } from '../../types'
import '../../Codenames.css'

export default function CodenamesLobby() {
  const navigate = useNavigate()
  const localPlayer = getLocalPlayer()
  const [rooms, setRooms] = useState<CodenamesSummary[]>([])
  const [roomName, setRoomName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchRooms = async () => {
    try {
      const res = await fetch(`${API_URL}/api/codenames/rooms`)
      if (res.ok) {
        const data = await res.json()
        setRooms(Array.isArray(data) ? data : [])
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    document.title = 'Smik Party — Codenames'
    fetchRooms()
    const timer = window.setInterval(fetchRooms, 5000)
    return () => window.clearInterval(timer)
  }, [])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (creating) return
    setCreating(true)
    setError(null)
    try {
      const res = await fetch(`${API_URL}/api/codenames/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: roomName.trim() || undefined }),
      })
      if (!res.ok) throw new Error('Impossible de créer la table.')
      const created: CodenamesSummary = await res.json()
      navigate(`/codenames/${created.id}`)
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la création.')
    } finally {
      setCreating(false)
    }
  }

  const handleCreateDemo = async () => {
    if (creating) return
    setCreating(true)
    setError(null)
    try {
      const res = await fetch(`${API_URL}/api/codenames/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Démo Admin Codenames' }),
      })
      if (!res.ok) throw new Error('Impossible de créer la table de démo.')
      const created: CodenamesSummary = await res.json()
      navigate(`/codenames/${created.id}?demo=1`)
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la création.')
    } finally {
      setCreating(false)
    }
  }

  const handleJoinCode = (e: FormEvent) => {
    e.preventDefault()
    const clean = joinCode.trim()
    if (!clean) return
    navigate(`/codenames/${clean}`)
  }

  const handleDeleteRoom = async (roomId: string) => {
    try {
      const res = await fetch(`${API_URL}/api/codenames/rooms/${roomId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setRooms(prev => prev.filter(r => r.id !== roomId))
      }
    } catch {
      setError('Impossible de supprimer cette table.')
    }
  }

  return (
    <div className="cn-page">
      <header className="cn-header">
        <div>
          <div className="cn-badge">Jeu de déduction en équipe</div>
          <h1 className="cn-title">Codenames — Smik Party</h1>
          <p className="cn-subtitle">
            Faites deviner vos mots secrets à l’aide d’un seul mot-indice et du nombre de cartes associées.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {localPlayer.isAdmin && (
            <button
              type="button"
              className="cn-btn cn-btn--primary"
              onClick={handleCreateDemo}
              disabled={creating}
            >
              Démonstration Admin (Bots)
            </button>
          )}
          <button
            type="button"
            className="cn-btn cn-btn--secondary"
            onClick={fetchRooms}
          >
            Actualiser
          </button>
        </div>
      </header>

      {error && (
        <div className="cn-error-banner">
          <span>{error}</span>
          <button type="button" className="cn-btn cn-btn--sm cn-btn--secondary" onClick={() => setError(null)}>
            Fermer
          </button>
        </div>
      )}

      <div className="cn-lobby-grid">
        <section className="cn-panel">
          <h2 className="cn-panel-title">
            <span>Créer ou rejoindre une table</span>
            <span style={{ fontSize: '0.82rem', color: '#9ca3af' }}>
              {rooms.length} table{rooms.length > 1 ? 's' : ''} active{rooms.length > 1 ? 's' : ''}
            </span>
          </h2>

          <form className="cn-create-form" onSubmit={handleCreate}>
            <input
              type="text"
              className="cn-input"
              placeholder="Nom de la table (ex: Mission Alpha)"
              value={roomName}
              onChange={e => setRoomName(e.target.value)}
              maxLength={40}
            />
            <button type="submit" className="cn-btn cn-btn--primary" disabled={creating}>
              {creating ? 'Création...' : '+ Créer une table'}
            </button>
          </form>

          <form className="cn-create-form" onSubmit={handleJoinCode}>
            <input
              type="text"
              className="cn-input"
              placeholder="Code d’une table (ex: cn-ab12cd)"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value)}
            />
            <button type="submit" className="cn-btn cn-btn--secondary" disabled={!joinCode.trim()}>
              Rejoindre par code
            </button>
          </form>

          <div className="cn-room-list">
            {loading ? (
              <p style={{ color: '#9ca3af', fontSize: '0.9rem' }}>Chargement des tables...</p>
            ) : rooms.length === 0 ? (
              <p style={{ color: '#9ca3af', fontSize: '0.9rem' }}>
                Aucune table en cours. Créez-en une pour inviter vos amis !
              </p>
            ) : (
              rooms.map(r => (
                <div key={r.id} className="cn-room-card">
                  <div>
                    <div style={{ fontWeight: 700 }}>{r.name}</div>
                    <div className="cn-room-meta">
                      <span>Code: {r.id}</span>
                      <span>• {r.playerCount}/{r.maxPlayers} joueurs</span>
                      <span>
                        •{' '}
                        {r.status === 'lobby'
                          ? 'En attente'
                          : r.status === 'playing'
                            ? `En cours (🔴 ${r.redRemaining} | 🔵 ${r.blueRemaining})`
                            : 'Terminée'}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="cn-btn cn-btn--primary cn-btn--sm"
                      onClick={() => navigate(`/codenames/${r.id}`)}
                    >
                      Rejoindre
                    </button>
                    <button
                      type="button"
                      className="cn-btn cn-btn--red cn-btn--sm"
                      onClick={() => handleDeleteRoom(r.id)}
                      title="Supprimer cette table"
                      aria-label={`Supprimer ${r.name}`}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <aside className="cn-panel">
          <h2 className="cn-panel-title">📜 Règles du jeu</h2>
          <ul className="cn-rules-list">
            <li>
              <strong>Mode Classique (4+ joueurs)</strong> : 2 équipes (Rouge & Bleue), avec{' '}
              <strong>1 Maître-espion</strong> et au moins <strong>1 Agent</strong> par équipe.
            </li>
            <li>
              <strong>Mode Duo (2 joueurs, sans bot)</strong> : placez{' '}
              <strong>1 Maître-espion et 1 Agent dans la même équipe</strong>. Vous devez découvrir{' '}
              <strong>10 à 11 mots</strong> tout en évitant <strong>3 cases mortelles (💀)</strong> !
            </li>
            <li>
              <strong>Grille de 25 mots</strong> : le Maître-espion voit la clé secrète
              (9 mots pour l’équipe qui commence, 8 pour l’autre, 7 neutres et 1 Assassin noir).
            </li>
            <li>
              <strong>Donner un indice</strong> : le Maître-espion écrit{' '}
              <strong>un seul mot</strong> + le <strong>nombre de cartes liées</strong> (0 à 9 ou ∞).
              Interdit d’utiliser un mot déjà visible sur la grille.
            </li>
            <li>
              <strong>Deviner</strong> : les Agents cliquent sur les mots. Tant qu’ils trouvent leur couleur,
              ils peuvent continuer (jusqu’à <code>nombre + 1</code> essais) ou passer le tour.
            </li>
            <li>
              <strong>L’Assassin (💀)</strong> : révéler la carte noire fait perdre l’équipe immédiatement !
            </li>
          </ul>
        </aside>
      </div>
    </div>
  )
}
