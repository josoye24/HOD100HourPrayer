import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

type Registration = {
  name: string
  slots: unknown[]
  updatedAt: string
}

const LOCAL_STORE = resolve('.local-registrations.json')

function readLocalStore(): Record<string, Record<string, Registration>> {
  try {
    return JSON.parse(readFileSync(LOCAL_STORE, 'utf8')) as Record<string, Record<string, Registration>>
  } catch {
    return { protocol: {}, prayer: {} }
  }
}

function writeLocalStore(store: Record<string, Record<string, Registration>>): void {
  mkdirSync(dirname(LOCAL_STORE), { recursive: true })
  writeFileSync(LOCAL_STORE, JSON.stringify(store, null, 2))
}

function localRegistrationsApi(): Plugin {
  return {
    name: 'local-registrations-api',
    configureServer(server) {
      server.middlewares.use('/api/registrations', (req, res) => {
        const url = new URL(req.url ?? '', 'http://127.0.0.1')
        const send = (status: number, body: unknown) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }

        if (req.method === 'GET') {
          const groupParam = url.searchParams.get('group')
          if (groupParam !== 'protocol' && groupParam !== 'prayer') {
            send(400, { ok: false, message: 'Missing group' })
            return
          }
          const store = readLocalStore()
          const registrations = Object.values(store[groupParam] ?? {}).sort((a, b) =>
            a.name.localeCompare(b.name),
          )
          send(200, { ok: true, registrations })
          return
        }

        if (req.method === 'POST') {
          const chunks: Buffer[] = []
          req.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
          req.on('end', () => {
            try {
              const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
                group?: string
                name?: string
                slots?: unknown[]
                updatedAt?: string
              }
              const group = body.group === 'prayer' || body.group === 'protocol' ? body.group : null
              const name = (body.name ?? '').trim()
              if (!group || !name || !Array.isArray(body.slots)) {
                send(400, { ok: false, message: 'Missing group, name, or slots' })
                return
              }
              const store = readLocalStore()
              store[group] ??= {}
              store[group][name] = {
                name,
                slots: body.slots,
                updatedAt: body.updatedAt || new Date().toISOString(),
              }
              writeLocalStore(store)
              const registrations = Object.values(store[group]).sort((a, b) =>
                a.name.localeCompare(b.name),
              )
              send(200, { ok: true, registrations })
            } catch {
              send(400, { ok: false, message: 'Invalid JSON' })
            }
          })
          return
        }

        send(405, { ok: false, message: 'Method not allowed' })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), localRegistrationsApi()],
})
