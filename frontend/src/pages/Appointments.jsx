import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarDays, Check, Clock3, Plus, RefreshCw, X } from 'lucide-react'
import { DateField, Dialog, Empty, Notice, Result, SpecialtyArt } from '../components/Common'
import { dayLabel, clock, initials, nowIST, validDate } from '../utils/clinic'
import { api } from '../services/api'
import useApi from '../hooks/useApi'

function Visit({ visit, doctor, now, choose }) {
  const name = doctor ? visit.patient.name : visit.Doctor.User.name
  const specialty = visit.Doctor?.Specialization.name
  const started =
    visit.appointmentDate < now.date ||
    (visit.appointmentDate === now.date && visit.startTime <= now.time)
  const booked = visit.status === 'BOOKED'
  return (
    <article className="panel visit">
      <div className="row person">
        {doctor ? <span className="avatar">{initials(name)}</span> : <SpecialtyArt name={specialty} />}
        <div>
          <h2>{name}</h2>
          <p>{doctor ? 'Appointment #' + visit.id : specialty}</p>
        </div>
      </div>
      <div className="visit-time">
        <span>
          <CalendarDays />
          {dayLabel(visit.appointmentDate)}
        </span>
        <span>
          <Clock3 />
          {clock(visit.startTime)} – {clock(visit.endTime)}
        </span>
      </div>
      <span className={'tag ' + visit.status}>
        {booked ? 'Booked' : visit.status === 'CANCELLED' ? 'Cancelled' : 'Completed'}
      </span>
      <div className="visit-action">
        {booked && started === doctor && (
          <button className={doctor ? 'btn small' : 'link danger'} onClick={() => choose(visit)}>
            {doctor ? 'Mark complete' : 'Cancel visit'}
          </button>
        )}
      </div>
    </article>
  )
}

export default function Appointments({ doctor }) {
  const [params, setParams] = useSearchParams()
  const type = params.get('type') === 'past' ? 'past' : 'upcoming'
  const date = validDate(params.get('date')) ? params.get('date') : ''
  const query = useApi('/appointments?type=' + type + (date ? '&date=' + date : ''))
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [now, setNow] = useState(nowIST)
  useEffect(() => {
    const tick = () => setNow(nowIST())
    const timer = setInterval(tick, 15000)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])
  function update(type, date) {
    setMessage('')
    setParams(date ? { type, date } : { type }, { replace: true })
  }
  async function confirm() {
    if (busy) return
    setBusy(true)
    try {
      if (doctor) await api.complete(selected.id)
      else await api.cancel(selected.id)
      setSelected(null)
      setMessage(doctor ? 'Visit marked complete.' : 'Appointment cancelled.')
      query.reload()
    } catch (err) {
      setError(err.message)
      query.reload()
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="wrap page">
      <div className="page-heading row between wrap-row">
        <div>
          <h1>{doctor ? 'Appointments' : 'My appointments'}</h1>
          <p>
            {doctor
              ? 'Mark visits complete once they start.'
              : 'You can cancel a visit before it starts.'}{' '}
            All times are in IST.
          </p>
        </div>
        <Link className="btn" to={doctor ? '/availability' : '/doctors'}>
          {doctor ? (
            <>
              <Clock3 size={18} />
              Working hours
            </>
          ) : (
            <>
              <Plus size={18} />
              Book appointment
            </>
          )}
        </Link>
      </div>
      <div className="toolbar row between wrap-row">
        <div className="tabs">
          {['upcoming', 'past'].map((t) => (
            <button key={t} aria-pressed={type === t} onClick={() => update(t, date)}>
              {t === 'past' ? 'Past & cancelled' : 'Upcoming'}
            </button>
          ))}
        </div>
        <div className="row">
          <DateField date={date} onChange={(date) => update(type, date)} placeholder="All dates" />
          {date && (
            <button className="icon" aria-label="Clear date" onClick={() => update(type, '')}>
              <X />
            </button>
          )}
          <button
            className="icon"
            aria-label="Refresh appointments"
            onClick={() => {
              setNow(nowIST())
              query.reload()
            }}
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </div>
      {message && (
        <div className="success" role="status">
          <Check />
          {message}
          <button className="link" onClick={() => update('past', '')}>
            View history
          </button>
        </div>
      )}
      <Result query={query}>
        {(rows) =>
          rows.length ? (
            <div className="visits">
              {rows.map((visit) => (
                <Visit
                  key={visit.id}
                  visit={visit}
                  doctor={doctor}
                  now={now}
                  choose={(item) => {
                    setSelected(item)
                    setError('')
                    setMessage('')
                  }}
                />
              ))}
            </div>
          ) : (
            <Empty
              title={
                date
                  ? 'No visits on this date'
                  : type === 'past'
                    ? 'No past or cancelled visits'
                    : 'No upcoming visits'
              }
            >
              {date ? (
                <button className="link" onClick={() => update(type, '')}>
                  Show all dates
                </button>
              ) : (
                <p>
                  {type === 'past'
                    ? 'Ended and cancelled appointments will appear here.'
                    : 'New bookings will appear here.'}
                </p>
              )}
            </Empty>
          )
        }
      </Result>
      {selected && (
        <Dialog
          title={doctor ? 'Complete this visit?' : 'Cancel this visit?'}
          busy={busy}
          close={() => setSelected(null)}
        >
          <div className="summary">
            <strong>{doctor ? selected.patient.name : selected.Doctor.User.name}</strong>
            <p>
              {dayLabel(selected.appointmentDate)} · {clock(selected.startTime)} IST
            </p>
          </div>
          <p>
            {doctor
              ? 'This marks the visit as completed in both accounts.'
              : 'This releases the time for another patient. You’ll still see this visit in your history.'}
          </p>
          {error ? (
            <Notice>{error}</Notice>
          ) : (
            <div className="row dialog-actions">
              <button className="btn secondary" disabled={busy} onClick={() => setSelected(null)}>
                {doctor ? 'Back' : 'Keep visit'}
              </button>
              <button className={'btn ' + (doctor ? '' : 'red')} disabled={busy} onClick={confirm}>
                {busy ? 'Saving…' : doctor ? 'Mark complete' : 'Cancel appointment'}
              </button>
            </div>
          )}
        </Dialog>
      )}
    </div>
  )
}
