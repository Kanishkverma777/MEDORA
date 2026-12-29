import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { SpecialtyArt, SpecialtySelect, DateField, Dialog } from '../components/Common'
import { specialties, directoryPath, nowIST } from '../utils/clinic'
import clinic from '../assets/clinic.jpg'
import clinicMobile from '../assets/clinic-mobile.webp'
import careThumb from '../assets/care-thumb.webp'

const features = [
  [
    'General care',
    'Find a doctor for a routine checkup or a new concern.',
    directoryPath('General Medicine'),
    0,
  ],
  ['Meet our doctors', 'Compare specialties and years of experience.', '/doctors', 1],
  ['Specialist visits', 'Choose the right specialty for your next visit.', '#specialties', 2],
  ['Your appointments', 'Review upcoming visits and see your history.', '/appointments', 3],
]

function CarePhoto({ index }) {
  const photo = new URL(`../assets/care-${index}.webp`, import.meta.url).href
  const small = new URL(`../assets/care-small-${index}.webp`, import.meta.url).href
  return (
    <img
      className="care-photo"
      src={small}
      srcSet={small + ' 1x, ' + photo + ' 2x'}
      loading="lazy"
      width="410"
      height="410"
      alt=""
    />
  )
}

function Care() {
  const strip = useRef(null)
  const [first, setFirst] = useState(0)
  function move(step) {
    if (strip.current.scrollWidth > strip.current.clientWidth + 1) {
      const row = strip.current
      const end = row.scrollWidth - row.clientWidth
      const distance = row.children[1].offsetLeft - row.children[0].offsetLeft
      const next =
        step > 0 && row.scrollLeft >= end - 2
          ? 0
          : step < 0 && row.scrollLeft <= 2
            ? end
            : row.scrollLeft + step * distance
      row.scrollTo({ left: next })
    } else {
      setFirst((i) => (i + step + features.length) % features.length)
    }
  }
  const cards = [...features.slice(first), ...features.slice(0, first)]
  return (
    <section id="care" className="wrap care" aria-labelledby="care-heading">
      <div className="section-heading">
        <div>
          <h2 id="care-heading">
            Your care, from the first <br />
            visit to the next.
          </h2>
          <p>Find a doctor, choose an open time and keep track of every visit in one place.</p>
        </div>
        <div className="row slide-controls">
          <button aria-label="Previous service" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next service" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div ref={strip} className="care-row" aria-live="polite">
        {cards.map(([title, description, to, index]) => (
          <Link key={title} to={to} className="care-card">
            <CarePhoto index={index} />
            <ArrowUpRight size={21} />
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

function AppointmentSearch({ search }) {
  const [specialty, setSpecialty] = useState('')
  const [date, setDate] = useState('')
  return (
    <form
      className="appointment-search"
      onSubmit={(e) => {
        e.preventDefault()
        search(directoryPath(specialty, date))
      }}
    >
      <p>Pick a specialty and date to see available times. You can also browse all doctors.</p>
      <SpecialtySelect value={specialty} onChange={setSpecialty} />
      <DateField date={date} min={nowIST().date} onChange={setDate} />
      <button className="btn large">
        <Search size={18} />
        Search
      </button>
    </form>
  )
}

export default function Home() {
  const [searching, setSearching] = useState(false)
  const navigate = useNavigate()
  const actions = (
    <div className="row home-actions">
      <button className="btn" onClick={() => setSearching(true)}>
        <CalendarDays size={17} />
        Book appointment
      </button>
      <Link className="btn secondary" to="/doctors">
        <Search size={17} />
        Find a doctor
      </Link>
    </div>
  )
  return (
    <>
      <section className="hero" data-enter="" aria-labelledby="hero-heading">
        <picture>
          <source media="(max-width: 700px)" srcSet={clinicMobile} />
          <img
            className="hero-photo"
            src={clinic}
            width="1672"
            height="941"
            alt=""
            fetchPriority="high"
          />
        </picture>
        <div className="wrap hero-inner">
          <div className="hero-content">
            <p className="eyebrow">Multi-specialty medical clinic</p>
            <h1 id="hero-heading">
              Healthcare
              <br />
              <img className="care-photo" src={careThumb} width="170" height="170" alt="" /> designed
              <br />
              around you
            </h1>
            {actions}
          </div>
          <dl className="hero-details">
            <div>
              <dt>Medical specialties</dt>
              <dd>{specialties.length}</dd>
            </div>
            <div>
              <dt>Per appointment</dt>
              <dd>30 min</dd>
            </div>
          </dl>
          <div className="row between hero-bottom">
            <p>
              From routine checkups to specialist visits, find a doctor who fits your needs and a time
              that works for you.
            </p>
            <Link to="#care" aria-label="Explore our care">
              <ArrowDown size={21} />
            </Link>
          </div>
        </div>
      </section>
      <Care />
      <section id="specialties" className="wrap specialties" aria-labelledby="specialty-heading">
        <div className="section-heading">
          <div>
            <h2 id="specialty-heading">
              Find care by <br />
              medical specialty.
            </h2>
            <p>Choose a specialty to see doctors and their schedules.</p>
          </div>
          {actions}
        </div>
        <div className="specialty-grid">
          {specialties.map((name) => (
            <Link key={name} to={directoryPath(name)} className="specialty">
              <span className="specialty-icon">
                <SpecialtyArt name={name} />
              </span>
              {name}
              <ArrowUpRight size={17} />
            </Link>
          ))}
        </div>
      </section>
      {searching && (
        <Dialog title="Book an appointment" close={() => setSearching(false)}>
          <AppointmentSearch search={navigate} />
        </Dialog>
      )}
    </>
  )
}
