'use client';

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { toast } from '@/components/ui/Toaster';

const CART_STORAGE_KEY = 'cshop-cart';

function readStoredCart() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => item && item.key && Number(item.quantity) > 0) : [];
  } catch {
    return [];
  }
}

function writeStoredCart(items) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch { }
}

export const Context = createContext(null);

export const ContextProvider = ({ children }) => {
  const [mood, setMood] = useState('light');
  const [categories, setCategories] = useState([]);
  const [sidebar, setSidebar] = useState(false);
  const [liveChat, setLiveChat] = useState(false);
  const [wishlistBar, setWishlistBar] = useState(false);
  const [wishlist, setWishlist] = useState([]);
  const [cartBar, setCartBar] = useState(false);
  const [cart, setCart] = useState([]);
  const [user, setUser] = useState(null);
  const [stockByVariant, setStockByVariant] = useState({});
  const userRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const persistCart = useCallback((updater) => {
    setCart((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      writeStoredCart(next);
      return next;
    });
  }, []);

  const loadWishlist = useCallback(async () => {
    try {
      const r = await fetch('/api/user/wishlist');
      if (!r.ok) return;
      const j = await r.json().catch(() => null);
      if (j?.ok && Array.isArray(j.data)) setWishlist(j.data);
    } catch { }
  }, []);

  const loadDbCart = useCallback(async () => {
    try {
      const r = await fetch('/api/user/cart');
      if (!r.ok) return;
      const j = await r.json().catch(() => null);
      if (j?.ok && Array.isArray(j.data)) {
        persistCart(j.data);
        if (Array.isArray(j.meta?.removed_out_of_stock) && j.meta.removed_out_of_stock.length > 0) {
          toast.error(`Removed out-of-stock item(s) from cart: ${j.meta.removed_out_of_stock.join(', ')}`);
        }
      }
    } catch { }
  }, [persistCart]);

  useEffect(() => {
    const t = setTimeout(() => {
      setCart(readStoredCart());
    }, 0);

    const onStorage = (e) => {
      if (e.key === CART_STORAGE_KEY) {
        setCart(readStoredCart());
      }
    };
    window.addEventListener('storage', onStorage);

    fetch('/api/home/items/category')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.ok && Array.isArray(j.data)) setCategories(j.data);
      })
      .catch(() => {});

    fetch('/api/user-auth/signin')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.ok && j.data) {
          setUser(j.data);
          fetch('/api/user/wishlist')
            .then((wr) => (wr.ok ? wr.json() : null))
            .then((wj) => {
              if (wj?.ok && Array.isArray(wj.data)) setWishlist(wj.data);
            })
            .catch(() => {});
          fetch('/api/user/cart')
            .then((cr) => (cr.ok ? cr.json() : null))
            .then((cj) => {
              if (cj?.ok && Array.isArray(cj.data)) {
                persistCart(cj.data);
                if (Array.isArray(cj.meta?.removed_out_of_stock) && cj.meta.removed_out_of_stock.length > 0) {
                  toast.error(`Removed out-of-stock item(s) from cart: ${cj.meta.removed_out_of_stock.join(', ')}`);
                }
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    // Connect Socket.IO for live stock updates & automatic out-of-stock cart removal
    let socket;
    try {
      const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || undefined;
      socket = io(socketUrl, {
        path: '/socket.io',
        transports: ['polling', 'websocket'],
        withCredentials: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
        reconnectionDelayMax: 15000,
      });
      socket.on('connect', () => {
        socket.emit('stock:subscribe', { scope: 'all' });
      });
      socket.on('stock:updated', (payload) => {
        const items = Array.isArray(payload?.items) ? payload.items : [];
        if (items.length === 0) return;

        const updates = {};
        for (const it of items) {
          if (it?.variant_id) {
            updates[it.variant_id] = Math.max(0, Number(it.available_stock || 0));
          }
        }
        if (Object.keys(updates).length === 0) return;

        setStockByVariant((prev) => ({ ...prev, ...updates }));

        persistCart((prev) => {
          const removedNames = [];
          const clampedNames = [];
          const next = [];
          for (const ci of prev) {
            const key = ci.variant_id || ci.key;
            if (!(key in updates)) {
              next.push(ci);
              continue;
            }
            const liveStock = updates[key];
            if (liveStock <= 0) {
              removedNames.push(ci.name);
              if (userRef.current && ci.variant_id) {
                fetch(`/api/user/cart?variant_id=${encodeURIComponent(ci.variant_id)}`, { method: 'DELETE' }).catch(() => {});
              }
              continue;
            }
            if (Number(ci.quantity) > liveStock) {
              clampedNames.push(`${ci.name} (${liveStock})`);
              next.push({ ...ci, quantity: liveStock, available_stock: liveStock });
              if (userRef.current && ci.variant_id) {
                fetch('/api/user/cart', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ variant_id: ci.variant_id, quantity: liveStock }),
                }).catch(() => {});
              }
              continue;
            }
            next.push({ ...ci, available_stock: liveStock });
          }

          if (removedNames.length > 0) {
            setTimeout(() => toast.error(`Out of stock — removed from cart: ${removedNames.join(', ')}`), 0);
          }
          if (clampedNames.length > 0) {
            setTimeout(() => toast.error(`Cart quantity adjusted to available stock: ${clampedNames.join(', ')}`), 0);
          }
          return next;
        });
      });
    } catch { }

    return () => {
      clearTimeout(t);
      window.removeEventListener('storage', onStorage);
      if (socket) socket.disconnect();
    };
  }, [persistCart]);

  const getLiveStock = useCallback((variantId, fallbackStock) => {
    if (variantId && variantId in stockByVariant) {
      return stockByVariant[variantId];
    }
    return fallbackStock !== undefined && fallbackStock !== null ? Number(fallbackStock) : undefined;
  }, [stockByVariant]);

  const addToCart = useCallback(async (item, qty = 1, options = {}) => {
    if (!item) return;
    const variantId = item.variant_id || item.default_variant_id || null;
    const key = String(variantId || item.product_id || item.id || '');
    if (!key) return;
    const addQty = Math.max(1, Math.floor(Number(qty) || 1));
    const liveStock = getLiveStock(variantId, item.available_stock);

    if (liveStock !== undefined && liveStock <= 0) {
      toast.error(`"${item.name || 'Product'}" is out of stock.`);
      return;
    }

    const existing = cart.find((i) => i.key === key);
    const desiredQty = (existing ? Number(existing.quantity) : 0) + addQty;
    if (liveStock !== undefined && desiredQty > liveStock) {
      toast.error(`Only ${liveStock} item(s) available for "${item.name || 'Product'}".`);
      return;
    }

    if (userRef.current && variantId) {
      try {
        const res = await fetch('/api/user/cart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ variant_id: variantId, quantity: addQty }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          toast.error(json.error || 'Could not add item to cart.');
          return;
        }
      } catch {
        toast.error('Network error while adding to cart.');
        return;
      }
    }

    persistCart((prev) => {
      const ex = prev.find((i) => i.key === key);
      if (ex) {
        const nextQty = liveStock !== undefined ? Math.min(ex.quantity + addQty, liveStock) : ex.quantity + addQty;
        return prev.map((i) => (i.key === key ? { ...i, quantity: nextQty, available_stock: liveStock ?? i.available_stock } : i));
      }
      const nextItem = {
        key,
        product_id: item.product_id || item.id || null,
        variant_id: variantId,
        slug: item.slug || '',
        name: item.name || 'Product',
        variant_name: Number(item.variant_count || 1) > 1 ? (item.variant_name || '') : '',
        variant_count: Number(item.variant_count || 1),
        image_url: item.image_url || '',
        price: Number(item.price ?? item.final_price ?? item.selling_price ?? 0),
        compare_at_price: item.compare_at_price ? Number(item.compare_at_price) : null,
        available_stock: liveStock ?? null,
        quantity: liveStock !== undefined ? Math.min(addQty, liveStock) : addQty,
      };
      return [...prev, nextItem];
    });

    if (options.openCart !== false) {
      setWishlistBar(false);
      setCartBar(true);
    }
  }, [cart, getLiveStock, persistCart]);

  const updateCartQuantity = useCallback(async (key, nextQty) => {
    const qty = Math.floor(Number(nextQty) || 0);
    const target = cart.find((i) => i.key === key);
    if (!target) return;

    const liveStock = getLiveStock(target.variant_id, target.available_stock);
    if (qty > 0 && liveStock !== undefined && qty > liveStock) {
      toast.error(`Only ${liveStock} item(s) available in stock.`);
      return;
    }

    if (userRef.current && target.variant_id) {
      try {
        const res = qty <= 0
          ? await fetch(`/api/user/cart?variant_id=${encodeURIComponent(target.variant_id)}`, { method: 'DELETE' })
          : await fetch('/api/user/cart', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ variant_id: target.variant_id, quantity: qty }),
            });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          toast.error(json.error || 'Could not update cart.');
          if (json.code === 'OUT_OF_STOCK') {
            persistCart((prev) => prev.filter((i) => i.key !== key));
          }
          return;
        }
      } catch {
        toast.error('Network error while updating cart.');
        return;
      }
    }

    persistCart((prev) => {
      if (qty <= 0) return prev.filter((i) => i.key !== key);
      return prev.map((i) => (i.key === key ? { ...i, quantity: qty, available_stock: liveStock ?? i.available_stock } : i));
    });
  }, [cart, getLiveStock, persistCart]);

  const removeFromCart = useCallback(async (key) => {
    const target = cart.find((i) => i.key === key);
    if (userRef.current && target?.variant_id) {
      fetch(`/api/user/cart?variant_id=${encodeURIComponent(target.variant_id)}`, { method: 'DELETE' }).catch(() => {});
    }
    persistCart((prev) => prev.filter((i) => i.key !== key));
  }, [cart, persistCart]);

  const clearCart = useCallback(async () => {
    if (userRef.current) {
      fetch('/api/user/cart?clear=true', { method: 'DELETE' }).catch(() => {});
    }
    persistCart([]);
  }, [persistCart]);

  const isWishlisted = useCallback((productId, variantId = null) => {
    if (!productId) return false;
    return wishlist.some((w) => w.product_id === productId && (!variantId || !w.variant_id || w.variant_id === variantId));
  }, [wishlist]);

  const removeFromWishlist = useCallback(async (wishlistId) => {
    if (!wishlistId) return;
    try {
      const r = await fetch(`/api/user/wishlist?id=${encodeURIComponent(wishlistId)}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j?.ok) {
        setWishlist((prev) => prev.filter((w) => w.id !== wishlistId));
        toast.success('Removed from wishlist.');
      } else {
        toast.error(j?.error || 'Could not remove from wishlist.');
      }
    } catch {
      toast.error('Network error while updating wishlist.');
    }
  }, []);

  const toggleWishlist = useCallback(async (item) => {
    if (!user) {
      toast.error('Sign in to save products to your wishlist.');
      setCartBar(false);
      setWishlistBar(true);
      return;
    }
    const productId = item?.product_id || item?.id;
    const variantId = item?.variant_id || item?.default_variant_id || null;
    if (!productId) return;

    const existing = wishlist.find((w) => w.product_id === productId && (!variantId || !w.variant_id || w.variant_id === variantId));
    if (existing?.id) {
      await removeFromWishlist(existing.id);
      return;
    }

    try {
      const r = await fetch('/api/user/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: productId, variant_id: variantId }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j?.ok) {
        await loadWishlist();
        toast.success('Added to wishlist.');
      } else {
        toast.error(j?.error || 'Could not save to wishlist.');
      }
    } catch {
      toast.error('Network error while saving to wishlist.');
    }
  }, [user, wishlist, removeFromWishlist, loadWishlist]);

  const { cartCount, cartSubtotal, cartSavings } = useMemo(() => {
    let count = 0;
    let subtotal = 0;
    let savings = 0;
    for (const item of cart) {
      const q = Number(item.quantity || 0);
      const p = Number(item.price || 0);
      const c = item.compare_at_price ? Number(item.compare_at_price) : p;
      count += q;
      subtotal += p * q;
      if (c > p) savings += (c - p) * q;
    }
    return {
      cartCount: count,
      cartSubtotal: Number(subtotal.toFixed(2)),
      cartSavings: Number(savings.toFixed(2)),
    };
  }, [cart]);

  const contextValues = {
    mood, setMood,
    categories, setCategories,
    sidebar, setSidebar,
    wishlistBar, setWishlistBar,
    wishlistbar: wishlistBar,
    wishlist, wishlistCount: wishlist.length,
    isWishlisted, toggleWishlist, removeFromWishlist, loadWishlist,
    cartBar, setCartBar,
    cartbar: cartBar,
    cart, cartCount, cartSubtotal, cartSavings,
    addToCart, updateCartQuantity, removeFromCart, clearCart, loadDbCart,
    stockByVariant, getLiveStock,
    user, setUser,
    liveChat, setLiveChat,
    livehcat: liveChat,
  };

  return <Context.Provider value={contextValues}>{children}</Context.Provider>;
};
