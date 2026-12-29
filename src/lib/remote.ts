import type { CheckIn, Registration, SlotChoice } from './types'

export function signupGroup(storeKey: string): 'protocol' | 'prayer' {
  return storeKey.includes('protocol') ? 'protocol' : 'prayer'
}

async function readJson(response: Response): Promise<{
  ok?: boolean
  message?: string
  registrations?: Registration[]
  registration?: Registration
}> {
  const data = (await response.json()) as {
    ok?: boolean
    message?: string
    registrations?: Registration[]
    registration?: Registration
  }
  if (!response.ok || data.ok === false) {
    throw new Error(data.message || `Request failed (${response.status})`)
  }
  return data
}

export async function fetchRemoteBoard(
  group: 'protocol' | 'prayer',
): Promise<{ registrations: Registration[]; checkIns: CheckIn[] }> {
  const response = await fetch(`/api/registrations?group=${encodeURIComponent(group)}`, {
    cache: 'no-store',
  })
  const data = (await readJson(response)) as {
    registrations?: Registration[]
    checkIns?: CheckIn[]
  }
  return {
    registrations: Array.isArray(data.registrations) ? data.registrations : [],
    checkIns: Array.isArray(data.checkIns) ? data.checkIns : await fetchRemoteCheckIns(group),
  }
}

export async function saveRemoteRegistration(
  group: 'protocol' | 'prayer',
  name: string,
  slots: SlotChoice[],
  updatedAt: string,
): Promise<Registration[]> {
  const response = await fetch('/api/registrations', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ group, name, slots, updatedAt }),
  })
  const data = await readJson(response)
  return Array.isArray(data.registrations) ? data.registrations : []
}

export async function fetchRemoteCheckIns(group: 'protocol' | 'prayer'): Promise<CheckIn[]> {
  const response = await fetch(`/api/checkins?group=${encodeURIComponent(group)}`, {
    cache: 'no-store',
  })
  const data = (await response.json()) as {
    ok?: boolean
    message?: string
    checkIns?: CheckIn[]
  }
  if (!response.ok || data.ok === false) {
    throw new Error(data.message || `Request failed (${response.status})`)
  }
  return Array.isArray(data.checkIns) ? data.checkIns : []
}

export async function saveRemoteCheckIn(
  group: 'protocol' | 'prayer',
  payload: {
    name: string
    watchId: number
    latitude: number
    longitude: number
    accuracy: number
  },
): Promise<CheckIn[]> {
  const response = await fetch('/api/registrations', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'checkIn', group, ...payload }),
  })
  const data = (await response.json()) as {
    ok?: boolean
    message?: string
    checkIns?: CheckIn[]
  }
  if (!response.ok || data.ok === false) {
    throw new Error(data.message || `Request failed (${response.status})`)
  }
  return Array.isArray(data.checkIns) ? data.checkIns : []
}
