import React from 'react'

const SubscriberForm = () => {
  return (
    <div className='w-full flex flex-col items-start justify-baseline gap-4 '>
        <p>Latest update about latest offers and products</p>
        <div className='w-full flex flex-row items-center justify-between gap-4'>
            <input type="email" className='input-style w-full h-12' />
            <button className='px-4 rounded bg-secondary hover:bg-secondary-dark h-12 cursor-pointer text-white'>Subscribe</button>
        </div>
    </div>
  )
}

export default SubscriberForm