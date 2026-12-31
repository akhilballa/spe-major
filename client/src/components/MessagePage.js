import React, { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useParams } from 'react-router-dom'
import Avatar from './Avatar'
import { HiDotsVertical } from "react-icons/hi";
import { FaAngleLeft } from "react-icons/fa6";
import { FaPlus } from "react-icons/fa6";
import { FaImage } from "react-icons/fa6";
import { FaVideo } from "react-icons/fa6";
import uploadFile from '../helpers/uploadFile';
import { IoClose } from "react-icons/io5";
import Loading from './Loading';
import backgroundImage from '../assets/wallapaper.jpeg'
import { IoMdSend } from "react-icons/io";
import moment from 'moment'
import MessageBubble, { messagePreview } from './MessageBubble'
import toast from 'react-hot-toast'
import { errorMessage } from '../helpers/api'

const NO_USER = { name : "", email : "", profile_pic : "", _id : "" }
const EMPTY_MESSAGE = { text : "", imageUrl : "", videoUrl : "" }
const TYPING_SEND_EVERY = 2000
const TYPING_SHOWN_FOR = 3500

const lastSeenText = (lastSeen)=> 'last seen ' + moment(lastSeen).calendar({
  sameDay : '[today at] LT',
  lastDay : '[yesterday at] LT',
  lastWeek : 'dddd [at] LT',
  sameElse : 'DD/MM/YYYY'
})

const MessagePage = () => {
  const { userId : partnerId } = useParams()
  const socketConnection = useSelector(state => state?.user?.socketConnection)
  const user = useSelector(state => state?.user)
  const [dataUser,setDataUser] = useState(NO_USER)
  const [openImageVideoUpload,setOpenImageVideoUpload] = useState(false)
  const [message,setMessage] = useState(EMPTY_MESSAGE)
  const [loading,setLoading] = useState(false)
  const [allMessage,setAllMessage] = useState([])
  const [replyingTo,setReplyingTo] = useState(null)
  const [partnerTyping,setPartnerTyping] = useState(false)
  const currentMessage = useRef(null)
  const messageInput = useRef(null)
  const lastTypingSent = useRef(0)
  const lastMessageId = allMessage[allMessage.length - 1]?._id

  useEffect(()=>{
      if(currentMessage.current){
          currentMessage.current.scrollIntoView({behavior : 'smooth', block : 'end'})
      }
  },[lastMessageId])   // only for a new message, not when a tick changes

  const handleUploadImageVideoOpen = ()=>{
    setOpenImageVideoUpload(preve => !preve)
  }

  const uploadAttachment = async(e,field)=>{
    const file = e.target.files[0]
    e.target.value = ""   // so the same file can be picked again
    if(!file) return

    setLoading(true)
    setOpenImageVideoUpload(false)
    try {
      const url = await uploadFile(file)
      setMessage(preve => ({ ...preve, [field] : url }))
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  const handleUploadImage = (e)=> uploadAttachment(e,'imageUrl')
  const handleClearUploadImage = ()=>{
    setMessage(preve => {
      return{
        ...preve,
        imageUrl : ""
      }
    })
  }

  const handleUploadVideo = (e)=> uploadAttachment(e,'videoUrl')
  const handleClearUploadVideo = ()=>{
    setMessage(preve => {
      return{
        ...preve,
        videoUrl : ""
      }
    })
  }

  // A half-written message or attachment belongs to the chat it was started in.
  useEffect(()=>{
    setDataUser(NO_USER)
    setAllMessage([])
    setMessage(EMPTY_MESSAGE)
    setReplyingTo(null)
    setPartnerTyping(false)
    lastTypingSent.current = 0
  },[partnerId])

  useEffect(()=>{
    if(!socketConnection) return

    let typingTimer

    // Messages count as read only while this tab is actually being looked at.
    const markSeen = ()=>{
      if(document.visibilityState === 'visible') socketConnection.emit('seen',partnerId)
    }

    const loadChat = ()=>{
      socketConnection.emit('message-page',partnerId)
      markSeen()
    }

    const handleTyping = (data)=>{
      if(data.userId !== partnerId) return

      setPartnerTyping(true)
      clearTimeout(typingTimer)
      typingTimer = setTimeout(()=>setPartnerTyping(false),TYPING_SHOWN_FOR)
    }

    const handleLastSeen = (data)=>{
      if(data.userId === partnerId) setDataUser(preve => ({ ...preve, lastSeen : data.lastSeen }))
    }

    const handleStatus = (data)=>{
      if(data.userId !== partnerId) return

      setAllMessage(preve => preve.map(msg => data.messageIds.includes(msg._id)
        ? { ...msg, delivered : true, [data.status] : true }
        : msg
      ))
    }

    const handleDeleted = (data)=>{
      if(data.userId !== partnerId) return

      setAllMessage(preve => preve.map(msg => {
        if(msg._id === data.messageId) return { ...msg, deleted : true, text : "", imageUrl : "", videoUrl : "", replyTo : null }
        if(msg.replyTo?._id === data.messageId) return { ...msg, replyTo : { ...msg.replyTo, deleted : true } }
        return msg
      }))
      setReplyingTo(preve => preve?._id === data.messageId ? null : preve)
    }

    const handleMessageUser = (data)=>{
      if(data._id === partnerId) setDataUser(data)
    }

    // Every message event says which chat it is for. Other chats only update the sidebar.
    const handleHistory = (data)=>{
      if(data.userId === partnerId) setAllMessage(data.messages)
    }

    const handleNewMessage = (data)=>{
      if(data.userId !== partnerId) return

      setAllMessage(preve => preve.some(msg => msg._id === data.message._id) ? preve : [...preve,data.message])
      if(data.message.msgByUserId === partnerId){
        clearTimeout(typingTimer)
        setPartnerTyping(false)
        markSeen()
      }
    }

    socketConnection.on('message-user',handleMessageUser)
    socketConnection.on('message',handleHistory)
    socketConnection.on('new message',handleNewMessage)
    socketConnection.on('message status',handleStatus)
    socketConnection.on('message deleted',handleDeleted)
    socketConnection.on('typing',handleTyping)
    socketConnection.on('last seen',handleLastSeen)
    document.addEventListener('visibilitychange',markSeen)
    // Also runs after a reconnect, to pick up anything missed while offline.
    socketConnection.on('connect',loadChat)
    if(socketConnection.connected) loadChat()

    return ()=>{
      socketConnection.off('message-user',handleMessageUser)
      socketConnection.off('message',handleHistory)
      socketConnection.off('new message',handleNewMessage)
      socketConnection.off('message status',handleStatus)
      socketConnection.off('message deleted',handleDeleted)
      socketConnection.off('typing',handleTyping)
      socketConnection.off('last seen',handleLastSeen)
      document.removeEventListener('visibilitychange',markSeen)
      clearTimeout(typingTimer)
      socketConnection.off('connect',loadChat)
    }
  },[socketConnection,partnerId])

  const handleOnChange = (e)=>{
    const { value } = e.target

    setMessage(preve => {
      return{
        ...preve,
        text : value
      }
    })

    if(value && socketConnection?.connected && Date.now() - lastTypingSent.current > TYPING_SEND_EVERY){
      lastTypingSent.current = Date.now()
      socketConnection.emit('typing',partnerId)
    }
  }

  const authorName = (msg)=> msg.msgByUserId === user._id ? 'You' : dataUser.name

  const handleReply = (msg)=>{
    setReplyingTo(msg)
    messageInput.current?.focus()
  }

  const handleDelete = (msg)=>{
    if(!socketConnection?.connected){
      toast.error('You are offline. Try again in a moment.')
      return
    }
    socketConnection.emit('delete message',msg._id,(reply)=>{
      if(reply?.error) toast.error(reply.message)
    })
  }

  const handleSendMessage = (e)=>{
    e.preventDefault()

    if(!message.text.trim() && !message.imageUrl && !message.videoUrl) return

    if(!socketConnection?.connected){
      toast.error('You are offline. Try again in a moment.')
      return
    }

    // The server knows who is sending from the login, so only the receiver is needed.
    socketConnection.emit('new message',{ receiver : partnerId, ...message, replyTo : replyingTo?._id },(reply)=>{
      if(reply?.error) toast.error(reply.message)
    })
    setMessage(EMPTY_MESSAGE)
    setReplyingTo(null)
    lastTypingSent.current = 0
  }


  return (
    <div style={{ backgroundImage : `url(${backgroundImage})`}} className='bg-no-repeat bg-cover h-screen flex flex-col'>
          <header className='sticky top-0 h-16 shrink-0 bg-white flex justify-between items-center px-4'>
              <div className='flex items-center gap-4'>
                  <Link to={"/"} className='lg:hidden'>
                      <FaAngleLeft size={25}/>
                  </Link>
                  <div>
                      <Avatar
                        width={50}
                        height={50}
                        imageUrl={dataUser?.profile_pic}
                        name={dataUser?.name}
                        userId={dataUser?._id}
                      />
                  </div>
                  <div>
                     <h3 className='font-semibold text-lg my-0 text-ellipsis line-clamp-1'>{dataUser?.name}</h3>
                     <p className='-my-2 text-sm'>
                      {
                        partnerTyping ? <span className='text-primary italic'>typing…</span>
                        : user.onlineUser.includes(partnerId) ? <span className='text-primary'>online</span>
                        : <span className='text-slate-400'>{dataUser.lastSeen ? lastSeenText(dataUser.lastSeen) : 'offline'}</span>
                      }
                     </p>
                  </div>
              </div>

              <div >
                    <button className='cursor-pointer hover:text-primary'>
                      <HiDotsVertical/>
                    </button>
              </div>
          </header>

          {/***show all message */}
          <section className='flex-1 min-h-0 overflow-x-hidden overflow-y-scroll scrollbar relative bg-slate-200 bg-opacity-50'>
                  
                
                  {/**all message show here */}
                  <div className='flex flex-col gap-2 py-2 mx-2' ref={currentMessage}>
                    {
                      allMessage.map((msg)=>{
                        return(
                          <MessageBubble
                            key={msg._id}
                            message={msg}
                            isMine={user._id === msg.msgByUserId}
                            quotedName={msg.replyTo && authorName(msg.replyTo)}
                            onReply={handleReply}
                            onDelete={handleDelete}
                          />
                        )
                      })
                    }
                  </div>


                  {/**upload Image display */}
                  {
                    message.imageUrl && (
                      <div className='w-full h-full sticky bottom-0 bg-slate-700 bg-opacity-30 flex justify-center items-center rounded overflow-hidden'>
                        <div className='w-fit p-2 absolute top-0 right-0 cursor-pointer hover:text-red-600' onClick={handleClearUploadImage}>
                            <IoClose size={30}/>
                        </div>
                        <div className='bg-white p-3'>
                            <img
                              src={message.imageUrl}
                              alt='uploadImage'
                              className='aspect-square w-full h-full max-w-sm m-2 object-scale-down'
                            />
                        </div>
                      </div>
                    )
                  }

                  {/**upload video display */}
                  {
                    message.videoUrl && (
                      <div className='w-full h-full sticky bottom-0 bg-slate-700 bg-opacity-30 flex justify-center items-center rounded overflow-hidden'>
                        <div className='w-fit p-2 absolute top-0 right-0 cursor-pointer hover:text-red-600' onClick={handleClearUploadVideo}>
                            <IoClose size={30}/>
                        </div>
                        <div className='bg-white p-3'>
                            <video 
                              src={message.videoUrl} 
                              className='aspect-square w-full h-full max-w-sm m-2 object-scale-down'
                              controls
                              muted
                              autoPlay
                            />
                        </div>
                      </div>
                    )
                  }

                  {
                    loading && (
                      <div className='w-full h-full flex sticky bottom-0 justify-center items-center'>
                        <Loading/>
                      </div>
                    )
                  }
          </section>

          {/**message being replied to */}
          {
            replyingTo && (
              <div className='shrink-0 bg-white border-t px-4 py-2 flex items-center gap-3'>
                <div className='flex-1 min-w-0 border-l-4 border-primary bg-slate-100 rounded px-2 py-1'>
                  <p className='text-xs font-semibold text-primary'>Replying to {authorName(replyingTo)}</p>
                  <p className='text-sm text-slate-600 line-clamp-1'>{messagePreview(replyingTo)}</p>
                </div>
                <button type='button' aria-label='Cancel reply' onClick={()=>setReplyingTo(null)} className='hover:text-red-600'>
                  <IoClose size={22}/>
                </button>
              </div>
            )
          }

          {/**send message */}
          <section className='h-16 shrink-0 bg-white flex items-center px-4'>
              <div className='relative '>
                  <button onClick={handleUploadImageVideoOpen} className='flex justify-center items-center w-11 h-11 rounded-full hover:bg-primary hover:text-white'>
                    <FaPlus size={20}/>
                  </button>

                  {/**video and image */}
                  {
                    openImageVideoUpload && (
                      <div className='bg-white shadow rounded absolute bottom-14 w-36 p-2'>
                      <form>
                          <label htmlFor='uploadImage' className='flex items-center p-2 px-3 gap-3 hover:bg-slate-200 cursor-pointer'>
                              <div className='text-primary'>
                                  <FaImage size={18}/>
                              </div>
                              <p>Image</p>
                          </label>
                          <label htmlFor='uploadVideo' className='flex items-center p-2 px-3 gap-3 hover:bg-slate-200 cursor-pointer'>
                              <div className='text-purple-500'>
                                  <FaVideo size={18}/>
                              </div>
                              <p>Video</p>
                          </label>

                          <input 
                            type='file'
                            id='uploadImage'
                            accept='image/*'
                            onChange={handleUploadImage}
                            className='hidden'
                          />

                          <input 
                            type='file'
                            id='uploadVideo'
                            accept='video/*'
                            onChange={handleUploadVideo}
                            className='hidden'
                          />
                      </form>
                      </div>
                    )
                  }
                  
              </div>

              {/**input box */}
              <form className='h-full w-full flex gap-2' onSubmit={handleSendMessage}>
                  <input
                    type='text'
                    ref={messageInput}
                    placeholder='Type here message...'
                    className='py-1 px-4 outline-none w-full h-full'
                    value={message.text}
                    onChange={handleOnChange}
                  />
                  <button className='text-primary hover:text-secondary'>
                      <IoMdSend size={28}/>
                  </button>
              </form>
              
          </section>



    </div>
  )
}

export default MessagePage
