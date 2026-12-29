'use client';

import { createContext, useEffect, useState } from 'react';

export const Context = createContext(null);

export const ContextProvider = ({ children }) => {
  const [mood, setMood] = useState('light');
  const [categories, setCategories] = useState([]);
  const [sidebar, setSidebar] = useState(false);
  const [liveChat, setLiveChat] = useState(false);
  const [wishlistBar, setWishlistBar] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetch('/api/home/items/category')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.ok && Array.isArray(j.data)) setCategories(j.data);
      })
      .catch(() => {});

    fetch('/api/user-auth/signin')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.ok && j.data) setUser(j.data);
      })
      .catch(() => {});
  }, []);

  const contextValues = {
    mood, setMood,
    categories, setCategories,
    sidebar, setSidebar,
    wishlistBar, setWishlistBar,
    wishlistbar: wishlistBar,
    user, setUser,
    liveChat, setLiveChat,
    livehcat: liveChat,
  };

  return <Context.Provider value={contextValues}>{children}</Context.Provider>;
};
