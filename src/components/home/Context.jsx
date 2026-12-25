'use client'
import { createContext, useState } from "react";




export const Context= createContext()

export const ContextProvider=({children})=>{
    const [mood, setMood]=useState('light')
    const [categories, setCategories]=useState([])




    const contextValues={
        mood, setMood, categories, setCategories
    }

    return <Context.Provider value={contextValues}>{children}</Context.Provider>
}