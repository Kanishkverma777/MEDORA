// The public home page uses the clinic's ten seeded specialties. Directory results come from the API.
export const specialties = [
  'General Medicine',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Orthopedics',
  'Neurology',
  'Ophthalmology',
  'Psychiatry',
  'Gastroenterology',
  'Endocrinology',
]

export function nowIST() {
  const now = new Date()
  const options = { timeZone: 'Asia/Kolkata' }
  return {
    date: now.toLocaleDateString('sv-SE', options),
    time: now.toLocaleTimeString('sv-SE', options),
  }
}

export function dayAfter(date, offset) {
  const day = new Date(date + 'T00:00:00Z')
  day.setUTCDate(day.getUTCDate() + offset)
  return day.toISOString().slice(0, 10)
}

export function validDate(date) {
  return /^[1-9]\d{3}-\d\d-\d\d$/.test(date) && !isNaN(Date.parse(date)) && dayAfter(date, 0) === date
}

export function dayLabel(
  date,
  options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
}

export function clock(value) {
  const [h, m] = value.split(':')
  return (+h % 12 || 12) + ':' + m + (+h >= 12 && +h < 24 ? ' PM' : ' AM')
}

export function initials(name) {
  return name
    .replace(/^Dr\.?\s+/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}

export function directoryPath(specialty, date) {
  const query = new URLSearchParams()
  if (specialty) query.set('specialization', specialty)
  if (date) query.set('date', date)
  return '/doctors' + (query.size ? '?' + query : '')
}
