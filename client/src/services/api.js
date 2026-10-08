import axios from 'axios'

// Cookies carry the login token (see DECISIONS.md)
const api = axios.create({ baseURL: '/api', withCredentials: true })

export default api
