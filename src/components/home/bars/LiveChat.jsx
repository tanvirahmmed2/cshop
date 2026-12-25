import React from 'react'
import { BiSupport } from 'react-icons/bi'

const LiveChat = () => {
  return (
    <button className='text-3xl bg-secondary rounded-full text-white cursor-pointer hover:bg-secondary-dark p-3 absolute bottom-6 right-6'><BiSupport/></button>
  )
}

export default LiveChat