import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IconUser, IconTrophy, IconStar, IconGamepad, IconLogOut, IconChevronLeft,
  IconTemplate, IconShare, IconCopy, IconCheck, IconTrash, IconGlobe, IconLock,
  IconClock, IconZap, IconInfinity, IconAlertCircle
} from '../../components/Icons'
import { API_URL } from '../../utils/config'
import {
  AVAILABLE_THEMES,
  DEFAULT_CUSTOM_THEME,
  PRESET_THEME_PALETTES,
  buildCustomCssVars,
  themeManager,
} from '../../utils/theme'
import type { CustomThemeConfig, ThemeId } from '../../utils/theme'
import {
  fetchMyTemplates, deleteTemplate, updateTemplate, cloneTemplate
} from '../../utils/templateApi'
import { TemplateCategoriesPreview } from '../../components/TemplateModal/TemplateModal'
import type { GameTemplate } from '../../types'
import './Profile.css'

interface UserProfile {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  bio: string | null
  level: number
  xp: number
  totalPoints: number
  gamesPlayed: number
  gamesWon: number
  createdAt: string
  recentAchievements: any[]
}

export default function Profile() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'overview' | 'templates' | 'settings'>('overview')

  // Avatar & Password Settings state
  const [avatarInput, setAvatarInput] = useState('')
  const [isSavingAvatar, setIsSavingAvatar] = useState(false)
  const [avatarMsg, setAvatarMsg] = useState('')
  const [avatarErr, setAvatarErr] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSavingPassword, setIsSavingPassword] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState('')
  const [passwordErr, setPasswordErr] = useState('')

  // Theme & Custom Theme Builder state
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(themeManager.getTheme())
  const [customDraft, setCustomDraft] = useState<CustomThemeConfig>(themeManager.getCustomTheme())
  const [themeMsg, setThemeMsg] = useState('')

  useEffect(() => {
    const unsub = themeManager.subscribe(t => {
      setCurrentTheme(t)
    })
    return () => unsub()
  }, [])

  useEffect(() => {
    document.title = 'Mon Profil — Smik Party'
  }, [])

  // Templates state
  const [templates, setTemplates] = useState<GameTemplate[]>([])
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false)
  const [templateMsg, setTemplateMsg] = useState('')
  const [templateErr, setTemplateErr] = useState('')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [inputImportCode, setInputImportCode] = useState('')
  const [isImporting, setIsImporting] = useState(false)

  const token = localStorage.getItem('auth_token')

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }

    // Fetch the full profile from the /auth/me endpoint
    fetch(`${API_URL}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch profile')
        return res.json()
      })
      .then(data => {
        if (data.error) throw new Error(data.error)
        setProfile(data)
        setAvatarInput(data.avatarUrl || '')
      })
      .catch(err => {
        setError('Impossible de charger le profil.')
        console.error(err)
      })
      .finally(() => {
        setIsLoading(false)
      })

    // Fetch user templates
    loadUserTemplates(token)
  }, [navigate, token])

  const loadUserTemplates = async (authToken: string) => {
    setIsLoadingTemplates(true)
    try {
      const data = await fetchMyTemplates(authToken)
      setTemplates(data)
    } catch (err) {
      console.error('Failed to load templates:', err)
    } finally {
      setIsLoadingTemplates(false)
    }
  }

  const handleCopy = (text: string, identifier: string) => {
    navigator.clipboard.writeText(text)
    setCopiedCode(identifier)
    setTimeout(() => setCopiedCode(null), 2500)
  }

  const handleTogglePublic = async (tpl: GameTemplate) => {
    if (!token) return
    const nextPublic = !tpl.isPublic
    try {
      const updated = await updateTemplate(token, tpl.id, { isPublic: nextPublic })
      setTemplates(prev => prev.map(t => (t.id === tpl.id ? updated : t)))
      setTemplateMsg(`Modèle "${tpl.name}" est désormais ${nextPublic ? 'public' : 'privé'}.`)
      setTimeout(() => setTemplateMsg(''), 3000)
    } catch (err: any) {
      setTemplateErr(err.message || 'Erreur lors du changement de visibilité.')
      setTimeout(() => setTemplateErr(''), 3000)
    }
  }

  const handleDeleteTemplate = async (tpl: GameTemplate) => {
    if (!token) return
    if (!window.confirm(`Supprimer définitivement le modèle "${tpl.name}" ?`)) return
    try {
      await deleteTemplate(token, tpl.id)
      setTemplates(prev => prev.filter(t => t.id !== tpl.id))
      setTemplateMsg(`Modèle "${tpl.name}" supprimé.`)
      setTimeout(() => setTemplateMsg(''), 3000)
    } catch (err: any) {
      setTemplateErr(err.message || 'Erreur lors de la suppression.')
      setTimeout(() => setTemplateErr(''), 3000)
    }
  }

  const handleImportByCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) return
    const code = inputImportCode.trim().toUpperCase()
    if (!code) return
    setIsImporting(true)
    setTemplateErr('')
    try {
      const cloned = await cloneTemplate(token, code)
      setTemplates(prev => [cloned, ...prev])
      setInputImportCode('')
      setTemplateMsg(`Modèle "${cloned.name}" ajouté avec succès à vos modèles !`)
      setTimeout(() => setTemplateMsg(''), 3500)
    } catch (err: any) {
      setTemplateErr(err.message || 'Code de modèle invalide ou introuvable.')
      setTimeout(() => setTemplateErr(''), 3500)
    } finally {
      setIsImporting(false)
    }
  }

  const handleLogout = () => {
    if (token) {
      fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      }).catch(console.error)
    }
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    navigate('/')
  }

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarErr('')
    setAvatarMsg('')

    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxSide = 256
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          setAvatarErr('Impossible de traiter l’image.')
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
        setAvatarInput(dataUrl)
      }
      img.onerror = () => setAvatarErr('Fichier image invalide.')
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  }

  const handleSaveAvatar = async (overrideUrl?: string | null) => {
    if (!token) return
    const nextUrl = overrideUrl !== undefined ? overrideUrl : avatarInput.trim() || null
    setIsSavingAvatar(true)
    setAvatarErr('')
    setAvatarMsg('')
    try {
      const res = await fetch(`${API_URL}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ avatarUrl: nextUrl }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Impossible de mettre à jour la photo de profil.')
      }
      const savedUrl = data.user?.avatarUrl ?? null
      setProfile(prev => (prev ? { ...prev, avatarUrl: savedUrl } : prev))
      setAvatarInput(savedUrl || '')
      try {
        const raw = localStorage.getItem('auth_user')
        if (raw) {
          const parsed = JSON.parse(raw)
          localStorage.setItem('auth_user', JSON.stringify({ ...parsed, avatarUrl: savedUrl }))
          window.dispatchEvent(new Event('storage'))
        }
      } catch {}
      setAvatarMsg(savedUrl ? 'Photo de profil mise à jour !' : 'Photo de profil supprimée.')
      setTimeout(() => setAvatarMsg(''), 3500)
    } catch (err: any) {
      setAvatarErr(err.message || 'Erreur lors de la sauvegarde.')
    } finally {
      setIsSavingAvatar(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) return
    setPasswordErr('')
    setPasswordMsg('')

    if (newPassword.length < 6) {
      setPasswordErr('Le nouveau mot de passe doit contenir au moins 6 caractères.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr('Les nouveaux mots de passe ne correspondent pas.')
      return
    }

    setIsSavingPassword(true)
    try {
      const res = await fetch(`${API_URL}/auth/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Impossible de modifier le mot de passe.')
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordMsg('Mot de passe réinitialisé avec succès !')
      setTimeout(() => setPasswordMsg(''), 4000)
    } catch (err: any) {
      setPasswordErr(err.message || 'Erreur lors de la mise à jour du mot de passe.')
    } finally {
      setIsSavingPassword(false)
    }
  }

  if (isLoading) {
    return (
      <div className="profile-page">
        <div className="profile-loading">Chargement...</div>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="profile-page">
        <div className="profile-error">
          <p>{error}</p>
          <button onClick={() => navigate('/')} className="btn-back">
            Retour à l'accueil
          </button>
        </div>
      </div>
    )
  }

  const xpForNextLevel = profile.level * 1000
  const xpProgress = Math.min(100, Math.round((profile.xp / xpForNextLevel) * 100))

  return (
    <div className="profile-page">
      <div className="profile-bg-glow profile-bg-glow--1" />
      <div className="profile-bg-glow profile-bg-glow--2" />

      <header className="profile-header">
        <button className="btn-back" onClick={() => navigate('/')}>
          <IconChevronLeft /> Retour
        </button>
        <button className="btn-logout" onClick={handleLogout}>
          <IconLogOut /> Déconnexion
        </button>
      </header>

      <main className="profile-main">
        {/* User Card */}
        <section className="profile-card">
          <div className="profile-avatar-container">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt="Avatar" className="profile-avatar" />
            ) : (
              <div className="profile-avatar-placeholder">
                <IconUser />
              </div>
            )}
            <button
              type="button"
              className="profile-avatar-edit-btn"
              onClick={() => setActiveTab('settings')}
              title="Modifier la photo de profil"
            >
              📷
            </button>
            <div className="profile-level-badge">Lvl {profile.level}</div>
          </div>
          
          <h1 className="profile-username">{profile.username}</h1>
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          <p className="profile-join-date">Membre depuis {new Date(profile.createdAt).toLocaleDateString()}</p>

          <div className="profile-xp-bar-container">
            <div className="profile-xp-bar-header">
              <span>XP: {profile.xp}</span>
              <span>Prochain Niveau: {xpForNextLevel}</span>
            </div>
            <div className="profile-xp-bar">
              <div className="profile-xp-progress" style={{ width: `${xpProgress}%` }} />
            </div>
          </div>
        </section>

        {/* Profile Tabs Navigation */}
        <div className="profile-sub-tabs">
          <button
            className={`profile-sub-tab ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <IconGamepad /> Vue d'ensemble & Stats
          </button>
          <button
            className={`profile-sub-tab ${activeTab === 'templates' ? 'active' : ''}`}
            onClick={() => setActiveTab('templates')}
          >
            <IconTemplate /> Mes Modèles de Partie ({templates.length})
          </button>
          <button
            className={`profile-sub-tab ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            ⚙️ Paramètres
          </button>
        </div>

        {/* ─── TAB 1: OVERVIEW ─── */}
        {activeTab === 'overview' && (
          <>
            {/* Stats Grid */}
            <section className="profile-stats fade-in">
              <div className="stat-card">
                <div className="stat-icon stat-icon--blue"><IconGamepad /></div>
                <div className="stat-info">
                  <span className="stat-value">{profile.gamesPlayed}</span>
                  <span className="stat-label">Parties Jouées</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon--green"><IconTrophy /></div>
                <div className="stat-info">
                  <span className="stat-value">{profile.gamesWon}</span>
                  <span className="stat-label">Victoires</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon--yellow"><IconStar /></div>
                <div className="stat-info">
                  <span className="stat-value">{profile.totalPoints}</span>
                  <span className="stat-label">Points Totaux</span>
                </div>
              </div>
            </section>

            {/* Recent Achievements */}
            <section className="profile-achievements fade-in">
              <h2 className="section-title">Derniers Succès</h2>
              {profile.recentAchievements && profile.recentAchievements.length > 0 ? (
                <div className="achievements-list">
                  {profile.recentAchievements.map((ach, i) => (
                    <div key={i} className="achievement-item">
                      <span className="achievement-icon">{ach.icon || '🏆'}</span>
                      <div className="achievement-details">
                        <span className="achievement-name">{ach.name}</span>
                        <span className="achievement-date">{new Date(ach.unlockedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-achievements">
                  <p>Aucun succès débloqué pour le moment. Jouez pour en obtenir !</p>
                </div>
              )}
            </section>
          </>
        )}

        {/* ─── TAB 2: TEMPLATES MANAGEMENT ─── */}
        {activeTab === 'templates' && (
          <section className="profile-templates fade-in">
            {/* Alerts */}
            {templateMsg && (
              <div className="template-alert template-alert--success fade-in" style={{ margin: '0 0 16px 0' }}>
                <IconCheck /> {templateMsg}
              </div>
            )}
            {templateErr && (
              <div className="template-alert template-alert--error fade-in" style={{ margin: '0 0 16px 0' }}>
                <IconAlertCircle /> {templateErr}
              </div>
            )}

            {/* Import by code bar */}
            <div className="profile-import-box">
              <h3 className="profile-import-title"><IconShare /> Importer un modèle avec un code de partage</h3>
              <form className="profile-import-form" onSubmit={handleImportByCode}>
                <input
                  type="text"
                  placeholder="Ex: TMPL-7X2A"
                  value={inputImportCode}
                  onChange={e => setInputImportCode(e.target.value.toUpperCase())}
                  className="modal-input profile-import-input"
                  maxLength={12}
                />
                <button type="submit" className="btn-create" disabled={isImporting || !inputImportCode.trim()}>
                  {isImporting ? 'Import...' : 'Ajouter à mes modèles'}
                </button>
              </form>
            </div>

            {/* Templates List */}
            {isLoadingTemplates ? (
              <div className="template-loading">Chargement de vos modèles...</div>
            ) : templates.length === 0 ? (
              <div className="template-empty-state">
                <IconTemplate />
                <h3>Aucun modèle créé</h3>
                <p>
                  Vous pouvez enregistrer un modèle lors de la création d'une arène ou depuis l'arène de jeu.
                </p>
                <button className="btn-create" onClick={() => navigate('/')} style={{ marginTop: 14 }}>
                  Aller au salon de jeu
                </button>
              </div>
            ) : (
              <div className="template-cards-grid">
                {templates.map(tpl => (
                  <div key={tpl.id} className="template-item-card">
                    <div className="template-item-header">
                      <div className="template-item-title-box">
                        <h4 className="template-item-name">{tpl.name}</h4>
                        <button
                          type="button"
                          className={`template-badge ${tpl.isPublic ? 'badge--public' : 'badge--private'}`}
                          onClick={() => handleTogglePublic(tpl)}
                          title="Cliquez pour changer la visibilité (Public / Privé)"
                          style={{ cursor: 'pointer', border: 'none' }}
                        >
                          {tpl.isPublic ? <><IconGlobe /> Public (visible)</> : <><IconLock /> Privé</>}
                        </button>
                      </div>

                      <div
                        className="template-item-code-badge"
                        onClick={() => handleCopy(tpl.shareCode, `code-${tpl.id}`)}
                        title="Cliquer pour copier le code"
                      >
                        {copiedCode === `code-${tpl.id}` ? <><IconCheck /> Copié !</> : <><IconCopy /> {tpl.shareCode}</>}
                      </div>
                    </div>

                    {tpl.description && <p className="template-item-desc">{tpl.description}</p>}

                    {/* Settings Pills Preview */}
                    <div className="template-settings-pills">
                      <span className="setting-pill"><IconClock /> {tpl.settings.timePerRound ?? 20}s</span>
                      <span className="setting-pill">
                        {tpl.settings.infiniteRounds ? <><IconInfinity /> Infini</> : <><IconZap /> {tpl.settings.roundCount ?? 10} manches</>}
                      </span>
                      <span className="setting-pill"><IconTrophy /> {tpl.settings.maxPoints ?? 1000} pts</span>
                      <span className="setting-pill badge--usage">🔥 {tpl.usageCount ?? 0} utilisations</span>
                    </div>

                    {/* Categories Preview */}
                    <TemplateCategoriesPreview settings={tpl.settings} />

                    {/* Card Actions */}
                    <div className="template-card-actions">
                      <button
                        type="button"
                        className="btn-tpl-apply"
                        onClick={() => navigate(`/?template=${tpl.shareCode}`)}
                        title="Créer une arène avec ce modèle"
                      >
                        <IconZap /> Créer une arène
                      </button>
                      <button
                        type="button"
                        className="btn-tpl-action"
                        onClick={() => handleCopy(`${window.location.origin}/?template=${tpl.shareCode}`, `link-${tpl.id}`)}
                        title="Copier le lien direct de partage"
                      >
                        {copiedCode === `link-${tpl.id}` ? <><IconCheck /> Lien copié !</> : <><IconShare /> Lien direct</>}
                      </button>
                      <button
                        type="button"
                        className="btn-tpl-action btn-tpl-danger"
                        onClick={() => handleDeleteTemplate(tpl)}
                        title="Supprimer ce modèle"
                      >
                        <IconTrash />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ─── TAB 3: ACCOUNT SETTINGS (THEME, AVATAR & PASSWORD) ─── */}
        {activeTab === 'settings' && (
          <section className="profile-settings fade-in">
            <div className="profile-settings-grid">
              {/* Theme & Customizer Card */}
              <div className="profile-settings-card profile-settings-card--full">
                <div className="profile-theme-header">
                  <div>
                    <h2 className="section-title">🎨 Thème & Apparence</h2>
                    <p className="profile-settings-desc">
                      Choisissez un thème prédéfini ou créez votre propre palette de couleurs.
                    </p>
                  </div>
                </div>

                {themeMsg && (
                  <div className="template-alert template-alert--success fade-in" style={{ margin: '0 0 8px 0' }}>
                    <IconCheck /> {themeMsg}
                  </div>
                )}

                <div className="profile-theme-presets">
                  {AVAILABLE_THEMES.map(t => (
                    <button
                      key={t.id}
                      type="button"
                      className={`profile-theme-chip ${currentTheme === t.id ? 'active' : ''}`}
                      onClick={() => {
                        themeManager.setTheme(t.id)
                        setThemeMsg(`Thème "${t.name}" activé !`)
                        setTimeout(() => setThemeMsg(''), 2500)
                      }}
                    >
                      <span className="profile-theme-dot" style={{ backgroundColor: t.color }} />
                      <span>{t.icon} {t.name}</span>
                    </button>
                  ))}
                  {themeManager.hasSavedCustomTheme() && (
                    <button
                      type="button"
                      className={`profile-theme-chip ${currentTheme === 'custom' ? 'active' : ''}`}
                      onClick={() => {
                        themeManager.setTheme('custom')
                        setThemeMsg('Thème personnalisé activé !')
                        setTimeout(() => setThemeMsg(''), 2500)
                      }}
                    >
                      <span className="profile-theme-dot" style={{ backgroundColor: customDraft.accent }} />
                      <span>🎨 Perso</span>
                    </button>
                  )}
                </div>

                <div className="profile-custom-theme-box">
                  <div className="profile-custom-theme-top">
                    <h3>✨ Créer mon thème personnalisé</h3>
                    <button
                      type="button"
                      className="profile-btn-secondary"
                      onClick={() => {
                        const base =
                          currentTheme !== 'custom'
                            ? PRESET_THEME_PALETTES[currentTheme]
                            : DEFAULT_CUSTOM_THEME
                        setCustomDraft({ ...base })
                      }}
                    >
                      Copier la palette actuelle
                    </button>
                  </div>

                  <div className="profile-custom-theme-layout">
                    <div className="profile-color-grid">
                      {(
                        [
                          { key: 'accent', label: 'Accent principal' },
                          { key: 'accent2', label: 'Accent secondaire' },
                          { key: 'bgPrimary', label: 'Fond principal' },
                          { key: 'bgCard', label: 'Fond des cartes' },
                          { key: 'textPrimary', label: 'Texte principal' },
                        ] as const
                      ).map(field => (
                        <label key={field.key} className="profile-color-item">
                          <span className="profile-color-label">{field.label}</span>
                          <div className="profile-color-input-wrap">
                            <input
                              type="color"
                              value={customDraft[field.key]}
                              onChange={e =>
                                setCustomDraft(prev => ({ ...prev, [field.key]: e.target.value }))
                              }
                              aria-label={field.label}
                            />
                            <span className="profile-color-hex">{customDraft[field.key].toUpperCase()}</span>
                          </div>
                        </label>
                      ))}
                    </div>

                    <div
                      className="profile-theme-preview"
                      style={buildCustomCssVars(customDraft) as React.CSSProperties}
                    >
                      <div className="profile-theme-preview-card">
                        <div className="profile-theme-preview-head">
                          <span className="profile-theme-preview-badge">Aperçu en direct</span>
                          <span className="profile-theme-preview-dot" />
                        </div>
                        <strong>Smik Party — Ma Palette</strong>
                        <p>Voici le rendu des cartes, textes et bordures.</p>
                        <div className="profile-theme-preview-actions">
                          <span className="profile-theme-preview-btn">Bouton principal</span>
                          <span className="profile-theme-preview-pill">Secondaire</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="profile-settings-actions">
                    <button
                      type="button"
                      className="profile-btn-primary"
                      onClick={() => {
                        themeManager.setCustomTheme(customDraft, true)
                        setThemeMsg('Thème personnalisé enregistré et appliqué !')
                        setTimeout(() => setThemeMsg(''), 3000)
                      }}
                    >
                      Enregistrer & Appliquer
                    </button>
                    <button
                      type="button"
                      className="profile-btn-danger"
                      onClick={() => {
                        themeManager.resetCustomTheme()
                        setCustomDraft({ ...DEFAULT_CUSTOM_THEME })
                        setThemeMsg('Thème personnalisé réinitialisé.')
                        setTimeout(() => setThemeMsg(''), 3000)
                      }}
                    >
                      Réinitialiser
                    </button>
                  </div>
                </div>
              </div>

              {/* Avatar Card */}
              <div className="profile-settings-card">
                <h2 className="section-title">📷 Photo de profil</h2>
                <p className="profile-settings-desc">
                  Importez une image depuis votre appareil ou collez l'URL d'une image.
                </p>

                {avatarMsg && (
                  <div className="template-alert template-alert--success fade-in" style={{ margin: '0 0 14px 0' }}>
                    <IconCheck /> {avatarMsg}
                  </div>
                )}
                {avatarErr && (
                  <div className="template-alert template-alert--error fade-in" style={{ margin: '0 0 14px 0' }}>
                    <IconAlertCircle /> {avatarErr}
                  </div>
                )}

                <div className="profile-avatar-preview-row">
                  {avatarInput ? (
                    <img src={avatarInput} alt="Aperçu avatar" className="profile-avatar-preview" />
                  ) : (
                    <div className="profile-avatar-preview profile-avatar-preview--empty">
                      <IconUser />
                    </div>
                  )}
                  <label className="profile-file-label">
                    📁 Choisir un fichier
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleAvatarFileChange}
                      hidden
                    />
                  </label>
                </div>

                <div className="profile-form-group">
                  <label htmlFor="profile-avatar-url">Ou URL de l'image</label>
                  <input
                    id="profile-avatar-url"
                    type="text"
                    className="profile-input"
                    placeholder="https://exemple.com/mon-avatar.png"
                    value={avatarInput}
                    onChange={e => setAvatarInput(e.target.value)}
                  />
                </div>

                <div className="profile-settings-actions">
                  <button
                    type="button"
                    className="profile-btn-primary"
                    disabled={isSavingAvatar}
                    onClick={() => handleSaveAvatar()}
                  >
                    {isSavingAvatar ? 'Enregistrement...' : 'Enregistrer la photo'}
                  </button>
                  {(profile.avatarUrl || avatarInput) && (
                    <button
                      type="button"
                      className="profile-btn-danger"
                      disabled={isSavingAvatar}
                      onClick={() => handleSaveAvatar(null)}
                    >
                      Supprimer
                    </button>
                  )}
                </div>
              </div>

              {/* Password Reset Card */}
              <div className="profile-settings-card">
                <h2 className="section-title">🔐 Réinitialiser le mot de passe</h2>
                <p className="profile-settings-desc">
                  Modifiez votre mot de passe actuel (minimum 6 caractères).
                </p>

                {passwordMsg && (
                  <div className="template-alert template-alert--success fade-in" style={{ margin: '0 0 14px 0' }}>
                    <IconCheck /> {passwordMsg}
                  </div>
                )}
                {passwordErr && (
                  <div className="template-alert template-alert--error fade-in" style={{ margin: '0 0 14px 0' }}>
                    <IconAlertCircle /> {passwordErr}
                  </div>
                )}

                <form className="profile-form" onSubmit={handleChangePassword}>
                  <div className="profile-form-group">
                    <label htmlFor="profile-current-password">Mot de passe actuel</label>
                    <input
                      id="profile-current-password"
                      type="password"
                      className="profile-input"
                      value={currentPassword}
                      onChange={e => setCurrentPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="profile-form-group">
                    <label htmlFor="profile-new-password">Nouveau mot de passe</label>
                    <input
                      id="profile-new-password"
                      type="password"
                      className="profile-input"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      minLength={6}
                      required
                    />
                  </div>
                  <div className="profile-form-group">
                    <label htmlFor="profile-confirm-password">Confirmer le nouveau mot de passe</label>
                    <input
                      id="profile-confirm-password"
                      type="password"
                      className="profile-input"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      minLength={6}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="profile-btn-primary"
                    disabled={isSavingPassword || !currentPassword || !newPassword || !confirmPassword}
                  >
                    {isSavingPassword ? 'Mise à jour...' : 'Mettre à jour le mot de passe'}
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
