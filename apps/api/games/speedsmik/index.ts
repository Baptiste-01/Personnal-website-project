import { Elysia } from 'elysia'
import prisma from '../../lib/prisma'
import { arenasRoute } from './routes/arenas'
import { arenaWs } from './routes/arenaWs'
import { importRoute } from './routes/import'
import { questionsRoute } from './routes/questions'
import { templatesRoute } from './routes/templates'
import { roomManager } from './ws/roomManager'

export { roomManager }

export const speedsmikRoutes = new Elysia()
  .use(templatesRoute)
  .use(questionsRoute)
  .use(arenasRoute)
  .use(importRoute)
  .use(arenaWs)
  /* Legacy alias /rooms → /arenas */
  .get('/rooms', async () => {
    const arenas = await prisma.arena.findMany({ orderBy: { createdAt: 'asc' } })
    return arenas.map(a => {
      const room = roomManager.get(a.id)
      const activePlayers = room ? room.getActivePlayerCount() : (a.players || 0)
      return {
        ...a,
        players: activePlayers,
        status: room ? (activePlayers === 0 ? 'waiting' : room.status) : a.status,
      }
    })
  })
  .get('/rooms/:id', async ({ params, set }) => {
    const arena = await prisma.arena.findUnique({ where: { id: params.id } })
    if (!arena) {
      set.status = 404
      return { error: 'Arène introuvable' }
    }
    const room = roomManager.get(arena.id)
    const activePlayers = room ? room.getActivePlayerCount() : (arena.players || 0)
    return {
      ...arena,
      players: activePlayers,
      status: room ? (activePlayers === 0 ? 'waiting' : room.status) : arena.status,
    }
  })
