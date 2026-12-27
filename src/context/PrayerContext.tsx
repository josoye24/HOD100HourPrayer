import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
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
}

const PrayerContext = createContext<PrayerContextValue | null>(null)
const GROUP = signupGroup(STORE_KEY)

async function syncRegistrations(): Promise<Registration[]> {
  const local = listRegistrations()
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
    return mergeRegistrations(latest)
  } catch {
    return local
  }
}

export function PrayerProvider({ children }: { children: ReactNode }) {
  const [registrations, setRegistrations] = useState<Registration[]>(() => listRegistrations())
  const [rememberedName, setRememberedNameState] = useState(() => loadRememberedName())

  const refresh = useCallback(async () => {
    setRegistrations(await syncRegistrations())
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
    setRegistrations(mergeRegistrations(remote))
    return registration
  }, [])

  const findRegistration = useCallback((name: string) => getRegistration(name), [])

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
    ],
  )

  return <PrayerContext.Provider value={value}>{children}</PrayerContext.Provider>
}

export function usePrayer(): PrayerContextValue {
  const value = useContext(PrayerContext)
  if (!value) throw new Error('usePrayer must be used within PrayerProvider')
  return value
}
