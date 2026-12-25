'use client'
import React, { useContext } from 'react'
import { Context } from '../Context'
import { BiMenuAltLeft } from 'react-icons/bi'
import Link from 'next/link'
import { SITE_NAME } from '@/lib/database/secret'

const Sidebar = () => {
  const {sidebar, setSidebar}=useContext(Context)
  return (
    <aside className={`w-full absolute z-50 top-0 h-screen bg-dark/30 ${sidebar? 'flex':'hidden'} md:hidden`}>
      <div className='w-auto min-w-90 bg-light h-screen flex flex-col items-center justify-between p-4'>
        <div className='w-full flex flex-col gap-1'>
          <div className='w-full flex flex-row items-center justify-between border-b border-b-primary space-y-2'>
            <Link href={'/'} className='text-2xl text-primary'>{SITE_NAME}</Link>
            <button className='text-xl cursor-pointer' onClick={()=>setSidebar(!sidebar)}><BiMenuAltLeft/></button>
          </div>
          <div className='w-full flex flex-col gap-1'>
            <Link href={'/items'} className='' onClick={()=>setSidebar(!sidebar)}>Products</Link>
            <Link href={'/items/category'} className='' onClick={()=>setSidebar(!sidebar)}>Categories</Link>
            <Link href={'/vouchers'} className='' onClick={()=>setSidebar(!sidebar)}>Vouchers</Link>
            <Link href={'/reviews'} className='' onClick={()=>setSidebar(!sidebar)}>Reviews</Link>
            <Link href={'/track-orders'} className='' onClick={()=>setSidebar(!sidebar)}>Track Order</Link>
            <Link href={'/faqs'} className='' onClick={()=>setSidebar(!sidebar)}>FAQS</Link>
            <Link href={'/help'} className='' onClick={()=>setSidebar(!sidebar)}>Help</Link>
            <Link href={'/about'} className='' onClick={()=>setSidebar(!sidebar)}>About</Link>
          </div>
        </div>
        <div className='w-full flex flex-row items-center justify-between border-t border-t-primary space-y-2'>
            <Link href={'/contact'} className='' onClick={()=>setSidebar(!sidebar)}>Contact</Link>
            <Link href={'/auth-login'} className='' onClick={()=>setSidebar(!sidebar)}>Login</Link>
          </div>
      </div>

    </aside>
  )
}

export default Sidebar