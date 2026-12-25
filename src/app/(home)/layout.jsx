import Footer from '@/components/home/bars/Footer'
import LiveChat from '@/components/home/bars/LiveChat'
import Navbar from '@/components/home/bars/Navbar'
import Sidebar from '@/components/home/bars/Sidebar'
import { SITE_NAME } from '@/lib/database/secret'
import React from 'react'

export const metadata={
  title:'Home',
  description:`Home page of ${SITE_NAME}`
}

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