import type { Registration, SlotChoice } from './types'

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

export async function fetchRemoteRegistrations(group: 'protocol' | 'prayer'): Promise<Registration[]> {
  const response = await fetch(`/api/registrations?group=${encodeURIComponent(group)}`, {
    cache: 'no-store',
  })
  const data = await readJson(response)
  return Array.isArray(data.registrations) ? data.registrations : []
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
