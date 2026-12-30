'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BiChevronLeft, BiChevronRight } from 'react-icons/bi';

/**
 * Auto-sliding & touch/mouse-swipeable horizontal slider.
 * - `always={true}`: slides & swipes on every screen size (Categories, Brands).
 * - `always={false}`: responsive grid below md, auto-sliding & swipeable at md+.
 */
export default function AutoSlider({
  children,
  always = false,
  intervalMs = 3500,
  itemClassName = 'w-[220px] shrink-0 snap-start',
  gridClassName = 'grid grid-cols-2 gap-3',
  ariaLabel = 'Slider',
}) {
  const trackRef = useRef(null);
  const pausedRef = useRef(false);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startScroll: 0,
    moved: false,
    axis: null,
  });
  const [dragging, setDragging] = useState(false);

  const slideByStep = useCallback((direction = 1) => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 4) return;

    const firstChild = el.firstElementChild;
    const step = firstChild
      ? Math.max(firstChild.getBoundingClientRect().width + 12, 180)
      : Math.max(el.clientWidth * 0.6, 220);

    if (direction > 0) {
      if (el.scrollLeft + 8 >= maxScroll) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: step, behavior: 'smooth' });
      }
    } else if (el.scrollLeft <= 8) {
      el.scrollTo({ left: maxScroll, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: -step, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (!intervalMs || intervalMs < 1000) return;
    const timer = setInterval(() => {
      if (pausedRef.current || dragRef.current.active) return;
      const el = trackRef.current;
      if (!el || el.offsetParent === null) return;
      slideByStep(1);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs, slideByStep]);

  // Window-level mouse drag listeners so fast swipes outside the container stay tracked
  useEffect(() => {
    function handleMouseMove(e) {
      if (!dragRef.current.active) return;
      const el = trackRef.current;
      if (!el) return;
      const dx = e.clientX - dragRef.current.startX;
      if (Math.abs(dx) > 5) dragRef.current.moved = true;
      el.scrollLeft = dragRef.current.startScroll - dx;
    }

    function handleMouseUp(e) {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.startX;
      const wasMoved = dragRef.current.moved;
      dragRef.current.active = false;
      setDragging(false);

      if (wasMoved && Math.abs(dx) > 40) {
        slideByStep(dx < 0 ? 1 : -1);
      }

      setTimeout(() => {
        pausedRef.current = false;
        dragRef.current.moved = false;
      }, 200);
    }

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [slideByStep]);

  function onMouseDown(e) {
    if (e.button !== 0) return;
    // Do not hijack button clicks (Add To Cart, Wishlist heart, etc.)
    if (e.target.closest('button')) return;
    const el = trackRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startScroll: el.scrollLeft,
      moved: false,
      axis: 'x',
    };
    pausedRef.current = true;
    setDragging(true);
  }

  function onTouchStart(e) {
    const t = e.touches?.[0];
    const el = trackRef.current;
    if (!t || !el) return;
    dragRef.current = {
      active: true,
      startX: t.clientX,
      startY: t.clientY,
      startScroll: el.scrollLeft,
      moved: false,
      axis: null,
    };
    pausedRef.current = true;
    setDragging(true);
  }

  function onTouchMove(e) {
    if (!dragRef.current.active) return;
    const t = e.touches?.[0];
    const el = trackRef.current;
    if (!t || !el) return;
    const dx = t.clientX - dragRef.current.startX;
    const dy = t.clientY - dragRef.current.startY;
    if (!dragRef.current.axis && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      dragRef.current.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (dragRef.current.axis === 'x') {
      dragRef.current.moved = true;
      el.scrollLeft = dragRef.current.startScroll - dx;
    }
  }

  function onTouchEnd(e) {
    if (!dragRef.current.active) return;
    const t = e.changedTouches?.[0];
    const dx = t ? t.clientX - dragRef.current.startX : 0;
    const isHorizontal = dragRef.current.axis === 'x';
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.axis = null;
    setDragging(false);

    if (isHorizontal && wasMoved && Math.abs(dx) > 35) {
      slideByStep(dx < 0 ? 1 : -1);
    }

    setTimeout(() => {
      pausedRef.current = false;
      dragRef.current.moved = false;
    }, 250);
  }

  function handleClickCapture(e) {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  const items = Array.isArray(children) ? children : [children];

  return (
    <>
      {!always ? <div className={`md:hidden ${gridClassName}`}>{items}</div> : null}

      <div
        className={`relative group/slider ${always ? 'block' : 'hidden md:block'}`}
        onMouseEnter={() => { pausedRef.current = true; }}
        onMouseLeave={() => {
          if (!dragRef.current.active) pausedRef.current = false;
        }}
        aria-label={ariaLabel}
      >
        <button
          type="button"
          onClick={() => slideByStep(-1)}
          aria-label="Previous"
          className="hidden sm:inline-flex absolute left-1 top-1/2 -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] opacity-0 group-hover/slider:opacity-100 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-opacity cursor-pointer"
        >
          <BiChevronLeft className="text-xl" />
        </button>

        <div
          ref={trackRef}
          onMouseDown={onMouseDown}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
          onDragStart={(e) => e.preventDefault()}
          onClickCapture={handleClickCapture}
          className={`flex gap-3 overflow-x-auto no-scrollbar select-none touch-pan-y [&_*]:[-webkit-user-drag:none] ${
            dragging
              ? 'cursor-grabbing scroll-auto snap-none'
              : 'cursor-grab scroll-smooth snap-x snap-mandatory'
          }`}
        >
          {items.map((child, idx) => (
            <div key={child?.key ?? idx} className={`${itemClassName} flex flex-col`}>
              {child}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => slideByStep(1)}
          aria-label="Next"
          className="hidden sm:inline-flex absolute right-1 top-1/2 -translate-y-1/2 z-10 h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] opacity-0 group-hover/slider:opacity-100 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-opacity cursor-pointer"
        >
          <BiChevronRight className="text-xl" />
        </button>
      </div>
    </>
  );
}
