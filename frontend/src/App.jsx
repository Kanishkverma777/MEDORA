import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation, Link, useNavigate } from 'react-router-dom'
import { api, session } from './services/api'
import Layout from './components/Layout'
import { Loading, Notice, Empty } from './components/Common'
import Home from './pages/Home'
import Auth from './pages/Auth'
import Doctors from './pages/Doctors'
import Booking from './pages/Booking'
import Appointments from './pages/Appointments'
import Availability from './pages/Availability'

export default function App() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(!!session.get())
  const [error, setError] = useState('')
  const [expired, setExpired] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const doctor = user?.role === 'DOCTOR'

  useEffect(() => {
    function onExpiry() {
      setUser(null)
      setExpired(true)
    }
    window.addEventListener('session-expired', onExpiry)
    return () => window.removeEventListener('session-expired', onExpiry)
  }, [])

  useEffect(() => {
    if (!checking) return
    const controller = new AbortController()
    const token = session.get()
    api
      .profile(token, controller.signal)
      .then((profile) => {
        if (!controller.signal.aborted && session.get() === token) setUser(profile)
      })
      .catch((err) => {
        if (!controller.signal.aborted && err.status !== 401) setError(err.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false)
      })
    return () => controller.abort()
  }, [checking])

  useEffect(() => {
    if (location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    } else window.scrollTo(0, 0)
    const titles = {
      doctors: 'Find doctors',
      appointments: 'Appointments',
      availability: 'Working hours',
      signin: 'Sign in',
      signup: 'Create account',
    }
    document.title = (titles[location.pathname.split('/')[1]] || 'Doctor appointments') + ' | Vaidya'
  }, [location.pathname, location.hash])

  function logout() {
    session.clear()
    setUser(null)
    setExpired(false)
    setError('')
    navigate('/', { replace: true })
  }

  const destination = location.state?.from
  const afterLogin = doctor
    ? '/appointments'
    : typeof destination === 'string' && /^\/(doctors|appointments)(\/|\?|$)/.test(destination)
      ? destination
      : '/doctors'
  function authPage(signup = false) {
    return user ? (
      <Navigate replace to={afterLogin} />
    ) : (
      <Auth
        key={String(signup)}
        signup={signup}
        expired={expired}
        onLogin={(profile, token) => {
          session.save(token)
          setExpired(false)
          setUser(profile)
        }}
      />
    )
  }
  function protect(page, role) {
    if (!user)
      return <Navigate replace to="/signin" state={{ from: location.pathname + location.search }} />
    if (role && user.role !== role)
      return <Navigate replace to={doctor ? '/appointments' : '/doctors'} />
    return page
  }
  if (checking) return <Loading>Loading your account…</Loading>
  if (error)
    return (
      <div className="wrap page">
        <Notice
          retry={() => {
            setError('')
            setChecking(true)
          }}
        >
          {error}
        </Notice>
        <button className="link" onClick={logout}>
          Sign out
        </button>
      </div>
    )

  return (
    <Layout user={user} logout={logout}>
      <Routes>
        <Route path="/index.html" element={<Navigate replace to="/" />} />
        <Route path="/" element={doctor ? <Navigate replace to="/appointments" /> : <Home />} />
        <Route path="/signin" element={authPage()} />
        <Route path="/signup" element={authPage(true)} />
        <Route path="/doctors" element={protect(<Doctors />, 'PATIENT')} />
        <Route path="/doctors/:id" element={protect(<Booking />, 'PATIENT')} />
        <Route path="/appointments" element={protect(<Appointments doctor={doctor} />)} />
        <Route path="/availability" element={protect(<Availability />, 'DOCTOR')} />
        <Route
          path="*"
          element={
            <Empty title="Page not found">
              <Link className="btn" to="/">
                Back home
              </Link>
            </Empty>
          }
        />
      </Routes>
    </Layout>
  )
}
