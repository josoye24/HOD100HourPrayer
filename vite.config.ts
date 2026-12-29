import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

type Handler = (request: Request) => Promise<Response>

const API_ROUTES = ['/api/registrations', '/api/checkins']

function readBody(req: { on: (event: string, cb: (chunk: Buffer) => void) => void }): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function sheetsApi(): Plugin {
  return {
    name: 'sheets-api',
    configureServer(server) {
      for (const route of API_ROUTES) {
        server.middlewares.use(route, (req, res) => {
          void (async () => {
            try {
              const handlers = (await server.ssrLoadModule(`${route}.ts`)) as Record<string, Handler>
              const method = req.method ?? 'GET'
              const handler = handlers[method]
              if (!handler) {
                res.statusCode = 405
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify({ ok: false, message: 'Method not allowed' }))
                return
              }
              const body = method === 'POST' ? await readBody(req) : undefined
              const response = await handler(
                new Request(`http://localhost${route}${req.url ?? ''}`, {
                  method,
                  headers: { 'Content-Type': 'application/json' },
                  body,
                }),
              )
              res.statusCode = response.status
              response.headers.forEach((value, key) => res.setHeader(key, value))
              res.end(await response.text())
            } catch (error) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(
                JSON.stringify({
                  ok: false,
                  message: error instanceof Error ? error.message : 'Local API failed',
                }),
              )
            }
          })()
        })
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (env.SHEETS_URL) process.env.SHEETS_URL = env.SHEETS_URL
  return {
    plugins: [react(), sheetsApi()],
  }
})
