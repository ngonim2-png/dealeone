import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { attachUser } from './lib/auth'
import { authRouter } from './routes/auth'
import { usersRouter } from './routes/users'
import { listingsRouter } from './routes/listings'
import { offersRouter } from './routes/offers'
import { conversationsRouter } from './routes/conversations'
import { wishlistRouter } from './routes/wishlist'
import { buyerRequestsRouter } from './routes/buyerRequests'

const app = express()

app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(',') ?? '*',
  }),
)
app.use(express.json())
app.use(attachUser)

app.get('/health', (_req, res) => res.json({ ok: true }))

app.use('/api/auth', authRouter)
app.use('/api/users', usersRouter)
app.use('/api/listings', listingsRouter)
app.use('/api/offers', offersRouter)
app.use('/api/conversations', conversationsRouter)
app.use('/api/wishlist', wishlistRouter)
app.use('/api/buyer-requests', buyerRequestsRouter)

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` })
})

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
})

const port = Number(process.env.PORT) || 4000
app.listen(port, () => {
  console.log(`DEALEONE API listening on http://localhost:${port}`)
})
