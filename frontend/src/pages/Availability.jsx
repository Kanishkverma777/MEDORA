import { useEffect, useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Result, Notice, Dialog } from '../components/Common'
import useApi from '../hooks/useApi'

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const number = (index) => (index + 1) % 7
const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
function group(rows) {
  return days.map((_, i) =>
    rows
      .filter((r) => r.dayOfWeek === number(i))
      .map((r) => ({
        startTime: r.startTime.slice(0, 5),
        endTime: r.endTime.slice(0, 5),
      })),
  )
}

function validate(shifts) {
  let previous = 0
  for (const shift of [...shifts].sort((a, b) => a.startTime.localeCompare(b.startTime))) {
    if (!shift.startTime || !shift.endTime) return 'Enter a start and end time.'
    const start = minutes(shift.startTime),
      end = minutes(shift.endTime)
    if (start >= end) return 'End time must be later than start time.'
    if ((end - start) % 30) return 'Use a multiple of 30 minutes for each shift.'
    if (start < previous) return 'These shifts overlap.'
    previous = end
  }
}

function WeekEditor({ rows }) {
  const [saved, setSaved] = useState(() => group(rows))
  const [week, setWeek] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [clear, setClear] = useState(false)
  const dirty = JSON.stringify(saved) !== JSON.stringify(week)
  const invalid = week.some(validate)
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function update(day, shifts) {
    setWeek(week.map((entry, index) => (index === day ? shifts : entry)))
    setSuccess(false)
    setError('')
  }
  function add(day) {
    const last = week[day].at(-1)
    const start = last ? Math.min(23, Math.ceil(minutes(last.endTime) / 60) + 1) : 9
    const pad = (n) => String(n).padStart(2, '0') + ':00'
    update(day, [...week[day], { startTime: pad(start), endTime: pad(Math.min(24, start + 4)) }])
  }
  async function save() {
    if (busy || invalid || !dirty) return
    const shifts = week.flatMap((day, i) => day.map((shift) => ({ ...shift, dayOfWeek: number(i) })))
    if (!shifts.length && !clear) return setClear(true)
    setClear(false)
    setError('')
    setBusy(true)
    try {
      const result = group(await api.saveWeek(shifts))
      setWeek(result)
      setSaved(result)
      setSuccess(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="panel editor">
      <fieldset disabled={busy}>
        {week.map((shifts, i) => {
          const problem = validate(shifts)
          return (
            <div className="day-editor" key={days[i]}>
              <div className="row">
                <button
                  className="switch"
                  role="switch"
                  aria-label={days[i]}
                  aria-checked={!!shifts.length}
                  onClick={() => (shifts.length ? update(i, []) : add(i))}
                >
                  <span />
                </button>
                <h2>{days[i]}</h2>
              </div>
              <div className="shift-list">
                {!shifts.length && <span>Day off</span>}
                {shifts.map((shift, j) => {
                  const edit = (key, value) =>
                    update(
                      i,
                      shifts.map((item, n) => (j === n ? { ...item, [key]: value } : item)),
                    )
                  return (
                    <div className="row shift" key={j}>
                      <input
                        type="time"
                        aria-label={days[i] + ' start ' + (j + 1)}
                        value={shift.startTime}
                        onChange={(e) => edit('startTime', e.target.value)}
                      />
                      <span>to</span>
                      <input
                        type="time"
                        aria-label={days[i] + ' end ' + (j + 1)}
                        value={shift.endTime === '24:00' ? '00:00' : shift.endTime}
                        onChange={(e) =>
                          edit('endTime', e.target.value === '00:00' ? '24:00' : e.target.value)
                        }
                      />
                      <button
                        className="icon"
                        aria-label={'Remove ' + days[i] + ' shift ' + (j + 1)}
                        onClick={() =>
                          update(
                            i,
                            shifts.filter((_, n) => n !== j),
                          )
                        }
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  )
                })}
                {problem && (
                  <small role="alert" className="danger">
                    {problem}
                  </small>
                )}
              </div>
              {shifts.length > 0 && (
                <button className="link add" onClick={() => add(i)}>
                  <Plus size={17} />
                  Add shift
                </button>
              )}
            </div>
          )
        })}
      </fieldset>
      <div className="save">
        {error && <Notice>{error}</Notice>}
        {success && (
          <div role="status" className="success">
            <Check />
            Working hours saved.
          </div>
        )}
        <div className="row between wrap-row">
          <small>{dirty ? 'Unsaved changes' : 'Weekly schedule · IST'}</small>
          <div className="row">
            <button
              className="btn secondary"
              disabled={!dirty || busy}
              onClick={() => {
                setWeek(saved)
                setError('')
              }}
            >
              Discard
            </button>
            <button className="btn" disabled={!dirty || busy || invalid} onClick={save}>
              {busy ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      </div>
      {clear && (
        <Dialog title="Clear your entire week?" close={() => setClear(false)}>
          <p>Patients won’t be able to book a visit until you add working hours.</p>
          <button className="btn red" onClick={save}>
            Clear working hours
          </button>
        </Dialog>
      )}
    </div>
  )
}

export default function Availability() {
  const query = useApi('/availability/user')
  return (
    <div className="wrap page hours">
      <div className="page-heading">
        <h1>Working hours</h1>
        <p>
          Set your weekly availability in IST. Each shift must fit whole 30-minute visits. Add a second
          shift for a break.
        </p>
      </div>
      <Result query={query}>{(rows) => <WeekEditor rows={rows} />}</Result>
    </div>
  )
}
