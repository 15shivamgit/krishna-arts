import { prisma } from '../config/db.js'

export async function getHealth(req, res) {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ success: true, data: { server: 'ok', database: 'ok' }, message: 'Healthy' })
  } catch (err) {
    console.error('Health check failed:', err.message)
    res.status(503).json({ success: false, data: null, message: 'Database not reachable' })
  }
}
