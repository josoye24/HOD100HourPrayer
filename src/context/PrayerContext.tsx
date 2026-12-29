import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { isMemberName } from '../data/members'
import {
  fetchRemoteCheckIns,
  fetchRemoteRegistrations,
  saveRemoteCheckIn,
  saveRemoteRegistration,
  signupGroup,
} from '../lib/remote'
import {
  getRegistration,
  listCheckIns,
  listRegistrations,
  loadRememberedName,
  mergeCheckIns,
  mergeRegistrations,
  saveRememberedName,
  STORE_KEY,
  upsertRegistration,
} from '../lib/storage'
import type { CheckIn, Registration, SlotChoice } from '../lib/types'

interface CheckInInput {
  name: string
  watchId: number
  latitude: number
  longitude: number
  accuracy: number
}

interface PrayerContextValue {
  registrations: Registration[]
  checkIns: CheckIn[]
  rememberedName: string
  signedInName: string
  setRememberedName: (name: string) => void
  signIn: (name: string) => void
  signOut: () => void
  saveSlots: (name: string, slots: SlotChoice[]) => Promise<Registration>
  checkIn: (input: CheckInInput) => Promise<void>
  findRegistration: (name: string) => Registration | undefined
  refresh: () => Promise<void>
  ready: boolean
}

const PrayerContext = createContext<PrayerContextValue | null>(null)
const GROUP = signupGroup(STORE_KEY)

function memberRegistrations(rows: Registration[]): Registration[] {
  return rows.filter((row) => isMemberName(row.name))
}

async function syncRegistrations(): Promise<Registration[]> {
  const local = memberRegistrations(listRegistrations())
  try {
    const remote = await fetchRemoteRegistrations(GROUP)
    const remoteByName = new Map(remote.map((row) => [row.name, row]))
    for (const registration of local) {
      const current = remoteByName.get(registration.name)
      if (!current || current.updatedAt < registration.updatedAt) {
        await saveRemoteRegistration(GROUP, registration.name, registration.slots, registration.updatedAt)
      }
    }
    const latest = await fetchRemoteRegistrations(GROUP)
    return memberRegistrations(mergeRegistrations(latest))
  } catch {
    return local
  }
}

async function syncCheckIns(): Promise<CheckIn[]> {
  try {
    return mergeCheckIns(await fetchRemoteCheckIns(GROUP))
  } catch {
    return listCheckIns()
  }
}

export function PrayerProvider({ children }: { children: ReactNode }) {
  const [registrations, setRegistrations] = useState<Registration[]>(() =>
    memberRegistrations(listRegistrations()),
  )
  const [checkIns, setCheckIns] = useState<CheckIn[]>(() => listCheckIns())
  const [rememberedName, setRememberedNameState] = useState(() => loadRememberedName())
  const [ready, setReady] = useState(false)

  const refresh = useCallback(async () => {
    const [nextRegistrations, nextCheckIns] = await Promise.all([syncRegistrations(), syncCheckIns()])
    setRegistrations(nextRegistrations)
    setCheckIns(nextCheckIns)
    setReady(true)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const setRememberedName = useCallback((name: string) => {
    saveRememberedName(name)
    setRememberedNameState(name)
  }, [])

  const signIn = useCallback((name: string) => {
    saveRememberedName(name)
    setRememberedNameState(name)
  }, [])

  const signOut = useCallback(() => {
    saveRememberedName('')
    setRememberedNameState('')
  }, [])

  const saveSlots = useCallback(async (name: string, slots: SlotChoice[]) => {
    const registration = upsertRegistration(name, slots)
    setRegistrations(listRegistrations())
    setRememberedNameState(name)
    const remote = await saveRemoteRegistration(
      GROUP,
      registration.name,
      registration.slots,
      registration.updatedAt,
    )
    setRegistrations(memberRegistrations(mergeRegistrations(remote)))
    return registration
  }, [])

  const checkIn = useCallback(async (input: CheckInInput) => {
    const remote = await saveRemoteCheckIn(GROUP, input)
    setCheckIns(mergeCheckIns(remote))
  }, [])

  const findRegistration = useCallback(
    (name: string) => registrations.find((row) => row.name === name) ?? getRegistration(name),
    [registrations],
  )

  const value = useMemo(
    () => ({
      registrations,
      checkIns,
      rememberedName,
      signedInName: rememberedName,
      setRememberedName,
      signIn,
      signOut,
      saveSlots,
      checkIn,
      findRegistration,
      refresh,
      ready,
    }),
    [
      registrations,
      checkIns,
      rememberedName,
      setRememberedName,
      signIn,
      signOut,
      saveSlots,
      checkIn,
      findRegistration,
      refresh,
      ready,
    ],
  )

  return <PrayerContext.Provider value={value}>{children}</PrayerContext.Provider>
}

export function usePrayer(): PrayerContextValue {
  const value = useContext(PrayerContext)
  if (!value) throw new Error('usePrayer must be used within PrayerProvider')
  return value
}
