import { get, list, put } from '@vercel/blob'

type SlotChoice = {
  watchId: number
  kind: 'hour' | 'full'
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

type CheckInRecord = {
  name: string
  checkIns: CheckIn[]
}

type ListedBlob = {
  pathname: string
  url: string
}

const GROUPS = new Set(['protocol'])
const ACCESS = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private'
const CHURCH_LAT = 6.6217482
const CHURCH_LNG = 3.3459773
const GEOFENCE_RADIUS_M = 80
const EVENT_START_MS = Date.parse('2026-12-27T17:00:00+01:00')
const FULL_WATCH_MIN = 180
const CHECKIN_EARLY_MIN = 30
const EARTH_RADIUS_M = 6_371_000

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}

function groupFrom(value: string | null): string | null {
  const group = (value ?? '').trim().toLowerCase()
  return GROUPS.has(group) ? group : null
}

function blobPath(prefix: string, group: string, name: string): string {
  return `${prefix}/${group}/${Buffer.from(name, 'utf8').toString('base64url')}.json`
}

function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const lat1 = toRad(aLat)
  const lat2 = toRad(bLat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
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

async function readJsonBlob<T>(blob: ListedBlob): Promise<T | null> {
  const candidates = [blob.url, blob.pathname]
  try {
    candidates.push(decodeURIComponent(blob.pathname))
  } catch {
    // Keep the original pathname if it is not encoded.
  }

  for (const candidate of candidates) {
    try {
      const result = await get(candidate, { access: ACCESS, useCache: false })
      if (!result || result.statusCode === 304 || !result.stream) continue
      return JSON.parse(await new Response(result.stream).text()) as T
    } catch {
      // Try the next locator.
    }
  }
  return null
}

async function listPrefix(prefix: string): Promise<ListedBlob[]> {
  const blobs: ListedBlob[] = []
  let cursor: string | undefined
  do {
    const page = await list({ prefix, cursor })
    blobs.push(...page.blobs)
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return blobs
}

async function findRegistration(group: string, name: string): Promise<Registration | null> {
  const blobs = await listPrefix(`registrations/${group}/`)
  for (const blob of blobs) {
    const registration = await readJsonBlob<Registration>(blob)
    if (registration?.name === name && Array.isArray(registration.slots)) return registration
  }
  return null
}

async function listCheckIns(group: string): Promise<CheckIn[]> {
  const checkIns: CheckIn[] = []
  const blobs = await listPrefix(`checkins/${group}/`)
  for (const blob of blobs) {
    const record = await readJsonBlob<CheckInRecord>(blob)
    if (record?.name && Array.isArray(record.checkIns)) checkIns.push(...record.checkIns)
  }
  return checkIns.sort((a, b) => a.checkedInAt.localeCompare(b.checkedInAt) || a.name.localeCompare(b.name))
}

export async function GET(request: Request): Promise<Response> {
  const group = groupFrom(new URL(request.url).searchParams.get('group'))
  if (!group) return json({ ok: false, message: 'Missing group' }, 400)
  try {
    return json({ ok: true, checkIns: await listCheckIns(group) })
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not load check-ins' },
      500,
    )
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as {
      group?: string
      name?: string
      watchId?: number
      latitude?: number
      longitude?: number
      accuracy?: number
    }
    const group = groupFrom(body.group ?? null)
    const name = (body.name ?? '').trim()
    const watchId = Number(body.watchId)
    const latitude = Number(body.latitude)
    const longitude = Number(body.longitude)
    const accuracy = Number(body.accuracy)

    if (!group || !name || !Number.isFinite(watchId)) {
      return json({ ok: false, message: 'Missing check-in details' }, 400)
    }
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return json({ ok: false, message: 'Location is required to check in' }, 400)
    }

    const distanceM = haversineMeters(latitude, longitude, CHURCH_LAT, CHURCH_LNG)
    if (distanceM > GEOFENCE_RADIUS_M) {
      return json(
        {
          ok: false,
          message: 'You are not at the church. Move onto the church premises, then check in.',
          distanceM,
        },
        403,
      )
    }

    const registration = await findRegistration(group, name)
    if (!registration) {
      return json({ ok: false, message: 'Save your prayer watches before checking in.' }, 400)
    }
    const bounds = watchPledgeBounds(registration.slots, watchId)
    if (!bounds) {
      return json({ ok: false, message: 'This watch is not on your saved list.' }, 400)
    }

    const nowMs = Date.now()
    if (nowMs < bounds.startMs - CHECKIN_EARLY_MIN * 60_000) {
      return json({ ok: false, message: 'Check-in for this watch is not open yet.' }, 400)
    }
    if (nowMs > bounds.endMs) {
      return json({ ok: false, message: 'Check-in for this watch has closed.' }, 400)
    }

    const existing = (await listCheckIns(group)).filter((row) => row.name === name)
    const already = existing.find((row) => row.watchId === watchId)
    if (already) {
      return json({ ok: true, checkIn: already, checkIns: await listCheckIns(group) })
    }

    const checkIn: CheckIn = {
      name,
      watchId,
      offsetMin: bounds.offsetMin,
      durationMin: bounds.durationMin,
      checkedInAt: new Date().toISOString(),
      latitude,
      longitude,
      accuracy: Number.isFinite(accuracy) ? accuracy : 0,
      distanceM,
    }
    const record: CheckInRecord = { name, checkIns: [...existing, checkIn] }
    await put(blobPath('checkins', group, name), JSON.stringify(record), {
      access: ACCESS,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
      cacheControlMaxAge: 60,
    })
    return json({ ok: true, checkIn, checkIns: await listCheckIns(group) })
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not save check-in' },
      500,
    )
  }
}
