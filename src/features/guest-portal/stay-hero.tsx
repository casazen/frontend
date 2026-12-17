import type { ReactNode } from 'react';

export function StayHero({ photo, children }: { photo?: string; children: ReactNode }) {
  return (
    <section className="stay-hero" data-photo={photo ? true : undefined} data-testid="guest-stay-hero">
      {photo && <img className="stay-hero-photo" src={photo} alt="" referrerPolicy="no-referrer" decoding="async" fetchPriority="high" />}
      <div className="stay-hero-content">{children}</div>
    </section>
  );
}

export function StayPhotoStrip({ photos, label, photoLabel }: {
  photos: readonly string[];
  label: string;
  photoLabel: (index: number) => string;
}) {
  if (photos.length < 2) return null;
  return (
    <section className="stay-photos" aria-label={label}>
      <ul>
        {photos.map((photo, index) => (
          <li key={photo}>
            <a href={photo} target="_blank" rel="noreferrer noopener">
              <img src={photo} alt={photoLabel(index + 1)} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
