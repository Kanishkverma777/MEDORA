const tokenKey = 'vaidya.token'
export const session = {
  get: () => sessionStorage.getItem(tokenKey),
  save: (token) => sessionStorage.setItem(tokenKey, token),
  clear: () => sessionStorage.removeItem(tokenKey),
}

export async function request(path, { method = 'GET', body, signal, token = session.get() } = {}) {
  const headers = { Accept: 'application/json' }
  if (token) headers['x-access-token'] = token
  if (body) headers['Content-Type'] = 'application/json'
  let response
  try {
    response = await fetch('/api/v1' + path, {
      method,
      headers,
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])]),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(
      method === 'GET'
        ? 'Unable to reach the clinic. Check your connection and retry.'
        : 'Connection interrupted. Check your account before trying again.',
    )
  }
  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.success) {
    if (response.status === 401 && token && token === session.get()) {
      session.clear()
      window.dispatchEvent(new Event('session-expired'))
    }
    const reason = result?.error?.explanation || result?.message
    const error = new Error(
      reason ? String(reason) : 'The clinic service is unavailable. Please try again.',
    )
    error.status = response.status
    throw error
  }
  return result.data
}

export const api = {
  register: (body) => request('/users/signup', { method: 'POST', body, token: null }),
  login: (body) => request('/users/signin', { method: 'POST', body, token: null }),
  profile: (token, signal) => request('/users/user', { token, signal }),
  book: (body) => request('/appointments', { method: 'POST', body }),
  cancel: (id) => request('/appointments/' + id + '/cancel', { method: 'PATCH' }),
  complete: (id) => request('/appointments/' + id + '/complete', { method: 'PATCH' }),
  saveWeek: (availability) => request('/availability/user', { method: 'PUT', body: { availability } }),
}
