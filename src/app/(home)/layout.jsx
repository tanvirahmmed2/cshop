import Cartbar from '@/components/home/bars/Cartbar'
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
      <div className='w-full overflow-x-clip relative pt-14 min-h-screen flex flex-col items-center justify-between'>
        <Navbar />
        <Sidebar />
        <Wishlist />
        <Cartbar />
        <main className='w-full flex-1 min-h-[calc(100vh-3.5rem)] flex flex-col'>
          {children}
        </main>
        <Footer />
        <LiveChatForm />
        <LiveChat />
      </div>
    </ContextProvider>
  )
}

export default layout