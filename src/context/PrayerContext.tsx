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
  fetchRemoteBoard,
  saveRemoteCheckIn,
  saveRemoteRegistration,
  signupGroup,
} from '../lib/remote'
import {
  getRegistration,
  listCheckIns,
  listRegistrations,
  loadRememberedName,
  replaceRegistrations,
  saveCheckIns,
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
  syncing: boolean
}

const PrayerContext = createContext<PrayerContextValue | null>(null)
const GROUP = signupGroup(STORE_KEY)

function memberRegistrations(rows: Registration[]): Registration[] {
  return rows.filter((row) => isMemberName(row.name))
}

type Board = { registrations: Registration[]; checkIns: CheckIn[] }

const REFRESH_MS = 30_000
let pendingBoard: Promise<Board> | null = null
let syncedAt = 0
let writeVersion = 0

function cachedBoard(): Board {
  return {
    registrations: memberRegistrations(listRegistrations()),
    checkIns: listCheckIns(),
  }
}

function markWritten() {
  writeVersion += 1
  syncedAt = Date.now()
}

function isFresh(): boolean {
  return Date.now() - syncedAt < REFRESH_MS
}

function syncBoard(): Promise<Board> {
  const version = writeVersion
  pendingBoard ??= fetchRemoteBoard(GROUP)
    .then((board) => {
      if (version !== writeVersion) return cachedBoard()
      syncedAt = Date.now()
      return {
        registrations: replaceRegistrations(memberRegistrations(board.registrations)),
        checkIns: saveCheckIns(board.checkIns),
      }
    })
    .catch(cachedBoard)
    .finally(() => {
      pendingBoard = null
    })
  return pendingBoard
}

export function PrayerProvider({ children }: { children: ReactNode }) {
  const [registrations, setRegistrations] = useState<Registration[]>(() =>
    memberRegistrations(listRegistrations()),
  )
  const [checkIns, setCheckIns] = useState<CheckIn[]>(() => listCheckIns())
  const [rememberedName, setRememberedNameState] = useState(() => loadRememberedName())
  const [ready, setReady] = useState(false)
  const [syncing, setSyncing] = useState(true)

  const refresh = useCallback(async () => {
    if (isFresh()) return
    setSyncing(true)
    const board = await syncBoard()
    setRegistrations(board.registrations)
    setCheckIns(board.checkIns)
    setReady(true)
    setSyncing(false)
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
    const previous = listRegistrations()
    markWritten()
    const registration = upsertRegistration(name, slots)
    setRegistrations(listRegistrations())
    setRememberedNameState(name)
    try {
      const remote = await saveRemoteRegistration(
        GROUP,
        registration.name,
        registration.slots,
        registration.updatedAt,
      )
      markWritten()
      setRegistrations(replaceRegistrations(memberRegistrations(remote)))
    } catch (error) {
      setRegistrations(replaceRegistrations(previous))
      throw error
    }
    return registration
  }, [])

  const checkIn = useCallback(async (input: CheckInInput) => {
    const remote = await saveRemoteCheckIn(GROUP, input)
    markWritten()
    setCheckIns(saveCheckIns(remote))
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
      syncing,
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
      syncing,
    ],
  )

  return <PrayerContext.Provider value={value}>{children}</PrayerContext.Provider>
}

export function usePrayer(): PrayerContextValue {
  const value = useContext(PrayerContext)
  if (!value) throw new Error('usePrayer must be used within PrayerProvider')
  return value
}
