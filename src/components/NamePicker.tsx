import { useMemo, useRef, useState } from 'react'
import { MEMBERS } from '../data/members'

interface NamePickerProps {
  value: string
  onChange: (name: string) => void
}

export function NamePicker({ value, onChange }: NamePickerProps) {
  const [open, setOpen] = useState(false)
  const blurTimer = useRef<number | undefined>(undefined)

  const filtered = useMemo(() => {
    const query = value.trim().toLowerCase()
    if (!query) return [...MEMBERS]
    return MEMBERS.filter((name) => name.toLowerCase().includes(query))
  }, [value])

  function scheduleClose() {
    window.clearTimeout(blurTimer.current)
    blurTimer.current = window.setTimeout(() => setOpen(false), 120)
  }

  return (
    <div className="name-picker">
      <label htmlFor="member-name">Your name</label>
      <input
        id="member-name"
        autoComplete="off"
        value={value}
        placeholder="Search the protocol list"
        onChange={(event) => {
          onChange(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={scheduleClose}
      />
      {open && (
        <ul className="name-list">
          {filtered.length === 0 ? (
            <li className="name-empty">No matching protocol member</li>
          ) : (
            filtered.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onChange(name)
                    setOpen(false)
                  }}
                >
                  {name}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
