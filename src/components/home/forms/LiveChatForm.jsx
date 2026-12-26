'use client'
import React, { useContext } from 'react'
import { Context } from '../Context'
import { SITE_NAME } from '@/lib/database/secret'
import { BiMinus } from 'react-icons/bi'

const LiveChatForm = () => {
  const {livehcat, setLiveChat}=useContext(Context)
  return (
    <div className={`w-100 h-150 border rounded-lg ${livehcat?'flex':'hidden'} flex-col items-center justify-between border-primary bg-light absolute bottom-6 right-6`}>
      <div className='w-full flex flex-row items-center justify-between px-4 py-2 border-b border-b-primary'>
        <p>Talk with {SITE_NAME}</p>
      <button onClick={()=>setLiveChat(!livehcat)} className='text-xl text-primary cursor-pointer'><BiMinus/></button>
      </div>
      <div>

      </div>
      <div>

      </div>
      
    </div>
  )
}

export default LiveChatForm