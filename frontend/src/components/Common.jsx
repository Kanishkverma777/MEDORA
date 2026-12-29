import { useEffect, useRef } from 'react'
import { CircleAlert, LoaderCircle, X, CalendarDays, ChevronDown, Stethoscope } from 'lucide-react'
import { specialties, dayLabel } from '../utils/clinic'

export function SpecialtyArt({ name }) {
  const i = Math.max(0, specialties.indexOf(name))
  const icon = new URL(`../assets/specialty-${i}.webp`, import.meta.url).href
  return <img className="specialty-art" src={icon} loading="lazy" width="92" height="92" alt="" />
}

export function SpecialtySelect({ value, onChange, options = specialties }) {
  return (
    <label className="picker">
      <Stethoscope />
      <select aria-label="Specialty" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All specialties</option>
        {options.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <ChevronDown size={16} />
    </label>
  )
}

export function DateField({ date, onChange, min, placeholder = 'Choose date' }) {
  return (
    <label className="picker date-picker">
      <CalendarDays />
      <span>
        {date ? dayLabel(date, { day: 'numeric', month: 'short', year: 'numeric' }) : placeholder}
      </span>
      <input
        aria-label="Appointment date"
        type="date"
        value={date}
        min={min || '1000-01-01'}
        max="9999-12-31"
        onClick={(e) => {
          try {
            e.target.showPicker?.()
          } catch {
            /* native input remains usable */
          }
        }}
        onChange={(e) => onChange(e.target.value)}
      />
      <ChevronDown size={16} />
    </label>
  )
}

export function Notice({ children, retry }) {
  return (
    <div role="alert" className="notice">
      <CircleAlert size={19} />
      <span>{children}</span>
      {retry && (
        <button className="link" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  )
}

export function Loading({ children = 'Loading…' }) {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" />
      {children}
    </div>
  )
}

export function Result({ query, children }) {
  if (query.loading) return <Loading />
  if (query.error) return <Notice retry={query.reload}>{query.error.message}</Notice>
  return query.data != null ? children(query.data) : null
}

export function Dialog({ title, children, close, busy = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) close()
      }}
    >
      <div className="dialog-body">
        <div className="row between">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" disabled={busy} aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <CalendarDays size={32} />
      <h2>{title}</h2>
      {children}
    </div>
  )
}
