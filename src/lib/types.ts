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

export interface PrayerStore {
  registrations: Record<string, Registration>
}
