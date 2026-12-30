import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ZoomIn, X } from 'lucide-react';

interface ZoomableImageProps {
  src: string;
  srcSet?: string;
  sizes?: string;
  /** Lupa daxilində göstərilən yüksək keyfiyyətli versiya — yalnız ilk toxunuşda/hoverdə yüklənir */
  zoomSrc: string;
  alt: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  onError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
  /** Lupa böyütmə əmsalı */
  zoom?: number;
  /** Lupa dairəsinin diametri (px) */
  lensSize?: number;
  /** Lupa düyməsinin mətni (ekran oxuyucular üçün) */
  zoomLabel: string;
  closeLabel: string;
  /** Lupa sönülü olanda barmaqla sola/sağa sürüşdürmə */
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
}

/**
 * Lupa susmaya görə SÖNÜLÜDÜR: küncdəki düyməyə klik edəndə aktivləşir, yenə klik edəndə bağlanır.
 * Sönülü olanda barmaqla sürüşdürmə şəkli dəyişir və səhifə normal scroll olunur.
 * Aktiv olanda lupa siçanı / barmağı izləyir.
 */
const ZoomableImage: React.FC<ZoomableImageProps> = ({
  src, srcSet, sizes, zoomSrc, alt,
  loading = 'eager', fetchPriority = 'auto', onError,
  zoom = 2.4, lensSize = 150,
  zoomLabel, closeLabel, onSwipeLeft, onSwipeRight,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [box, setBox] = useState({ w: 0, h: 0 });

  const updatePos = useCallback((clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    setPos({ x, y });
    setBox({ w: rect.width, h: rect.height });
  }, []);

  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  // Şəkil dəyişəndə lupa bağlanır.
  useEffect(() => setActive(false), [src]);

  const toggle = () => {
    const el = containerRef.current;
    if (!active && el) {
      const r = el.getBoundingClientRect();
      updatePos(r.left + r.width / 2, r.top + r.height / 2); // ortadan başlayır
    }
    setActive(!active);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    swipeStart.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    if (active) updatePos(t.clientX, t.clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (active || !start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    (dx < 0 ? onSwipeLeft : onSwipeRight)?.();
  };

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative', width: '100%', height: '100%', touchAction: active ? 'none' : 'pan-y pinch-zoom' }}
      onMouseMove={(e) => { if (active) updatePos(e.clientX, e.clientY); }}
      onTouchStart={handleTouchStart}
      onTouchMove={(e) => { if (active && e.touches.length === 1) updatePos(e.touches[0].clientX, e.touches[0].clientY); }}
      onTouchEnd={handleTouchEnd}
    >
      <img
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        draggable={false}
        onError={onError}
        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
      />

      {/* Lupa düyməsi — sağ-üst küncdə: endirim nişanı və şəkil sayğacı ilə üst-üstə düşmür. */}
      <button
        type="button"
        onClick={toggle}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onMouseMove={(e) => e.stopPropagation()}
        aria-label={active ? closeLabel : zoomLabel}
        aria-pressed={active}
        style={{
          position: 'absolute', top: 12, right: 12,
          width: 40, height: 40, borderRadius: '50%', border: 'none', cursor: 'pointer',
          background: active ? 'rgba(0,0,0,0.85)' : 'rgba(0,0,0,0.5)', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 7,
        }}
      >
        {active ? <X size={18} /> : <ZoomIn size={18} />}
      </button>

      {active && box.w > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: pos.x - lensSize / 2,
            top: pos.y - lensSize / 2,
            width: lensSize,
            height: lensSize,
            borderRadius: '50%',
            border: '3px solid #fff',
            boxShadow: '0 6px 24px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(0,0,0,0.08)',
            pointerEvents: 'none',
            backgroundColor: '#fff',
            backgroundImage: `url(${zoomSrc})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: `${box.w * zoom}px ${box.h * zoom}px`,
            backgroundPosition: `${lensSize / 2 - pos.x * zoom}px ${lensSize / 2 - pos.y * zoom}px`,
            zIndex: 6,
          }}
        />
      )}
    </div>
  );
};

export default ZoomableImage;
