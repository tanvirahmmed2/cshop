'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BiBarcodeReader, BiCamera, BiCameraOff, BiImage, BiSearch, BiX } from 'react-icons/bi';

export default function BarcodeScanner({ onSelect, triggerClassName = '', showLabel = false }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [searchedCode, setSearchedCode] = useState('');
  const [lookupError, setLookupError] = useState('');

  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const streamRef = useRef(null);
  const wedgeBufferRef = useRef('');
  const wedgeTimerRef = useRef(null);

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop?.();
    } catch { }
    controlsRef.current = null;

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('');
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

  // Start rear camera via @zxing/browser once <video> is reliably mounted
  useEffect(() => {
    if (!open || !cameraOn) return;
    let cancelled = false;

    const video = videoRef.current;
    async function runScanner() {
      if (!video) return;

      if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera requires HTTPS (or localhost). Use "Take Barcode Photo" below instead.');
        setCameraOn(false);
        return;
      }

      setCameraError('');
      setCameraStatus('Starting camera...');

      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (cancelled) return;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        streamRef.current = stream;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        await video.play().catch(() => {});

        setCameraStatus('Point your camera at a barcode...');

        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromStream(stream, video, (result) => {
          if (cancelled || !result) return;
          const text = String(result.getText?.() || '').trim();
          if (!text) return;
          cancelled = true;
          stopCamera();
          lookupBarcode(text);
        });

        if (cancelled) {
          controls?.stop?.();
        } else {
          controlsRef.current = controls;
        }
      } catch (err) {
        if (cancelled) return;
        stopCamera();
        const msg = err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access or use "Take Barcode Photo" below.'
          : err?.name === 'NotFoundError'
            ? 'No camera found on this device. Use "Take Barcode Photo" or type the barcode below.'
            : 'Could not start live camera. On HTTP LAN links, use "Take Barcode Photo" below.';
        setCameraError(msg);
      }
    }

    runScanner();

    return () => {
      cancelled = true;
      try { controlsRef.current?.stop?.(); } catch { }
      controlsRef.current = null;
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop();
        streamRef.current = null;
      }
      if (video) {
        video.srcObject = null;
      }
    };
  }, [open, cameraOn, lookupBarcode, stopCamera]);

  // Focus input & listen for Escape or hardware keyboard-wedge scanner bursts while open
  useEffect(() => {
    if (!open) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 60);

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeModal();
        return;
      }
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
    };
  }, [open, closeModal, lookupBarcode]);

  async function handlePhotoCapture(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError('');
    setCameraStatus('Reading barcode from photo...');
    const url = URL.createObjectURL(file);
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(url);
      const text = String(result?.getText?.() || '').trim();
      if (!text) {
        setCameraError('Could not detect a barcode in that photo. Try a clearer, closer shot.');
        return;
      }
      lookupBarcode(text);
    } catch {
      setCameraError('No barcode detected in that photo. Ensure the barcode is sharp and well-lit.');
    } finally {
      URL.revokeObjectURL(url);
      setCameraStatus('');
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

              {/* Live camera + photo capture fallback (works on iOS Safari, Android Chrome, HTTP LAN) */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => (cameraOn ? stopCamera() : (setCameraError(''), setCameraOn(true)))}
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
                        <span>Live camera</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="magic-btn-secondary w-full py-2 text-xs cursor-pointer"
                  >
                    <BiImage className="text-base" />
                    <span>Take barcode photo</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoCapture}
                    className="sr-only"
                  />
                </div>

                {cameraStatus ? (
                  <p className="text-xs text-[var(--fg-muted)]">{cameraStatus}</p>
                ) : null}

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
