import type { CheckIn, PrayerStore, Registration, SlotChoice } from './types'
import { normalizeSlots } from './watches'

export const STORE_KEY = 'hod-protocol-100-hours-prayer'
const NAME_KEY = 'hod-protocol-100-hours-prayer-name'
const CHECKIN_KEY = 'hod-protocol-100-hours-prayer-checkins'

function emptyStore(): PrayerStore {
  return { registrations: {} }
}

export function loadStore(): PrayerStore {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return emptyStore()
    const parsed = JSON.parse(raw) as PrayerStore
    if (!parsed || typeof parsed !== 'object' || !parsed.registrations) return emptyStore()
    const registrations: PrayerStore['registrations'] = {}
    for (const [name, registration] of Object.entries(parsed.registrations)) {
      registrations[name] = {
        ...registration,
        slots: normalizeSlots(registration.slots ?? []),
      }
    }
    return { registrations }
  } catch {
    return emptyStore()
  }
}

export function saveStore(store: PrayerStore): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(store))
}

export function loadRememberedName(): string {
  return localStorage.getItem(NAME_KEY) ?? ''
}

export function saveRememberedName(name: string): void {
  if (name) localStorage.setItem(NAME_KEY, name)
  else localStorage.removeItem(NAME_KEY)
}

export function upsertRegistration(name: string, slots: SlotChoice[]): Registration {
  const store = loadStore()
  const registration: Registration = {
    name,
    slots: normalizeSlots(slots).sort((a, b) => a.watchId - b.watchId || a.offsetMin - b.offsetMin),
    updatedAt: new Date().toISOString(),
  }
  store.registrations[name] = registration
  saveStore(store)
  saveRememberedName(name)
  return registration
}

export function getRegistration(name: string): Registration | undefined {
  return loadStore().registrations[name]
}

export function listRegistrations(): Registration[] {
  return Object.values(loadStore().registrations).sort((a, b) => a.name.localeCompare(b.name))
}

export function replaceRegistrations(registrations: Registration[]): Registration[] {
  const store = emptyStore()
  for (const registration of registrations) {
    store.registrations[registration.name] = {
      ...registration,
      slots: normalizeSlots(registration.slots ?? []),
    }
  }
  saveStore(store)
  return listRegistrations()
}

export function mergeRegistrations(remote: Registration[]): Registration[] {
  const local = loadStore()
  for (const registration of remote) {
    const current = local.registrations[registration.name]
    if (!current || current.updatedAt <= registration.updatedAt) {
      local.registrations[registration.name] = {
        ...registration,
        slots: normalizeSlots(registration.slots ?? []),
      }
    }
  }
  saveStore(local)
  return listRegistrations()
}

export function listCheckIns(): CheckIn[] {
  try {
    const raw = localStorage.getItem(CHECKIN_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as CheckIn[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveCheckIns(checkIns: CheckIn[]): CheckIn[] {
  localStorage.setItem(CHECKIN_KEY, JSON.stringify(checkIns))
  return checkIns
}

export function mergeCheckIns(remote: CheckIn[]): CheckIn[] {
  const byKey = new Map<string, CheckIn>()
  for (const row of [...listCheckIns(), ...remote]) {
    byKey.set(`${row.name}:${row.watchId}`, row)
  }
  return saveCheckIns([...byKey.values()])
}
