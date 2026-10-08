import { useEffect, useState } from 'react'
import api from '../services/api'

export default function useHealth() {
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    api.get('/health')
      .then((res) => setState({ status: 'ok', data: res.data.data }))
      .catch(() => setState({ status: 'error' }))
  }, [])

  return state
}
