import type { CoverageKind, SlotChoice, Watch } from './types'

export const TIMEZONE = 'Africa/Lagos'
export const EVENT_START_MS = Date.parse('2026-12-27T17:00:00+01:00')
export const EVENT_END_MS = Date.parse('2026-12-31T21:00:00+01:00')
export const WATCH_COUNT = 34
export const FULL_WATCH_MIN = 180
export const CLOSING_WATCH_MIN = 60

const DAY_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const DAY_KEY_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

const WEEKDAY_SHORT = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  weekday: 'short',
})

const DATE_NUM = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  day: 'numeric',
})

export const WATCHES: Watch[] = Array.from({ length: WATCH_COUNT }, (_, index) => {
  const id = index + 1
  const durationMin = id === WATCH_COUNT ? CLOSING_WATCH_MIN : FULL_WATCH_MIN
  const startMs = EVENT_START_MS + index * FULL_WATCH_MIN * 60_000
  const endMs = startMs + durationMin * 60_000
  return {
    id,
    startMs,
    endMs,
    durationMin,
    dayKey: DAY_KEY_FORMAT.format(startMs),
  }
})

export const EVENT_DAYS = [...new Set(WATCHES.map((watch) => watch.dayKey))].map((dayKey) => {
  const first = WATCHES.find((watch) => watch.dayKey === dayKey)!
  return {
    dayKey,
    label: DAY_FORMAT.format(first.startMs),
    weekday: WEEKDAY_SHORT.format(first.startMs),
    dateNum: DATE_NUM.format(first.startMs),
    watches: WATCHES.filter((watch) => watch.dayKey === dayKey),
  }
})

export function getWatch(id: number): Watch {
  const watch = WATCHES[id - 1]
  if (!watch) throw new Error(`Unknown watch ${id}`)
  return watch
}

export function formatTime(ms: number): string {
  return TIME_FORMAT.format(ms).replace(' ', '\u00a0').toUpperCase()
}

export function formatWatchRange(watch: Watch): string {
  const startDay = DAY_KEY_FORMAT.format(watch.startMs)
  const endDay = DAY_KEY_FORMAT.format(watch.endMs)
  if (startDay === endDay) {
    return `${formatTime(watch.startMs)} – ${formatTime(watch.endMs)}`
  }
  return `${WEEKDAY_SHORT.format(watch.startMs)} ${formatTime(watch.startMs)} → ${WEEKDAY_SHORT.format(watch.endMs)} ${formatTime(watch.endMs)}`
}

export function formatSlotRange(slot: SlotChoice): string {
  const watch = getWatch(slot.watchId)
  const startMs = watch.startMs + slot.offsetMin * 60_000
  const endMs = startMs + slot.durationMin * 60_000
  const startDay = DAY_KEY_FORMAT.format(startMs)
  const endDay = DAY_KEY_FORMAT.format(endMs)
  if (startDay === endDay) {
    return `${formatTime(startMs)} – ${formatTime(endMs)}`
  }
  return `${WEEKDAY_SHORT.format(startMs)} ${formatTime(startMs)} → ${WEEKDAY_SHORT.format(endMs)} ${formatTime(endMs)}`
}

export function formatSlotDay(ms: number): string {
  return `${WEEKDAY_SHORT.format(ms)} ${DATE_NUM.format(ms)}`
}

export function formatMyWatchSlot(
  slot: Pick<SlotChoice, 'watchId' | 'offsetMin' | 'durationMin'>,
): string {
  const watch = getWatch(slot.watchId)
  const startMs = watch.startMs + slot.offsetMin * 60_000
  const endMs = startMs + slot.durationMin * 60_000
  const startDay = DAY_KEY_FORMAT.format(startMs)
  const endDay = DAY_KEY_FORMAT.format(endMs)
  if (startDay === endDay) {
    return `${formatSlotDay(startMs)} · ${formatTime(startMs)} - ${formatTime(endMs)}`
  }
  return `${formatSlotDay(startMs)} · ${formatTime(startMs)} - ${formatSlotDay(endMs)} · ${formatTime(endMs)}`
}

export interface MyWatchBlock {
  watchId: number
  offsetMin: number
  durationMin: number
}

export function groupMyWatchSlots(slots: SlotChoice[]): MyWatchBlock[] {
  const sorted = [...slots].sort((a, b) => a.watchId - b.watchId || a.offsetMin - b.offsetMin)
  const groups: MyWatchBlock[] = []
  for (const slot of sorted) {
    const last = groups[groups.length - 1]
    if (last && last.watchId === slot.watchId && last.offsetMin + last.durationMin === slot.offsetMin) {
      last.durationMin += slot.durationMin
      continue
    }
    groups.push({
      watchId: slot.watchId,
      offsetMin: slot.offsetMin,
      durationMin: slot.durationMin,
    })
  }
  return groups
}

export function myWatchHoursLabel(durationMin: number): string {
  const hours = durationMin / 60
  return hours === 1 ? '1 hour' : `${hours} hours`
}

export function hoursLabel(minutes: number): string {
  const hours = minutes / 60
  if (hours === 1) return '1 hr'
  return `${hours} hrs`
}

export function hourOptions(watch: Watch): Array<{
  kind: CoverageKind
  offsetMin: number
  durationMin: number
  label: string
  detail: string
}> {
  const count = watch.durationMin / 60
  return Array.from({ length: count }, (_, index) => {
    const offsetMin = index * 60
    const labels = ['First hour', 'Second hour', 'Third hour']
    return {
      kind: 'hour' as const,
      offsetMin,
      durationMin: 60,
      label: count === 1 ? 'Closing hour' : labels[index],
      detail: formatSlotRange({
        watchId: watch.id,
        kind: 'hour',
        offsetMin,
        durationMin: 60,
      }),
    }
  })
}

export function watchSlots(slots: SlotChoice[], watchId: number): SlotChoice[] {
  return slots.filter((slot) => slot.watchId === watchId)
}

export function isFullWatchSelected(slots: SlotChoice[], watch: Watch): boolean {
  const selected = watchSlots(slots, watch.id)
  if (selected.some((slot) => slot.kind === 'full' || slot.durationMin === watch.durationMin)) {
    return true
  }
  return hourOptions(watch).every((hour) =>
    selected.some((slot) => slot.offsetMin === hour.offsetMin && slot.durationMin === 60),
  )
}

export function isHourSelected(slots: SlotChoice[], watch: Watch, offsetMin: number): boolean {
  if (isFullWatchSelected(slots, watch)) return true
  return watchSlots(slots, watch.id).some(
    (slot) => slot.offsetMin === offsetMin && slot.durationMin === 60,
  )
}

export function toggleFullWatch(slots: SlotChoice[], watch: Watch): SlotChoice[] {
  const withoutWatch = slots.filter((slot) => slot.watchId !== watch.id)
  if (isFullWatchSelected(slots, watch)) return withoutWatch
  return [
    ...withoutWatch,
    {
      watchId: watch.id,
      kind: 'full',
      offsetMin: 0,
      durationMin: watch.durationMin,
    },
  ]
}

export function toggleHour(slots: SlotChoice[], watch: Watch, offsetMin: number): SlotChoice[] {
  const withoutWatch = slots.filter((slot) => slot.watchId !== watch.id)
  const currentHours = hourOptions(watch)
    .filter((hour) => isHourSelected(slots, watch, hour.offsetMin))
    .map((hour) => hour.offsetMin)
  const nextHours = currentHours.includes(offsetMin)
    ? currentHours.filter((value) => value !== offsetMin)
    : [...currentHours, offsetMin].sort((a, b) => a - b)

  if (nextHours.length === 0) return withoutWatch
  if (nextHours.length === hourOptions(watch).length) {
    return [
      ...withoutWatch,
      {
        watchId: watch.id,
        kind: 'full',
        offsetMin: 0,
        durationMin: watch.durationMin,
      },
    ]
  }

  return [
    ...withoutWatch,
    ...nextHours.map((hourOffset) => ({
      watchId: watch.id,
      kind: 'hour' as const,
      offsetMin: hourOffset,
      durationMin: 60,
    })),
  ]
}

export function normalizeSlots(slots: SlotChoice[]): SlotChoice[] {
  const byWatch = new Map<number, SlotChoice[]>()
  for (const slot of slots) {
    const watch = WATCHES[slot.watchId - 1]
    if (!watch) continue
    const current = byWatch.get(watch.id) ?? []
    if (slot.kind === 'full' || slot.durationMin === watch.durationMin) {
      byWatch.set(watch.id, [
        { watchId: watch.id, kind: 'full', offsetMin: 0, durationMin: watch.durationMin },
      ])
      continue
    }
    const start = slot.offsetMin
    const end = slot.offsetMin + slot.durationMin
    for (const hour of hourOptions(watch)) {
      if (start < hour.offsetMin + 60 && end > hour.offsetMin) {
        current.push({
          watchId: watch.id,
          kind: 'hour',
          offsetMin: hour.offsetMin,
          durationMin: 60,
        })
      }
    }
    byWatch.set(watch.id, current)
  }

  return [...byWatch.entries()].flatMap(([watchId, watchChoice]): SlotChoice[] => {
    const watch = getWatch(watchId)
    const uniqueHours = [...new Set(watchChoice.map((slot) => slot.offsetMin))]
    if (
      watchChoice.some((slot) => slot.kind === 'full') ||
      uniqueHours.length === hourOptions(watch).length
    ) {
      return [{ watchId, kind: 'full', offsetMin: 0, durationMin: watch.durationMin }]
    }
    return uniqueHours
      .sort((a, b) => a - b)
      .map((offsetMin) => ({
        watchId,
        kind: 'hour',
        offsetMin,
        durationMin: 60,
      }))
  })
}

export function slotKey(slot: Pick<SlotChoice, 'watchId' | 'offsetMin' | 'durationMin'>): string {
  return `${slot.watchId}:${slot.offsetMin}:${slot.durationMin}`
}

export const CHECKIN_EARLY_MIN = 30

export function slotStartMs(slot: Pick<SlotChoice, 'watchId' | 'offsetMin'>): number {
  const watch = getWatch(slot.watchId)
  return watch.startMs + slot.offsetMin * 60_000
}

export function slotEndMs(slot: Pick<SlotChoice, 'watchId' | 'offsetMin' | 'durationMin'>): number {
  return slotStartMs(slot) + slot.durationMin * 60_000
}

export function pledgedWatchIds(slots: SlotChoice[]): number[] {
  return [...new Set(slots.map((slot) => slot.watchId))].sort((a, b) => a - b)
}

export function slotsForWatch(slots: SlotChoice[], watchId: number): SlotChoice[] {
  return slots.filter((slot) => slot.watchId === watchId)
}

export function watchPledgeBounds(
  slots: SlotChoice[],
  watchId: number,
): { startMs: number; endMs: number; offsetMin: number; durationMin: number } | null {
  const pledged = slotsForWatch(slots, watchId)
  if (pledged.length === 0) return null
  const startMs = Math.min(...pledged.map(slotStartMs))
  const endMs = Math.max(...pledged.map(slotEndMs))
  const watch = getWatch(watchId)
  return {
    startMs,
    endMs,
    offsetMin: Math.round((startMs - watch.startMs) / 60_000),
    durationMin: Math.round((endMs - startMs) / 60_000),
  }
}

export function watchCheckInOpensAt(slots: SlotChoice[], watchId: number): number | null {
  const bounds = watchPledgeBounds(slots, watchId)
  return bounds ? bounds.startMs - CHECKIN_EARLY_MIN * 60_000 : null
}

export function isWatchCheckInOpen(
  slots: SlotChoice[],
  watchId: number,
  nowMs = Date.now(),
): boolean {
  const bounds = watchPledgeBounds(slots, watchId)
  const opensAt = watchCheckInOpensAt(slots, watchId)
  return Boolean(bounds && opensAt !== null && nowMs >= opensAt && nowMs <= bounds.endMs)
}

export function isWatchCheckInClosed(
  slots: SlotChoice[],
  watchId: number,
  nowMs = Date.now(),
): boolean {
  const bounds = watchPledgeBounds(slots, watchId)
  return Boolean(bounds && nowMs > bounds.endMs)
}

export function registrationCoversWatch(slots: SlotChoice[], watchId: number): boolean {
  return slots.some((slot) => slot.watchId === watchId)
}

export function totalMinutes(slots: SlotChoice[]): number {
  return slots.reduce((sum, slot) => sum + slot.durationMin, 0)
}

export function hourBlocks(): Array<{ index: number; startMs: number; endMs: number }> {
  return Array.from({ length: 100 }, (_, index) => ({
    index,
    startMs: EVENT_START_MS + index * 60 * 60_000,
    endMs: EVENT_START_MS + (index + 1) * 60 * 60_000,
  }))
}

export function slotCoversHour(slot: SlotChoice, hourStartMs: number): boolean {
  const watch = getWatch(slot.watchId)
  const startMs = watch.startMs + slot.offsetMin * 60_000
  const endMs = startMs + slot.durationMin * 60_000
  const hourEndMs = hourStartMs + 60 * 60_000
  return startMs < hourEndMs && endMs > hourStartMs
}
