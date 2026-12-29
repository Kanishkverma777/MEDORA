import { useEffect, useState } from 'react'
import { request } from '../services/api'

export default function useApi(path) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState({})
  const key = path + ':' + revision
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const { signal } = controller
    request(path, { signal })
      .then((data) => {
        if (!signal.aborted) setResult({ key, data })
      })
      .catch((error) => {
        if (!signal.aborted) setResult({ key, error })
      })
    return () => controller.abort()
  }, [path, key])
  return {
    ...(key === result.key ? result : { loading: Boolean(path) }),
    reload: () => setRevision((r) => r + 1),
  }
}
