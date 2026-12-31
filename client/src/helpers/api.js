import axios from 'axios'

// Empty means the same address the page was loaded from.
export const backendUrl = process.env.REACT_APP_BASE_URL || ''

const api = axios.create({ baseURL: `${backendUrl}/api` })

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})

export const errorMessage = (error) =>
    error?.response?.data?.message || error?.message || 'Something went wrong'

export default api
