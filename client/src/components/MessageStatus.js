import React from 'react'
import { IoCheckmark, IoCheckmarkDone } from "react-icons/io5";

// One tick for sent, two for delivered, two blue ones for read.
const MessageStatus = ({ message }) => {
  if(message.seen) return <IoCheckmarkDone size={16} className='text-sky-500 shrink-0' title='Read'/>
  if(message.delivered) return <IoCheckmarkDone size={16} className='text-slate-500 shrink-0' title='Delivered'/>
  return <IoCheckmark size={16} className='text-slate-500 shrink-0' title='Sent'/>
}

export default MessageStatus
