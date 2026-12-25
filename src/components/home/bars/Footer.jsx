import React from 'react'
import SubscriberForm from '../forms/SubscriberForm'
import { SITE_ADRESS, SITE_CONTACT, SITE_DESCRIPTION, SITE_EMAIL, SITE_NAME } from '@/lib/database/secret'
import Link from 'next/link'

const Footer = () => {
  return (
    <div className='w-full px-4 py-10 space-y-3 flex flex-col items-center justify-between bg-dark/20'>
      <SubscriberForm/>
      <div className='w-full flex flex-col items-start md:flex-row justify-between gap-4'>
        <div className='w-full flex flex-col items-start gap-2'>
          <p className='text-2xl'>{SITE_NAME}</p>
          <p>{SITE_DESCRIPTION}</p>
          <p>{SITE_ADRESS}</p>
          <p>{SITE_EMAIL}</p>
          <p>{SITE_CONTACT}</p>
        </div>
        <div className='w-full flex flex-col items-start gap-2'>
          <h1 className='text-xl'>Quick Links</h1>
          <Link href={'/items'}>Products</Link>
          <Link href={'/items/category'}>Categories</Link>
          <Link href={'/vouchers'}>Vouchers</Link>
          <Link href={'/reviews'}>Reviews</Link>
          <Link href={'/track-orders'}>Track Oder</Link>
        </div>
        <div className='w-full flex flex-col items-start gap-2'>
          <h1 className='text-xl'>Important</h1>
          <Link href={'/privacy-policy'}>Privacy Policy</Link>
          <Link href={'/term-conditions'}>Term & Conditions</Link>
          <Link href={'/help'}>Help</Link>
          <Link href={'/about/delivery'}>Delivery Systems</Link>
          <Link href={'/partners'}>Partners</Link>
        </div>

      </div>
      <div className='w-full flex flex-row items-center justify-between'>
        <p>Alrights are reserved.</p>
        <p>{SITE_NAME}</p>
      </div>
    </div>
  )
}

export default Footer