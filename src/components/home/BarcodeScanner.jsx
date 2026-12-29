'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BiBarcodeReader, BiCamera, BiCameraOff, BiSearch, BiX } from 'react-icons/bi';

const BARCODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'];

export default function BarcodeScanner({ onSelect, triggerClassName = '', showLabel = false }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [searchedCode, setSearchedCode] = useState('');
  const [lookupError, setLookupError] = useState('');

  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const wedgeBufferRef = useRef('');
  const wedgeTimerRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const closeModal = useCallback(() => {
    stopCamera();
    setOpen(false);
    setCameraError('');
  }, [stopCamera]);

  const lookupBarcode = useCallback(
    async (raw) => {
      const cleaned = String(raw || '').trim();
      if (!cleaned) return;
      setCode(cleaned);
      setSearchedCode(cleaned);
      setSearching(true);
      setLookupError('');
      setResults([]);

      try {
        const res = await fetch(`/api/home/search?q=${encodeURIComponent(cleaned)}&limit=6`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          setLookupError(json.error || 'Could not look up barcode.');
          return;
        }
        const items = Array.isArray(json.data) ? json.data : [];
        setResults(items);
        if (onSelect && items.length > 0) {
          onSelect(cleaned, items);
        }
      } catch {
        setLookupError('Network error while searching.');
      } finally {
        setSearching(false);
      }
    },
    [onSelect]
  );

  // Focus input & listen for Escape or hardware keyboard-wedge scanner bursts while open
  useEffect(() => {
    if (!open) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 60);

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeModal();
        return;
      }
      // If user is already typing inside the manual input, let normal form submit handle it
      if (document.activeElement === inputRef.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Enter' && wedgeBufferRef.current.length >= 3) {
        e.preventDefault();
        const scanned = wedgeBufferRef.current;
        wedgeBufferRef.current = '';
        lookupBarcode(scanned);
        return;
      }
      if (e.key.length === 1) {
        wedgeBufferRef.current += e.key;
        if (wedgeTimerRef.current) clearTimeout(wedgeTimerRef.current);
        wedgeTimerRef.current = setTimeout(() => {
          wedgeBufferRef.current = '';
        }, 180);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      if (wedgeTimerRef.current) clearTimeout(wedgeTimerRef.current);
      window.removeEventListener('keydown', onKeyDown);
      stopCamera();
    };
  }, [open, closeModal, lookupBarcode, stopCamera]);

  async function startCamera() {
    setCameraError('');
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported on this browser or requires HTTPS.');
      return;
    }
    if (!('BarcodeDetector' in window)) {
      setCameraError('Live camera barcode detection is not supported in this browser. Use a barcode scanner or type the code below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);

      // Attach stream after state update renders <video>
      requestAnimationFrame(async () => {
        const video = videoRef.current;
        if (!video) {
          stopCamera();
          return;
        }
        video.srcObject = stream;
        await video.play().catch(() => {});

        let detector;
        try {
          detector = new window.BarcodeDetector({ formats: BARCODE_FORMATS });
        } catch {
          detector = new window.BarcodeDetector();
        }

        const scanFrame = async () => {
          if (!streamRef.current || !videoRef.current) return;
          if (videoRef.current.readyState >= 2) {
            try {
              const detected = await detector.detect(videoRef.current);
              if (detected && detected.length > 0 && detected[0].rawValue) {
                const value = String(detected[0].rawValue).trim();
                stopCamera();
                lookupBarcode(value);
                return;
              }
            } catch {
              // ignore transient frame errors
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      });
    } catch {
      stopCamera();
      setCameraError('Camera permission denied or camera unavailable.');
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    lookupBarcode(code);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          triggerClassName ||
          'inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-lg hover:bg-white/10 cursor-pointer transition-colors'
        }
        aria-label="Scan barcode"
        title="Scan barcode"
      >
        <BiBarcodeReader />
        {showLabel ? <span className="text-sm">Scan</span> : null}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="w-full max-w-md rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <div className="flex items-center gap-2">
                <BiBarcodeReader className="text-lg text-[var(--primary)]" />
                <h2 className="text-sm font-medium">Scan or enter barcode</h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                aria-label="Close barcode scanner"
              >
                <BiX className="text-xl" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Manual / Hardware scanner input */}
              <form onSubmit={handleSubmit} className="space-y-2">
                <label className="block text-xs text-[var(--fg-muted)]">
                  Scan with a barcode scanner, or type the code manually
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Enter or scan barcode..."
                    className="input-style min-w-0 flex-1 font-mono text-sm"
                    autoComplete="off"
                  />
                  <button
                    type="submit"
                    disabled={!code.trim() || searching}
                    className="magic-btn-primary shrink-0 px-3.5 py-2 text-sm cursor-pointer disabled:opacity-50"
                  >
                    <BiSearch className="text-base" />
                    <span>Find</span>
                  </button>
                </div>
              </form>

              {/* Camera toggle */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={cameraOn ? stopCamera : startCamera}
                  className="magic-btn-secondary w-full py-2 text-xs cursor-pointer"
                >
                  {cameraOn ? (
                    <>
                      <BiCameraOff className="text-base" />
                      <span>Stop camera</span>
                    </>
                  ) : (
                    <>
                      <BiCamera className="text-base" />
                      <span>Scan with phone camera</span>
                    </>
                  )}
                </button>

                {cameraError ? (
                  <p className="panel-alert-error text-xs">{cameraError}</p>
                ) : null}

                {cameraOn ? (
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-[var(--border)] bg-black">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-6 border border-white/70 rounded-sm">
                      <div className="absolute left-0 right-0 top-1/2 h-px bg-[var(--primary)]" />
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Lookup results */}
              {searching ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-[var(--fg-muted)]">
                  <span className="loader loader-sm" />
                  <span>Searching...</span>
                </div>
              ) : lookupError ? (
                <p className="panel-alert-error text-xs">{lookupError}</p>
              ) : searchedCode ? (
                <div className="space-y-2 border-t border-[var(--border)] pt-3">
                  <p className="text-xs text-[var(--fg-subtle)]">
                    Results for <span className="font-mono text-[var(--fg)]">{searchedCode}</span>
                  </p>
                  {results.length === 0 ? (
                    <p className="py-3 text-xs text-[var(--fg-muted)]">
                      No product found matching this barcode.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)] max-h-60 overflow-y-auto">
                      {results.map((item) => (
                        <Link
                          key={item.id}
                          href={`/products/${item.slug}`}
                          onClick={closeModal}
                          className="flex items-center gap-3 px-3 py-2 hover:bg-[var(--surface-hover)] transition-colors"
                        >
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center">
                            {item.image_url ? (
                              <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
                            ) : (
                              <BiSearch className="text-[var(--fg-subtle)]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[var(--fg)]">{item.name}</p>
                            <p className="truncate text-xs text-[var(--fg-subtle)]">
                              {item.category_name || item.brand_name || 'Product'}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-medium text-[var(--primary)]">
                            ৳{Number(item.price || 0).toLocaleString()}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
