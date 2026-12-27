import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  getRegistration,
  listRegistrations,
  loadRememberedName,
  saveRememberedName,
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
  saveSlots: (name: string, slots: SlotChoice[]) => Registration
  findRegistration: (name: string) => Registration | undefined
  refresh: () => void
}

const PrayerContext = createContext<PrayerContextValue | null>(null)

export function PrayerProvider({ children }: { children: ReactNode }) {
  const [registrations, setRegistrations] = useState<Registration[]>(() => listRegistrations())
  const [rememberedName, setRememberedNameState] = useState(() => loadRememberedName())

  const refresh = useCallback(() => {
    setRegistrations(listRegistrations())
  }, [])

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

  const saveSlots = useCallback((name: string, slots: SlotChoice[]) => {
    const registration = upsertRegistration(name, slots)
    setRegistrations(listRegistrations())
    setRememberedNameState(name)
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
