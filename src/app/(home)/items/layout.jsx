import { SITE_NAME } from '@/lib/database/secret'
import React from 'react'


export const metadata={
  title:'Products',
  description:`Product page of ${SITE_NAME}`
}
const ItemsLayout = ({children}) => {
  return (
    <div className="w-full flex-1">{children}</div>
  )
}

export default ItemsLayout