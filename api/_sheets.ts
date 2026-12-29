const SHEETS_URL =
  process.env.SHEETS_URL ||
  'https://script.google.com/macros/s/AKfycbw9I-yfPhbSkCGIbRWk33BUx29YM6O86w9Jsc9xpWnZZaynaKi-q5gZgyxPTmIsSlZVTg/exec'

export type SlotChoice = {
  watchId: number
  kind: 'hour' | 'full'
  offsetMin: number
  durationMin: number
}

export type Registration = {
  name: string
  slots: SlotChoice[]
  updatedAt: string
}

export type CheckIn = {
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

export type SheetData = {
  registrations: Registration[]
  checkIns: CheckIn[]
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}

const CACHE_MS = 20_000
const cache = new Map<string, { data: SheetData; at: number }>()
const pending = new Map<string, Promise<SheetData>>()
const writes = new Map<string, number>()

export async function sheets(body: { action: string; group: string } & Record<string, unknown>): Promise<SheetData> {
  const { group } = body
  if (body.action === 'list') {
    const hit = cache.get(group)
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.data
    const inflight = pending.get(group)
    if (inflight) return inflight
    const version = writes.get(group) ?? 0
    const request = callSheets(body)
      .then((data) => {
        if ((writes.get(group) ?? 0) !== version) return cache.get(group)?.data ?? data
        cache.set(group, { data, at: Date.now() })
        return data
      })
      .finally(() => pending.delete(group))
    pending.set(group, request)
    return request
  }
  const data = await callSheets(body)
  writes.set(group, (writes.get(group) ?? 0) + 1)
  cache.set(group, { data, at: Date.now() })
  return data
}

export async function freshSheets(group: string): Promise<SheetData> {
  cache.delete(group)
  return sheets({ action: 'list', group })
}

async function callSheets(body: Record<string, unknown>): Promise<SheetData> {
  const response = await fetch(SHEETS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    redirect: 'follow',
  })
  const text = await response.text()
  let data: { ok?: boolean; message?: string } & Partial<SheetData>
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Could not reach the Google Sheet. Try again.')
  }
  if (!response.ok || !data.ok) throw new Error(data.message || 'Google Sheet request failed')
  return {
    registrations: Array.isArray(data.registrations) ? data.registrations : [],
    checkIns: Array.isArray(data.checkIns) ? data.checkIns : [],
  }
}
