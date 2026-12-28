'use client';

import { useContext } from 'react';
import { BiSupport } from 'react-icons/bi';
import { Context } from '../Context';

const LiveChat = () => {
  const { liveChat, setLiveChat } = useContext(Context);
  return (
    <button
      type="button"
      className={`fixed bottom-6 right-6 z-40 text-2xl bg-secondary rounded-full text-white cursor-pointer hover:bg-secondary-dark p-3.5 shadow-lg transition-transform hover:scale-105 ${
        liveChat ? 'hidden' : 'block'
      }`}
      onClick={() => setLiveChat(true)}
      aria-label="Open live chat"
    >
      <BiSupport />
    </button>
  );
};

export default LiveChat;
