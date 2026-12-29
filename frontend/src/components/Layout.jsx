import { useState, useEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X, LogOut, ChevronDown, ArrowUpRight } from 'lucide-react'
import useApi from '../hooks/useApi'
import { initials } from '../utils/clinic'

function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/mark.svg" alt="" width="29" height="29" />
      Vaidya
    </Link>
  )
}

export default function Layout({ user, logout, children }) {
  const [open, setOpen] = useState(false)
  const [profile, setProfile] = useState(false)
  const location = useLocation()
  const account = useRef(null)
  const doctor = user?.role === 'DOCTOR'
  const home = location.pathname === '/' && !doctor
  const info = useApi(profile ? '/info' : null)
  const header = useRef(null)
  useEffect(() => {
    setOpen(false)
    setProfile(false)
  }, [location])
  useEffect(() => {
    function outside(e) {
      if (!account.current?.contains(e.target)) setProfile(false)
      if (!header.current?.contains(e.target)) setOpen(false)
    }
    function escape(e) {
      if (e.key === 'Escape') {
        setOpen(false)
        setProfile(false)
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header ref={header} className={home ? 'landing' : ''}>
        <div className="wrap header-inner">
          <Brand />
          <nav className={open ? 'open' : ''} aria-label="Main navigation">
            {!doctor && (
              <>
                <NavLink to="/" end>
                  Home
                </NavLink>
                <Link to="/#specialties">Specialties</Link>
                <NavLink to="/doctors">Find doctors</NavLink>
              </>
            )}
            <NavLink to="/appointments">{doctor ? 'Appointments' : 'My appointments'}</NavLink>
            {doctor && <NavLink to="/availability">Working hours</NavLink>}
            {!user && (
              <Link className="mobile-create" to="/signup" state={location.state}>
                Create account
              </Link>
            )}
          </nav>
          <div className="header-actions">
            {user ? (
              <div ref={account} className="account">
                <button
                  className="account-trigger"
                  aria-label="Account menu"
                  aria-expanded={profile}
                  onClick={() => {
                    setProfile(!profile)
                    setOpen(false)
                  }}
                >
                  <span className="avatar">{initials(user.name)}</span>
                  <span className="name">{user.name}</span>
                  <ChevronDown size={16} />
                </button>
                {profile && (
                  <div className="profile">
                    <strong>{user.name}</strong>
                    <p>{user.email}</p>
                    <span className="tag">{doctor ? 'Doctor' : 'Patient'}</span>
                    <small className="connection" role="status">
                      {info.loading
                        ? 'Checking connection…'
                        : info.error
                          ? 'Service unavailable'
                          : 'Connected to clinic'}
                    </small>
                    <button onClick={logout}>
                      <LogOut size={18} />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link className="login" to="/signin" state={location.state}>
                  Sign in
                </Link>
                <Link className="btn create" to="/signup" state={location.state}>
                  Create account
                  <ArrowUpRight size={17} />
                </Link>
              </>
            )}
            <button
              className="icon burger"
              aria-label="Toggle menu"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="main" className={home ? 'home' : undefined} tabIndex="-1">
        {children}
      </main>
      <footer>
        <div className="wrap row between">
          <Brand />
          <span>All appointment times are in India Standard Time (IST).</span>
        </div>
      </footer>
    </>
  )
}
