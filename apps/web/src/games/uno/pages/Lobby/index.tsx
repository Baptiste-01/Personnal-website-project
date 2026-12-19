import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_URL } from '../../../../utils/config'
import type { UnoRoomSummary } from '../../types'
import '../../Uno.css'

export default function UnoLobby() {
  const navigate = useNavigate()
  const [rooms, setRooms] = useState<UnoRoomSummary[]>([])
  const [roomName, setRoomName] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)

  const fetchRooms = async () => {
    try {
      const res = await fetch(`${API_URL}/api/uno/rooms`)
      if (res.ok) {
        const data = await res.json()
        setRooms(Array.isArray(data) ? data : [])
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRooms()
    const id = window.setInterval(fetchRooms, 5000)
    return () => clearInterval(id)
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (creating) return
    setCreating(true)
    try {
      const res = await fetch(`${API_URL}/api/uno/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: roomName.trim() || undefined }),
      })
      if (res.ok) {
        const room: UnoRoomSummary = await res.json()
        navigate(`/uno/${room.id}`)
      }
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="uno-page">
      <div className="uno-header">
        <div>
          <h1 className="uno-title">
            🃏 UNO Custom <span className="uno-badge">Multijoueur</span>
          </h1>
          <p style={{ color: '#94a3b8', marginTop: '0.25rem' }}>
            Créez une table et personnalisez vos règles (+2 sur +2, +2 sur +4, à la volée, doublons, 7-0…).
          </p>
        </div>
        <button className="uno-btn" onClick={() => navigate('/games')}>
          ← Retour aux jeux
        </button>
      </div>

      <div className="uno-panel" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem' }}>
          Créer une nouvelle table
        </h2>
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <input
            className="uno-input"
            style={{ flex: 1, minWidth: '220px' }}
            placeholder="Nom de la table (optionnel)..."
            value={roomName}
            onChange={e => setRoomName(e.target.value)}
            maxLength={40}
          />
          <button className="uno-btn uno-btn-primary" type="submit" disabled={creating}>
            {creating ? 'Création...' : '+ Créer une table UNO'}
          </button>
        </form>
      </div>

      <div className="uno-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Tables disponibles</h2>
          <button className="uno-btn" onClick={fetchRooms}>
            Actualiser
          </button>
        </div>

        {loading ? (
          <p style={{ color: '#94a3b8' }}>Chargement des tables...</p>
        ) : rooms.length === 0 ? (
          <p style={{ color: '#94a3b8' }}>Aucune table active pour le moment. Créez-en une !</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {rooms.map(r => (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.85rem 1rem',
                  borderRadius: '12px',
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{r.name}</div>
                  <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                    {r.playerCount}/{r.maxPlayers} joueurs •{' '}
                    {r.phase === 'lobby' ? 'En attente' : r.phase === 'playing' ? 'En cours' : 'Terminée'}
                  </div>
                </div>
                <button
                  className="uno-btn uno-btn-primary"
                  onClick={() => navigate(`/uno/${r.id}`)}
                  disabled={r.phase === 'playing' || r.playerCount >= r.maxPlayers}
                >
                  Rejoindre
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
