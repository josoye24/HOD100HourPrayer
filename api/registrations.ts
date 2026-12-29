import { handleCheckIn, type CheckInBody } from './_checkin.js'
import { json, sheets, type Registration, type SlotChoice } from './_sheets.js'

const GROUPS = new Set(['protocol', 'prayer'])

function groupFrom(value: string | null): string | null {
  const group = (value ?? '').trim().toLowerCase()
  return GROUPS.has(group) ? group : null
}

export async function GET(request: Request): Promise<Response> {
  const group = groupFrom(new URL(request.url).searchParams.get('group'))
  if (!group) return json({ ok: false, message: 'Missing group' }, 400)
  try {
    const data = await sheets({ action: 'list', group })
    return json({ ok: true, registrations: data.registrations, checkIns: data.checkIns })
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not load registrations' },
      500,
    )
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as CheckInBody & {
      action?: string
      slots?: SlotChoice[]
      updatedAt?: string
    }
    if (body.action === 'checkIn') return await handleCheckIn(body)
    const group = groupFrom(body.group ?? null)
    const name = (body.name ?? '').trim()
    if (!group || !name || !Array.isArray(body.slots)) {
      return json({ ok: false, message: 'Missing group, name, or slots' }, 400)
    }

    const registration: Registration = {
      name,
      slots: body.slots,
      updatedAt: body.updatedAt || new Date().toISOString(),
    }
    const data = await sheets({ action: 'saveSignup', group, ...registration })
    return json({ ok: true, registration, registrations: data.registrations })
  } catch (error) {
    return json(
      { ok: false, message: error instanceof Error ? error.message : 'Could not save registration' },
      500,
    )
  }
}
