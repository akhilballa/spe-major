import React, { useEffect, useRef, useState } from 'react'
import moment from 'moment'
import { FaChevronDown } from "react-icons/fa6";
import MessageStatus from './MessageStatus'

export const DELETED_TEXT = 'This message was deleted'

// One line that stands for a message, used in quotes.
export const messagePreview = (message)=>{
  if(message.deleted) return DELETED_TEXT
  return message.text || (message.imageUrl ? 'Image' : 'Video')
}

// Room the open menu and the message box below it need, in pixels.
const MENU_SPACE = 170

const scrollToMessage = (id)=>{
  document.getElementById(`message-${id}`)?.scrollIntoView({ behavior : 'smooth', block : 'center' })
}

const MessageBubble = ({ message, isMine, quotedName, onReply, onDelete }) => {
  const [menuOpen,setMenuOpen] = useState(false)
  const [openUpwards,setOpenUpwards] = useState(false)
  const menuRef = useRef(null)

  useEffect(()=>{
    if(!menuOpen) return

    const closeOutside = (e)=>{
      if(!menuRef.current?.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown',closeOutside)
    return ()=> document.removeEventListener('mousedown',closeOutside)
  },[menuOpen])

  const toggleMenu = (e)=>{
    setOpenUpwards(window.innerHeight - e.currentTarget.getBoundingClientRect().bottom < MENU_SPACE)
    setMenuOpen(preve => !preve)
  }

  const choose = (action)=>{
    setMenuOpen(false)
    action(message)
  }

  return (
    <div id={`message-${message._id}`} className={`group relative p-1 rounded w-fit min-w-[110px] max-w-[280px] md:max-w-sm lg:max-w-md ${isMine ? "ml-auto bg-teal-100" : "bg-white"}`}>
      {
        message.deleted ? (
          <p className='px-2 italic text-slate-500'>{DELETED_TEXT}</p>
        ) : (
          <>
            <div ref={menuRef} className='absolute top-1 right-1 z-10'>
              <button
                type='button'
                aria-label='Message options'
                aria-expanded={menuOpen}
                onClick={toggleMenu}
                className={`p-1 rounded-full bg-white bg-opacity-80 text-slate-500 hover:text-slate-800 focus:opacity-100 lg:group-hover:opacity-100 ${menuOpen ? "" : "lg:opacity-0"}`}
              >
                <FaChevronDown size={11}/>
              </button>
              {
                menuOpen && (
                  <div className={`absolute right-0 bg-white shadow-lg rounded py-1 text-sm ${openUpwards ? "bottom-6" : "top-6"} ${isMine ? "w-44" : "w-24"}`}>
                    <button type='button' onClick={()=>choose(onReply)} className='block w-full text-left px-3 py-2 hover:bg-slate-100'>Reply</button>
                    {
                      isMine && (
                        <button type='button' onClick={()=>choose(onDelete)} className='block w-full text-left px-3 py-2 text-red-600 hover:bg-slate-100'>Delete for everyone</button>
                      )
                    }
                  </div>
                )
              }
            </div>

            {
              message.replyTo && (
                <button type='button' onClick={()=>scrollToMessage(message.replyTo._id)} className='block w-full text-left border-l-4 border-primary bg-black bg-opacity-5 rounded px-2 py-1 mb-1 pr-6'>
                  <span className='block text-xs font-semibold text-primary'>{quotedName}</span>
                  <span className='block text-sm text-slate-600 line-clamp-2 break-words'>{messagePreview(message.replyTo)}</span>
                </button>
              )
            }
            {
              message.imageUrl && (
                <img
                  src={message.imageUrl}
                  alt='shared'
                  className='w-full h-full object-scale-down'
                />
              )
            }
            {
              message.videoUrl && (
                <video
                  src={message.videoUrl}
                  className='w-full h-full object-scale-down'
                  controls
                />
              )
            }
            <p className='pl-2 pr-6 break-words'>{message.text}</p>
          </>
        )
      }
      <div className='text-xs ml-auto w-fit flex items-center gap-1'>
        {moment(message.createdAt).format('hh:mm A')}
        {isMine && !message.deleted && <MessageStatus message={message}/>}
      </div>
    </div>
  )
}

export default MessageBubble
