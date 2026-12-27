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
import { fetchRemoteRegistrations, saveRemoteRegistration, signupGroup } from '../lib/remote'
import {
  getRegistration,
  listRegistrations,
  loadRememberedName,
  mergeRegistrations,
  saveRememberedName,
  STORE_KEY,
  upsertRegistration,
} from '../lib/storage'
import type { Registration, SlotChoice } from '../lib/types'

interface PrayerContextValue {
  registrations: Registration[]
  rememberedName: string
  signedInName: string
  setRememberedName: (name: string) => void
  signIn: (name: string) => void
  signOut: () => void
  saveSlots: (name: string, slots: SlotChoice[]) => Promise<Registration>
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

export function PrayerProvider({ children }: { children: ReactNode }) {
  const [registrations, setRegistrations] = useState<Registration[]>(() =>
    memberRegistrations(listRegistrations()),
  )
  const [rememberedName, setRememberedNameState] = useState(() => loadRememberedName())
  const [ready, setReady] = useState(false)

  const refresh = useCallback(async () => {
    setRegistrations(await syncRegistrations())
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

  const findRegistration = useCallback(
    (name: string) => registrations.find((row) => row.name === name) ?? getRegistration(name),
    [registrations],
  )

  const value = useMemo(
    () => ({
      registrations,
      rememberedName,
      signedInName: rememberedName,
      setRememberedName,
      signIn,
      signOut,
      saveSlots,
      findRegistration,
      refresh,
      ready,
    }),
    [
      registrations,
      rememberedName,
      setRememberedName,
      signIn,
      signOut,
      saveSlots,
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
