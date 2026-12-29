import { freshSheets, json, sheets, type CheckIn, type SlotChoice } from './_sheets.js'

const GROUPS = new Set(['protocol'])
const CHURCH_LAT = 6.6217482
const CHURCH_LNG = 3.3459773
const GEOFENCE_RADIUS_M = 80
const EVENT_START_MS = Date.parse('2026-12-27T17:00:00+01:00')
const FULL_WATCH_MIN = 180
const CHECKIN_EARLY_MIN = 30
const EARTH_RADIUS_M = 6_371_000

function groupFrom(value: string | null): string | null {
  const group = (value ?? '').trim().toLowerCase()
  return GROUPS.has(group) ? group : null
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

export async function listCheckIns(request: Request): Promise<Response> {
  const group = groupFrom(new URL(request.url).searchParams.get('group'))
  if (!group) return json({ ok: false, message: 'Missing group' }, 400)
  try {
    const data = await sheets({ action: 'list', group })
    return json({ ok: true, checkIns: data.checkIns })
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not load check-ins' },
      500,
    )
  }
}

export type CheckInBody = {
  group?: string
  name?: string
  watchId?: number
  latitude?: number
  longitude?: number
  accuracy?: number
}

export async function handleCheckIn(body: CheckInBody): Promise<Response> {
  try {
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

    let current = await sheets({ action: 'list', group })
    let registration = current.registrations.find((row) => row.name === name)
    if (!registration?.slots.some((slot) => slot.watchId === watchId)) {
      current = await freshSheets(group)
      registration = current.registrations.find((row) => row.name === name)
    }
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

    const already = current.checkIns.find((row) => row.name === name && row.watchId === watchId)
    if (already) {
      return json({ ok: true, checkIn: already, checkIns: current.checkIns })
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
    const saved = await sheets({ action: 'saveCheckIn', group, checkIn })
    return json({ ok: true, checkIn, checkIns: saved.checkIns })
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not save check-in' },
      500,
    )
  }
}
