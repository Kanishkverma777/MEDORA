import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, UserRound, Mail, LockKeyhole } from 'lucide-react'
import { api } from '../services/api'
import { Notice } from '../components/Common'
import clinic from '../assets/clinic.jpg'

export default function Auth({ signup, onLogin, expired }) {
  const { state } = useLocation()
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(false)
  const registering = signup && !created

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const fields = new FormData(e.currentTarget)
    const email = fields.get('email').trim()
    const password = fields.get('password')
    const credentials = { email, password }
    setError('')
    if (registering && !fields.get('name').trim()) return setError('Enter your full name.')
    if (new TextEncoder().encode(password).length > 72)
      return setError('Your password exceeds the 72-byte limit.')
    let registered = false
    setBusy(true)
    try {
      if (registering) {
        await api.register({ ...credentials, name: fields.get('name').trim() })
        registered = true
      }
      const token = await api.login(credentials)
      const profile = await api.profile(token)
      onLogin(profile, token)
    } catch (err) {
      if (registered) setCreated(true)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const reason = state?.from?.startsWith('/doctors')
    ? 'Sign in to view doctors and available times.'
    : 'Patients and doctors use the same sign-in.'
  return (
    <div className="wrap auth page">
      <div className="auth-photo">
        <img src={clinic} alt="" />
      </div>
      <form className="auth-form" onSubmit={submit}>
        <h1>{registering ? 'Create an account' : 'Welcome back'}</h1>
        <p>
          {registering
            ? 'Register as a patient to book and manage visits.'
            : created
              ? 'Account created. Sign in to continue.'
              : expired
                ? 'Your session expired. Sign in again to continue.'
                : reason}
        </p>
        {registering && (
          <label>
            Full name
            <span className="input">
              <UserRound />
              <input
                name="name"
                required
                autoComplete="name"
                placeholder="Your full name"
                maxLength="255"
              />
            </span>
          </label>
        )}
        <label key="email">
          Email address
          <span className="input">
            <Mail />
            <input
              type="email"
              autoComplete="email"
              required
              name="email"
              placeholder="you@example.com"
              maxLength="255"
            />
          </span>
        </label>
        <label key="password">
          Password
          <span className="input">
            <LockKeyhole />
            <input
              type={visible ? 'text' : 'password'}
              autoComplete={registering ? 'new-password' : 'current-password'}
              required
              minLength="8"
              name="password"
              placeholder={registering ? 'At least 8 characters' : 'Enter your password'}
            />
            <button
              className="icon"
              type="button"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </span>
        </label>
        {error && <Notice>{error}</Notice>}
        <button className="btn large" disabled={busy}>
          {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
          <ArrowRight size={19} />
        </button>
        <div className="auth-switch">
          {registering ? 'Already have an account?' : 'New patient?'}{' '}
          <Link to={registering ? '/signin' : '/signup'} state={state} className="link">
            {registering ? 'Sign in' : 'Create an account'}
          </Link>
        </div>
      </form>
    </div>
  )
}
