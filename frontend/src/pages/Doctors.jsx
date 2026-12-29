import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowRight, BriefcaseMedical, Search, X } from 'lucide-react'
import { SpecialtyArt, SpecialtySelect, DateField, Empty, Result } from '../components/Common'
import { specialties, directoryPath, nowIST, validDate, dayLabel } from '../utils/clinic'
import useApi from '../hooks/useApi'

function SlotSummary({ id, date }) {
  const slots = useApi('/doctors/' + id + '/slots?date=' + date)
  if (slots.loading) return <span>Checking availability…</span>
  if (slots.error) return <span>Check times on profile</span>
  const count = slots.data.length
  return (
    <span className={count ? 'available' : ''}>
      {count ? count + ' time' + (count === 1 ? '' : 's') + ' available' : 'No open times'} on{' '}
      {dayLabel(date, { day: 'numeric', month: 'short' })}
    </span>
  )
}

function DoctorCard({ doctor, date }) {
  const location = useLocation()
  const specialty = doctor.Specialization.name
  return (
    <Link
      className="doctor-card panel"
      state={{ directory: location.pathname + location.search }}
      to={'/doctors/' + doctor.id + (date ? '?date=' + date : '')}
    >
      <div className="row">
        <SpecialtyArt name={specialty} />
        <div>
          <h2>{doctor.User.name}</h2>
          <span>{specialty}</span>
        </div>
      </div>
      <div className="row experience">
        <BriefcaseMedical size={18} />
        {doctor.experience} years of experience
      </div>
      {date && <SlotSummary id={doctor.id} date={date} />}
      <div className="row between link">
        View schedule <ArrowRight size={18} />
      </div>
    </Link>
  )
}

export default function Doctors() {
  const [params, setParams] = useSearchParams()
  const [name, setName] = useState('')
  const specialty = params.get('specialization') || ''
  const today = nowIST().date
  const date = validDate(params.get('date')) && params.get('date') >= today ? params.get('date') : ''
  const query = useApi(
    '/doctors' + (specialty ? '?specialization=' + encodeURIComponent(specialty) : ''),
  )
  function update(s, d) {
    setParams(directoryPath(s, d).split('?')[1] || '', { replace: true })
  }
  const options = Array.from(
    new Set(
      [...specialties, ...(query.data || []).map((d) => d.Specialization.name), specialty].filter(
        Boolean,
      ),
    ),
  )
  return (
    <div className="wrap page">
      <div className="page-heading">
        <h1>Find a doctor</h1>
        <p>Choose a doctor to see their 30-minute appointments.</p>
      </div>
      <div className="filters">
        <label className="input">
          <Search />
          <input
            aria-label="Doctor name"
            type="search"
            placeholder="Search by doctor name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <SpecialtySelect options={options} value={specialty} onChange={(s) => update(s, date)} />
        <DateField date={date} min={today} onChange={(d) => update(specialty, d)} />
        {(name || specialty || date) && (
          <button
            className="link"
            onClick={() => {
              setName('')
              update('', '')
            }}
          >
            <X size={17} />
            Clear
          </button>
        )}
      </div>
      <Result query={query}>
        {(doctors) => {
          const matches = doctors.filter((d) =>
            d.User.name.toLowerCase().includes(name.trim().toLowerCase()),
          )
          return matches.length ? (
            <>
              <p className="count" role="status">
                {matches.length} {matches.length === 1 ? 'doctor' : 'doctors'}
                {specialty ? ' in ' + specialty : ''}
              </p>
              <div className="directory-grid">
                {matches.map((d) => (
                  <DoctorCard doctor={d} date={date} key={d.id} />
                ))}
              </div>
            </>
          ) : (
            <Empty title="No matching doctors">
              <p>Try another name or specialty.</p>
            </Empty>
          )
        }}
      </Result>
    </div>
  )
}
