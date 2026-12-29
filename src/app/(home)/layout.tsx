import Footer from '@/components/home/bars/Footer'
import LiveChat from '@/components/home/bars/LiveChat'
import Navbar from '@/components/home/bars/Navbar'
import Sidebar from '@/components/home/bars/Sidebar'
import Wishlist from '@/components/home/bars/Wishlist'
import { ContextProvider } from '@/components/home/Context'
import LiveChatForm from '@/components/home/forms/LiveChatForm'
import { SITE_NAME } from '@/lib/database/secret'
import React from 'react'

export const metadata = {
  title: 'Home',
  description: `Home page of ${SITE_NAME}`
}

const layout = ({ children }) => {
  return (
    <ContextProvider>
      <div className='w-full overflow-hidden relative pt-14 md:pt-28 min-h-screen flex flex-col items-center justify-between'>
        <Navbar />
        <Sidebar />
        <Wishlist />
        {children}
        <Footer />
        <LiveChatForm />
        <LiveChat />
      </div>
    </ContextProvider>
  )
}

export default layout