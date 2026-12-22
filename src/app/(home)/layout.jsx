import Footer from '@/components/home/bars/Footer'
import LiveChat from '@/components/home/bars/LiveChat'
import Navbar from '@/components/home/bars/Navbar'
import Sidebar from '@/components/home/bars/Sidebar'
import React from 'react'

const layout = ({children}) => {
  return (
    <div>
      <Navbar/>
      <Sidebar/>
      {children}
      <Footer/>
      <LiveChat/>
    </div>
  )
}

export default layout