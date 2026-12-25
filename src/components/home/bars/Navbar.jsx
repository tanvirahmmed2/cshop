'use client'
import React, { useContext } from 'react'
import Link from 'next/link'
import { SITE_NAME } from '@/lib/database/secret'
import { FaHouseUser } from "react-icons/fa6";
import { BsFillCartCheckFill } from "react-icons/bs";
import { BiMenuAltLeft } from 'react-icons/bi';
import { Context } from '../Context';

const Navbar = () => {
  const {categories, sidebar, setSidebar, wishlistBar, setWishlistBar}=useContext(Context)
  return (
    <nav className='w-full flex flex-col items-center justify-between absolute top-0 right-0'>
      <div className='w-full bg-primary dark:bg-primary-dark text-light h-14 flex flex-row items-center justify-between px-4'>
        <Link href={'/'} className='text-2xl'>
          <span>{SITE_NAME}</span>
        </Link>
        <div className='w-auto flex flex-row items-center justify-between gap-4'>
          <input placeholder='search' className='input-style'/>
          <Link href={'/user-auth'} className='text-xl cursor-pointer px-4'><FaHouseUser/></Link>
          <button className='hidden md:block text-xl cursor-pointer px-4' onClick={()=>setWishlistBar(!wishlistBar)}><BsFillCartCheckFill/></button>
          <button className={`text-xl md:hidden cursor-pointer px-4`} onClick={()=>setSidebar(!sidebar)}><BiMenuAltLeft/></button>
        </div>

      </div>
      <div className='w-full bg-primary-light dark:bg-primary text-light h-12 hidden md:flex flex-row items-center justify-between px-4 relative'>
        <div className='w-auto h-12 relative group flex items-center justify-center'>
          <Link href={'/items/category'} className='h-12 flex items-center justify-center'>Choose Categories</Link>
          <div className='w-auto absolute top-12 bg-primary-light hidden group-hover:flex left-0 flex-col items-start min-w-60 px-4 gap-2'>
            {
              categories.length===0?<p className='py-2'>No category found!</p>:<Link href={'/'} className='hover:bg-primary-light/50 w-full bg-primary-light cursor-pointer py-2'>he</Link>
            }
          </div>

        </div>
        <Link href={'/items'}>Products</Link>

      </div>

    </nav>
  )
}

export default Navbar