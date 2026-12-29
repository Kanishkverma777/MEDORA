import { useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseMedical,
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Globe2,
} from 'lucide-react'
import { api } from '../services/api'
import { SpecialtyArt, DateField, Empty, Result, Dialog, Notice } from '../components/Common'
import { clock, dayAfter, dayLabel, nowIST, validDate } from '../utils/clinic'
import useApi from '../hooks/useApi'

function Schedule({ doctor, date, changeDate }) {
  const today = nowIST().date
  const lastWeek = '9999-12-25'
  const [start, setStart] = useState(date > lastWeek ? lastWeek : date)
  const [chosen, setChosen] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [booking, setBooking] = useState(null)
  const slots = useApi('/doctors/' + doctor.id + '/slots?date=' + date)
  const days = Array.from({ length: 7 }, (_, i) => dayAfter(start, i))
  const previous = dayAfter(start, -7)
  function jump(value) {
    if (!validDate(value) || value < today) return
    setStart(value > lastWeek ? lastWeek : value)
    changeDate(value)
  }
  async function book() {
    if (busy) return
    setBusy(true)
    try {
      const result = await api.book({
        doctorId: doctor.id,
        appointmentDate: date,
        startTime: chosen.startTime,
      })
      setBooking(result)
      setChosen(null)
      slots.reload()
    } catch (err) {
      setError(err.message)
      slots.reload()
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="booking-grid">
        <aside className="panel bio">
          <SpecialtyArt name={doctor.Specialization.name} />
          <h1>{doctor.User.name}</h1>
          <p>{doctor.Specialization.name}</p>
          <div className="facts">
            <span>
              <BriefcaseMedical />
              {doctor.experience} years of experience
            </span>
            <span>
              <Clock3 />
              30-minute visit
            </span>
            <span>
              <Globe2 />
              India Standard Time
            </span>
          </div>
        </aside>
        <section className="panel schedule">
          <div className="row between date-title">
            <h2>Choose a date</h2>
            <div className="row week-controls">
              <button
                className="icon"
                aria-label="Previous week"
                disabled={start <= today}
                onClick={() => jump(previous < today ? today : previous)}
              >
                <ChevronLeft />
              </button>
              <DateField min={today} date={date} onChange={jump} />
              <button
                className="icon"
                aria-label="Next week"
                disabled={start >= lastWeek}
                onClick={() => jump(dayAfter(start, 7))}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="week">
            {days.map((day) => (
              <button
                key={day}
                aria-label={dayLabel(day)}
                disabled={day < today}
                aria-pressed={day === date}
                onClick={() => changeDate(day)}
              >
                <span>{dayLabel(day, { weekday: 'short' })}</span>
                <b>{day.slice(-2)}</b>
              </button>
            ))}
          </div>
          <div className="row between wrap-row">
            <h2>Available times</h2>
            <small>30 min · IST</small>
          </div>
          <Result query={slots}>
            {(items) =>
              items.length ? (
                ['Morning', 'Afternoon', 'Evening'].map((period, i) => {
                  const times = items.filter(
                    ({ startTime }) => (startTime < '12:00' ? 0 : startTime < '17:00' ? 1 : 2) === i,
                  )
                  return (
                    times.length > 0 && (
                      <div className="period" key={period}>
                        <h3>{period}</h3>
                        <div className="times">
                          {times.map((slot) => (
                            <button
                              key={slot.startTime}
                              onClick={() => {
                                setChosen(slot)
                                setError('')
                              }}
                            >
                              {clock(slot.startTime)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  )
                })
              ) : (
                <Empty title="No appointments available">
                  <p>Try a different day.</p>
                  <button
                    className="link"
                    disabled={date === '9999-12-31'}
                    onClick={() => jump(dayAfter(date, 1))}
                  >
                    Next day
                    <ArrowRight size={17} />
                  </button>
                </Empty>
              )
            }
          </Result>
        </section>
      </div>
      {(chosen || booking) && (
        <Dialog
          title={booking ? 'Appointment booked' : 'Confirm appointment'}
          busy={busy}
          close={() => {
            setBooking(null)
            setChosen(null)
          }}
        >
          {booking && (
            <div className="success">
              <CalendarCheck2 />
              Your appointment is confirmed.
            </div>
          )}
          <div className="summary">
            <strong>{doctor.User.name}</strong>
            <p>{doctor.Specialization.name}</p>
            <p>{dayLabel(booking?.appointmentDate || date)}</p>
            <strong>
              {clock((booking || chosen).startTime)} – {clock((booking || chosen).endTime)} IST
            </strong>
          </div>
          {error && <Notice>{error}</Notice>}
          {booking ? (
            <Link className="btn large" to="/appointments">
              View my appointments
              <ArrowRight size={18} />
            </Link>
          ) : error ? (
            <button className="btn large" onClick={() => setChosen(null)}>
              Back to schedule
            </button>
          ) : (
            <button className="btn large" disabled={busy} onClick={book}>
              <Check size={18} />
              {busy ? 'Booking…' : 'Confirm booking'}
            </button>
          )}
        </Dialog>
      )}
    </>
  )
}

export default function Booking() {
  const { id } = useParams()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const value = params.get('date')
  const today = nowIST().date
  const date = validDate(value) && value >= today ? value : today
  const doctor = useApi('/doctors/' + encodeURIComponent(id))
  return (
    <div className="wrap page">
      <Link className="link back" to={location.state?.directory || '/doctors'}>
        <ArrowLeft size={18} />
        All doctors
      </Link>
      <Result query={doctor}>
        {(record) => (
          <Schedule
            key={id}
            doctor={record}
            date={date}
            changeDate={(date) => setParams({ date }, { replace: true, state: location.state })}
          />
        )}
      </Result>
    </div>
  )
}
