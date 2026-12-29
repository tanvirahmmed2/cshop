'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { BiX } from 'react-icons/bi';
import { Context } from '../Context';

const Wishlist = () => {
  const { wishlistBar, setWishlistBar, user } = useContext(Context);
  if (!wishlistBar) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setWishlistBar(false)}>
      <div
        className="w-80 sm:w-96 bg-[var(--surface)] h-full shadow-2xl flex flex-col justify-between p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="text-lg font-semibold">Wishlist</h2>
            <button type="button" onClick={() => setWishlistBar(false)} className="text-2xl cursor-pointer" aria-label="Close wishlist">
              <BiX />
            </button>
          </div>
          {!user ? (
            <div className="space-y-3 text-sm text-[var(--fg-muted)]">
              <p>Sign in to view and manage your saved items.</p>
              <Link href="/user-auth/signin" onClick={() => setWishlistBar(false)} className="magic-btn-primary inline-flex">
                Sign In
              </Link>
            </div>
          ) : (
            <div className="space-y-3 text-sm text-[var(--fg-muted)]">
              <p>Manage all your saved wishlist items from your dashboard.</p>
              <Link href={`/user/${user.id}/wishlist`} onClick={() => setWishlistBar(false)} className="magic-btn-primary inline-flex">
                Open Wishlist
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Wishlist;
