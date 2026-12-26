'use client'
import { createContext, useState } from "react";




export const Context= createContext()

export const ContextProvider=({children})=>{
    const [mood, setMood]=useState('light')
    const [categories, setCategories]=useState([])
    const [sidebar, setSidebar]=useState(false)
    const [livehcat, setLiveChat]=useState(false)
    const [wishlistbar, setWishlistBar]=useState(false)
    const [user, setUser]=useState(null)




    const contextValues={
        mood, setMood, categories, setCategories,sidebar, setSidebar,wishlistbar, setWishlistBar,user, setUser,livehcat, setLiveChat
    }

    return <Context.Provider value={contextValues}>{children}</Context.Provider>
}