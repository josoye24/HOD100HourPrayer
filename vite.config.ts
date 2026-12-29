import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

type SlotChoice = {
  watchId: number
  kind?: string
  offsetMin: number
  durationMin: number
}

type Registration = {
  name: string
  slots: SlotChoice[]
  updatedAt: string
}

type CheckIn = {
  name: string
  watchId: number
  offsetMin: number
  durationMin: number
  checkedInAt: string
  latitude: number
  longitude: number
  accuracy: number
  distanceM: number
}

const LOCAL_STORE = resolve('.local-registrations.json')
const LOCAL_CHECKINS = resolve('.local-checkins.json')
const CHURCH_LAT = 6.6217482
const CHURCH_LNG = 3.3459773
const GEOFENCE_RADIUS_M = 80
const EVENT_START_MS = Date.parse('2026-12-27T17:00:00+01:00')
const FULL_WATCH_MIN = 180
const CHECKIN_EARLY_MIN = 30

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

function readLocalCheckIns(): Record<string, Record<string, CheckIn[]>> {
  try {
    return JSON.parse(readFileSync(LOCAL_CHECKINS, 'utf8')) as Record<string, Record<string, CheckIn[]>>
  } catch {
    return { protocol: {} }
  }
}

function writeLocalCheckIns(store: Record<string, Record<string, CheckIn[]>>): void {
  writeFileSync(LOCAL_CHECKINS, JSON.stringify(store, null, 2))
}

function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const lat1 = toRad(aLat)
  const lat2 = toRad(bLat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

function slotStartMs(watchId: number, offsetMin: number): number {
  return EVENT_START_MS + (watchId - 1) * FULL_WATCH_MIN * 60_000 + offsetMin * 60_000
}

function watchPledgeBounds(slots: SlotChoice[], watchId: number) {
  const pledged = slots.filter((slot) => slot.watchId === watchId)
  if (pledged.length === 0) return null
  const startMs = Math.min(...pledged.map((slot) => slotStartMs(slot.watchId, slot.offsetMin)))
  const endMs = Math.max(
    ...pledged.map((slot) => slotStartMs(slot.watchId, slot.offsetMin) + slot.durationMin * 60_000),
  )
  const watchStartMs = EVENT_START_MS + (watchId - 1) * FULL_WATCH_MIN * 60_000
  return {
    startMs,
    endMs,
    offsetMin: Math.round((startMs - watchStartMs) / 60_000),
    durationMin: Math.round((endMs - startMs) / 60_000),
  }
}

function readBody(req: { on: (event: string, cb: (chunk: Buffer) => void) => void }): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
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
          void readBody(req).then((raw) => {
            try {
              const body = JSON.parse(raw) as {
                group?: string
                name?: string
                slots?: SlotChoice[]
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

      server.middlewares.use('/api/checkins', (req, res) => {
        const url = new URL(req.url ?? '', 'http://127.0.0.1')
        const send = (status: number, body: unknown) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }

        const listCheckIns = () =>
          Object.values(readLocalCheckIns().protocol ?? {})
            .flat()
            .sort((a, b) => a.checkedInAt.localeCompare(b.checkedInAt) || a.name.localeCompare(b.name))

        if (req.method === 'GET') {
          if (url.searchParams.get('group') !== 'protocol') {
            send(400, { ok: false, message: 'Missing group' })
            return
          }
          send(200, { ok: true, checkIns: listCheckIns() })
          return
        }

        if (req.method === 'POST') {
          void readBody(req).then((raw) => {
            try {
              const body = JSON.parse(raw) as {
                group?: string
                name?: string
                watchId?: number
                latitude?: number
                longitude?: number
                accuracy?: number
              }
              const name = (body.name ?? '').trim()
              const watchId = Number(body.watchId)
              const latitude = Number(body.latitude)
              const longitude = Number(body.longitude)
              if (body.group !== 'protocol' || !name || !Number.isFinite(watchId)) {
                send(400, { ok: false, message: 'Missing check-in details' })
                return
              }
              const distanceM = haversineMeters(latitude, longitude, CHURCH_LAT, CHURCH_LNG)
              if (distanceM > GEOFENCE_RADIUS_M) {
                send(403, {
                  ok: false,
                  message: 'You are not at the church. Move onto the church premises, then check in.',
                  distanceM,
                })
                return
              }
              const registration = readLocalStore().protocol?.[name]
              if (!registration) {
                send(400, { ok: false, message: 'Save your prayer watches before checking in.' })
                return
              }
              const bounds = watchPledgeBounds(registration.slots ?? [], watchId)
              if (!bounds) {
                send(400, { ok: false, message: 'This watch is not on your saved list.' })
                return
              }
              const nowMs = Date.now()
              if (nowMs < bounds.startMs - CHECKIN_EARLY_MIN * 60_000) {
                send(400, { ok: false, message: 'Check-in for this watch is not open yet.' })
                return
              }
              if (nowMs > bounds.endMs) {
                send(400, { ok: false, message: 'Check-in for this watch has closed.' })
                return
              }
              const store = readLocalCheckIns()
              store.protocol ??= {}
              const existing = store.protocol[name] ?? []
              const already = existing.find((row) => row.watchId === watchId)
              if (already) {
                send(200, { ok: true, checkIn: already, checkIns: listCheckIns() })
                return
              }
              const checkIn: CheckIn = {
                name,
                watchId,
                offsetMin: bounds.offsetMin,
                durationMin: bounds.durationMin,
                checkedInAt: new Date().toISOString(),
                latitude,
                longitude,
                accuracy: Number(body.accuracy) || 0,
                distanceM,
              }
              store.protocol[name] = [...existing, checkIn]
              writeLocalCheckIns(store)
              send(200, { ok: true, checkIn, checkIns: listCheckIns() })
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
