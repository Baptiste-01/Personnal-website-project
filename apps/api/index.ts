import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { speedsmikRoutes } from './games/speedsmik'
import { codenamesRoutes } from './games/codenames'
import { unoRoutes } from './games/uno'
import { authRoute } from './routes/auth'
import { adminUsersRoute } from './routes/adminUsers'
import prisma from './lib/prisma'
import { bootstrapDatabase } from './lib/bootstrap'

// Auto-bootstrap database on server start (admin, questions, arenas, cleanup)
bootstrapDatabase().catch(err => {
  console.warn('⚠️ [Bootstrap Error]:', err)
})

/* ─── Graceful shutdown ──────────────────────────────────────── */
process.on('beforeExit', async () => {
  await prisma.$disconnect()
})

/* ─── App ────────────────────────────────────────────────────── */
const app = new Elysia()
  .use(
    cors({
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
      credentials: true,
    })
  )

  /* Health check */
  .get('/', async () => {
    let dbStatus = 'disconnected'
    try {
      await prisma.$queryRaw`SELECT 1`
      dbStatus = 'connected'
    } catch {
      dbStatus = 'disconnected'
    }
    return {
      name: 'Smik Party API',
      status: 'online',
      db: dbStatus,
      serverTime: new Date().toISOString(),
    }
  })
  .get('/health', async () => {
    let dbStatus = 'disconnected'
    try {
      await prisma.$queryRaw`SELECT 1`
      dbStatus = 'connected'
    } catch {
      dbStatus = 'disconnected'
    }
    return {
      status: dbStatus === 'connected' ? 'ok' : 'degraded',
      db: dbStatus,
      serverTime: new Date().toISOString(),
    }
  })

  /* Routes */
  .use(authRoute)
  .use(adminUsersRoute)
  .use(speedsmikRoutes)
  .use(codenamesRoutes)
  .use(unoRoutes)

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000
const hostname = process.env.HOST || '0.0.0.0'

app.listen({ port, hostname })

console.log(`✅ Smik Party API running at http://${hostname}:${port}`)
console.log(`   → DB: postgresql (Prisma)`)
console.log(`   → Import Excel: POST http://localhost:${port}/admin/import`)
console.log(`   → Template:     GET  http://localhost:${port}/admin/template`)
console.log(`   → Stats:        GET  http://localhost:${port}/admin/stats`)