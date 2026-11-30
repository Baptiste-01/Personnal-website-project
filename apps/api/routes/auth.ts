import Elysia from 'elysia'
import bcrypt from 'bcryptjs'
import prisma from '../lib/prisma'

/* ─── Helpers ─── */
const SALT_ROUNDS = 10
const SESSION_TTL_DAYS = 30

function sessionExpiresAt(): Date {
  const d = new Date()
  d.setDate(d.getDate() + SESSION_TTL_DAYS)
  return d
}

function generateToken(): string {
  // 48 random bytes → 96 hex chars
  const arr = new Uint8Array(48)
  crypto.getRandomValues(arr)
  return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('')
}

/** Validate username format: 3-20 chars, letters/digits/hyphens/underscores */
function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_-]{3,20}$/.test(username)
}

/* ─── Route ─── */
export const authRoute = new Elysia({ prefix: '/auth' })

  /* ── Registration ──────────────────────────────── */
  .post('/register', async ({ body, set }) => {
    const { username, password } = body as { username?: string; password?: string }

    // Field validation
    if (!username || !password) {
      set.status = 400
      return { error: 'Pseudo et mot de passe requis.' }
    }
    if (!isValidUsername(username)) {
      set.status = 400
      return { error: 'Pseudo invalide. 3-20 caractères, lettres/chiffres/tiret/underscore uniquement.' }
    }
    if (password.length < 6) {
      set.status = 400
      return { error: 'Le mot de passe doit faire au moins 6 caractères.' }
    }

    // Check username uniqueness (case-insensitive)
    const existing = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
    })
    if (existing) {
      set.status = 409
      return { error: 'Ce pseudo est déjà utilisé.' }
    }

    // Account creation
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)
    const user = await prisma.user.create({
      data: {
        username: username.toLowerCase(),
        displayName: username,
        passwordHash,
      },
    })

    // Session creation
    const token = generateToken()
    await prisma.session.create({
      data: {
        token,
        userId: user.id,
        expiresAt: sessionExpiresAt(),
      },
    })

    set.status = 201
    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        level: user.level,
        xp: user.xp,
        isAdmin: user.isAdmin,
      },
    }
  })

  /* ── Login ────────────────────────────────────── */
  .post('/login', async ({ body, set }) => {
    const { username, password } = body as { username?: string; password?: string }

    if (!username || !password) {
      set.status = 400
      return { error: 'Pseudo et mot de passe requis.' }
    }

    const user = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
    })

    if (!user) {
      set.status = 401
      return { error: 'Pseudo ou mot de passe incorrect.' }
    }

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) {
      set.status = 401
      return { error: 'Pseudo ou mot de passe incorrect.' }
    }

    // New session
    const token = generateToken()
    await prisma.session.create({
      data: {
        token,
        userId: user.id,
        expiresAt: sessionExpiresAt(),
      },
    })

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        level: user.level,
        xp: user.xp,
        totalPoints: user.totalPoints,
        gamesPlayed: user.gamesPlayed,
        gamesWon: user.gamesWon,
        isAdmin: user.isAdmin,
      },
    }
  })

  /* ── Logout ───────────────────────────────────── */
  .post('/logout', async ({ headers, set }) => {
    const token = (headers['authorization'] ?? '').replace('Bearer ', '')
    if (!token) {
      set.status = 400
      return { error: 'Token manquant.' }
    }
    await prisma.session.deleteMany({ where: { token } })
    return { success: true }
  })

  /* ── Current Profile (Me) ─────────────────────── */
  .get('/me', async ({ headers, set }) => {
    const token = (headers['authorization'] ?? '').replace('Bearer ', '')
    if (!token) {
      set.status = 401
      return { error: 'Non authentifié.' }
    }

    const session = await prisma.session.findUnique({
      where: { token },
      include: {
        user: {
          include: {
            achievements: {
              include: { achievement: true },
              orderBy: { unlockedAt: 'desc' },
              take: 5,
            },
          },
        },
      },
    })

    if (!session || session.expiresAt < new Date()) {
      if (session) await prisma.session.delete({ where: { token } })
      set.status = 401
      return { error: 'Session expirée. Reconnectez-vous.' }
    }

    const { user } = session
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      isAdmin: user.isAdmin,
      level: user.level,
      xp: user.xp,
      totalPoints: user.totalPoints,
      gamesPlayed: user.gamesPlayed,
      gamesWon: user.gamesWon,
      recentAchievements: user.achievements.map(ua => ({
        key: ua.achievement.key,
        name: ua.achievement.name,
        icon: ua.achievement.icon,
        unlockedAt: ua.unlockedAt,
      })),
      createdAt: user.createdAt,
    }
  })

  /* ── Update Profile (Avatar / Bio) ────────────── */
  .put('/profile', async ({ headers, body, set }) => {
    const token = (headers['authorization'] ?? '').replace('Bearer ', '')
    if (!token) {
      set.status = 401
      return { error: 'Non authentifié.' }
    }

    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true },
    })
    if (!session || session.expiresAt < new Date()) {
      if (session) await prisma.session.delete({ where: { token } })
      set.status = 401
      return { error: 'Session expirée. Reconnectez-vous.' }
    }

    const { avatarUrl, bio } = (body || {}) as {
      avatarUrl?: string | null
      bio?: string | null
    }

    let nextAvatarUrl: string | null | undefined = undefined
    if (avatarUrl !== undefined) {
      if (avatarUrl === null || avatarUrl.trim() === '') {
        nextAvatarUrl = null
      } else {
        const trimmed = avatarUrl.trim()
        const isHttp = /^https?:\/\/.+/i.test(trimmed)
        const isDataImg = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)
        if (!isHttp && !isDataImg) {
          set.status = 400
          return { error: 'Format d’image invalide. Utilisez une URL http(s) ou une image valide.' }
        }
        if (trimmed.length > 700_000) {
          set.status = 400
          return { error: 'Image trop volumineuse (max 500 Ko).' }
        }
        nextAvatarUrl = trimmed
      }
    }

    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        ...(nextAvatarUrl !== undefined ? { avatarUrl: nextAvatarUrl } : {}),
        ...(bio !== undefined ? { bio: bio ? bio.trim().slice(0, 240) : null } : {}),
      },
    })

    return {
      success: true,
      user: {
        id: updated.id,
        username: updated.username,
        displayName: updated.displayName,
        avatarUrl: updated.avatarUrl,
        bio: updated.bio,
        isAdmin: updated.isAdmin,
        level: updated.level,
        xp: updated.xp,
        totalPoints: updated.totalPoints,
        gamesPlayed: updated.gamesPlayed,
        gamesWon: updated.gamesWon,
      },
    }
  })

  /* ── Change / Reset Password ──────────────────── */
  .put('/password', async ({ headers, body, set }) => {
    const token = (headers['authorization'] ?? '').replace('Bearer ', '')
    if (!token) {
      set.status = 401
      return { error: 'Non authentifié.' }
    }

    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true },
    })
    if (!session || session.expiresAt < new Date()) {
      if (session) await prisma.session.delete({ where: { token } })
      set.status = 401
      return { error: 'Session expirée. Reconnectez-vous.' }
    }

    const { currentPassword, newPassword } = (body || {}) as {
      currentPassword?: string
      newPassword?: string
    }

    if (!currentPassword || !newPassword) {
      set.status = 400
      return { error: 'Mot de passe actuel et nouveau mot de passe requis.' }
    }
    if (newPassword.length < 6) {
      set.status = 400
      return { error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' }
    }

    const valid = await bcrypt.compare(currentPassword, session.user.passwordHash)
    if (!valid) {
      set.status = 401
      return { error: 'Mot de passe actuel incorrect.' }
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS)
    await prisma.user.update({
      where: { id: session.user.id },
      data: { passwordHash },
    })

    return {
      success: true,
      message: 'Mot de passe mis à jour avec succès.',
    }
  })
