import React, { useEffect } from 'react'
import toast from 'react-hot-toast'
import { useDispatch } from 'react-redux'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { logout, setOnlineUser, setSocketConnection, setUser } from '../redux/userSlice'
import Sidebar from '../components/Sidebar'
import logo from '../assets/logo.png'
import io from 'socket.io-client'
import api, { backendUrl, errorMessage } from '../helpers/api'

const Home = () => {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const token = localStorage.getItem('token')

    const endSession = () => {
      localStorage.removeItem('token')
      dispatch(logout())
      navigate('/email')
    }

    if (!token) {
      endSession()
      return
    }

    api.get('/user-details')
      .then((response) => dispatch(setUser(response.data.data)))
      .catch((error) => {
        if (error?.response?.status === 401) {
          endSession()
        } else {
          toast.error(errorMessage(error))
        }
      })

    // WebSocket only, with no HTTP long-polling fallback.
    const socketConnection = io(backendUrl || window.location.origin, {
      transports: ['websocket'],
      auth: { token },
    })

    socketConnection.on('onlineUser', (data) => dispatch(setOnlineUser(data)))
    // Tell senders their messages arrived: on connecting, and for each new one.
    socketConnection.on('connect', () => socketConnection.emit('delivered'))
    socketConnection.on('new message', ({ userId, message }) => {
      if (message.msgByUserId === userId) socketConnection.emit('delivered', userId)
    })
    socketConnection.on('connect_error', (error) => {
      if (error.message === 'unauthorized') endSession()
    })

    dispatch(setSocketConnection(socketConnection))

    return () => {
      socketConnection.disconnect()
      dispatch(setSocketConnection(null))
    }
  }, [dispatch, navigate])

  const basePath = location.pathname === '/'
  return (
    <div className='grid lg:grid-cols-[300px,1fr] h-screen max-h-screen'>
      <section className={`bg-white ${!basePath && "hidden"} lg:block`}>
        <Sidebar />
      </section>

      {/**message component**/}
      <section className={`${basePath && "hidden"}`} >
        <Outlet />
      </section>


      <div className={`justify-center items-center flex-col gap-2 hidden ${!basePath ? "hidden" : "lg:flex"}`}>
        <div>
          <img
            src={logo}
            width={250}
            alt='logo'
          />
        </div>
        <p className='text-lg mt-2 text-slate-500'>Select user to send message</p>
      </div>
    </div>
  )
}

export default Home
