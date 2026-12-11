import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Images } from 'lucide-react';

export default function GalleryModal({ species, open, onClose }) {
  const [index, setIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState(null);
  const photos = species?.gallery || [];

  useEffect(() => {
    setIndex(0);
  }, [species?.id, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % photos.length);
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, photos.length, onClose]);

  if (!open || !species || photos.length === 0) return null;

  const current = photos[index] || photos[0];
  const prev = () => setIndex((i) => (i - 1 + photos.length) % photos.length);
  const next = () => setIndex((i) => (i + 1) % photos.length);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="gallery-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="eyebrow">
              <Images size={12} /> GALERÍA FOTOGRÁFICA REAL · {index + 1} / {photos.length}
            </div>
            <h3>
              {species.name} <span>({species.scientific})</span>
            </h3>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar galería">
            <X size={18} />
          </button>
        </div>

        <div
          className="carousel-stage"
          onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchStartX === null) return;
            const dx = e.changedTouches[0].clientX - touchStartX;
            if (dx > 40) prev();
            if (dx < -40) next();
            setTouchStartX(null);
          }}
        >
          <button type="button" className="carousel-nav prev" onClick={prev} aria-label="Anterior">
            <ChevronLeft size={22} />
          </button>

          <img
            key={current.url}
            src={current.url}
            alt={current.caption}
            className="carousel-img"
            referrerPolicy="no-referrer"
          />

          <button type="button" className="carousel-nav next" onClick={next} aria-label="Siguiente">
            <ChevronRight size={22} />
          </button>
        </div>

        <div className="carousel-caption">{current.caption}</div>

        <div className="carousel-thumbs">
          {photos.map((p, i) => (
            <button
              key={p.url}
              type="button"
              className={`thumb-btn ${i === index ? 'active' : ''}`}
              onClick={() => setIndex(i)}
              aria-label={`Ver foto ${i + 1}`}
            >
              <img src={p.url} alt="" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
