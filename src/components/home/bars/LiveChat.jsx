'use client'
import React, { useContext } from 'react'
import { BiSupport } from 'react-icons/bi'
import { Context } from '../Context'

const LiveChat = () => {
  const {livehcat, setLiveChat}=useContext(Context)
  return (
    <button className={`text-3xl bg-secondary rounded-full text-white cursor-pointer hover:bg-secondary-dark p-3 absolute bottom-6 right-6 ${livehcat?'hidden':'block'}`} onClick={()=>setLiveChat(!livehcat)}><BiSupport/></button>
  )
}

export default LiveChat