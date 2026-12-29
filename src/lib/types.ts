export type CoverageKind = 'hour' | 'full'

export interface Watch {
  id: number
  startMs: number
  endMs: number
  durationMin: number
  dayKey: string
}

export interface SlotChoice {
  watchId: number
  kind: CoverageKind
  /** Minutes from the watch start. */
  offsetMin: number
  durationMin: number
}

export interface Registration {
  name: string
  slots: SlotChoice[]
  updatedAt: string
}

export interface CheckIn {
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

export interface PrayerStore {
  registrations: Record<string, Registration>
}
