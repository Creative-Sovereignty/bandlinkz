import { useEffect, useMemo, useState } from 'react';
import { Disc3 } from 'lucide-react';
import type { MerchArtKind } from '../types';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function SafeImage({ src, alt, className = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-bz-surface-alt border border-bz-border flex flex-col items-center justify-center text-bz-muted p-4 ${className}`}
      >
        <Disc3 className="w-7 h-7 mb-1.5 text-bz-accent" />
        <span className="text-[11px] font-mono text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function MerchArtwork({ kind, title }: { kind: MerchArtKind; title: string }) {
  return (
    <div
      role="img"
      aria-label={title}
      className="w-full h-full bg-[#111115] flex items-center justify-center p-3 select-none relative overflow-hidden"
    >
      {kind === 'tee' && (
        <svg viewBox="0 0 160 160" className="w-full h-full max-w-[130px]">
          <path
            d="M52 24 L68 24 Q80 38 92 24 L108 24 L142 48 L128 74 L112 64 L112 140 L48 140 L48 64 L32 74 L18 48 Z"
            fill="#1D1D22"
            stroke="#3F3F46"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="80" cy="78" r="20" fill="none" stroke="var(--bz-accent)" strokeWidth="2.2" />
          <path d="M72 78 L80 64 L88 78 L80 92 Z" fill="var(--bz-accent)" />
          <line x1="62" y1="108" x2="98" y2="108" stroke="#F4F4F5" strokeWidth="2" />
          <line x1="68" y1="115" x2="92" y2="115" stroke="#A1A1AA" strokeWidth="1.5" />
        </svg>
      )}
      {kind === 'hoodie' && (
        <svg viewBox="0 0 160 160" className="w-full h-full max-w-[130px]">
          <path
            d="M58 26 Q80 12 102 26 L112 36 L142 60 L128 106 L114 96 L112 140 L48 140 L46 96 L32 106 L18 60 L48 36 Z"
            fill="#1B1B21"
            stroke="#3F3F46"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M68 32 Q80 46 92 32" fill="none" stroke="#52525B" strokeWidth="2.2" />
          <rect x="62" y="96" width="36" height="22" rx="4" fill="#141418" stroke="#3F3F46" strokeWidth="1.8" />
          <circle cx="80" cy="68" r="10" fill="none" stroke="var(--bz-accent)" strokeWidth="2.2" />
          <circle cx="80" cy="68" r="3" fill="var(--bz-accent)" />
        </svg>
      )}
      {kind === 'cassette' && (
        <svg viewBox="0 0 160 160" className="w-full h-full max-w-[130px]">
          <rect x="18" y="42" width="124" height="78" rx="8" fill="#1C1C22" stroke="#52525B" strokeWidth="2.5" />
          <rect x="28" y="52" width="104" height="44" rx="4" fill="var(--bz-accent)" />
          <rect x="44" y="65" width="72" height="20" rx="10" fill="#121216" />
          <circle cx="58" cy="75" r="6" fill="#F4F4F5" />
          <circle cx="102" cy="75" r="6" fill="#F4F4F5" />
          <line x1="64" y1="75" x2="96" y2="75" stroke="#52525B" strokeWidth="2" />
          <path d="M44 120 L52 104 L108 104 L116 120 Z" fill="#141418" stroke="#52525B" strokeWidth="2" />
        </svg>
      )}
      {kind === 'tote' && (
        <svg viewBox="0 0 160 160" className="w-full h-full max-w-[130px]">
          <path
            d="M58 58 L58 34 Q58 20 80 20 Q102 20 102 34 L102 58"
            fill="none"
            stroke="#D4D4D8"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect x="38" y="56" width="84" height="86" rx="4" fill="#E4E4E7" stroke="#A1A1AA" strokeWidth="2" />
          <circle cx="80" cy="96" r="22" fill="#09090B" />
          <circle cx="80" cy="96" r="7" fill="var(--bz-accent)" />
          <circle cx="80" cy="96" r="2" fill="#09090B" />
        </svg>
      )}
    </div>
  );
}

export function CashAppQR({ cashtag }: { cashtag: string }) {
  const cells = useMemo(() => {
    const arr: boolean[] = [];
    for (let i = 0; i < 64; i += 1) {
      const row = Math.floor(i / 8);
      const col = i % 8;
      const isCorner =
        (row < 2 && col < 2) || (row < 2 && col > 5) || (row > 5 && col < 2);
      arr.push(isCorner || (i * 7 + cashtag.length) % 3 !== 0);
    }
    return arr;
  }, [cashtag]);

  return (
    <div className="bg-white p-3.5 rounded-2xl inline-flex flex-col items-center">
      <div className="grid grid-cols-8 gap-1 w-28 h-28" aria-label={`Cash App QR code for ${cashtag}`}>
        {cells.map((on, i) => (
          <div key={i} className={`rounded-[2px] ${on ? 'bg-[#00D632]' : 'bg-zinc-100'}`} />
        ))}
      </div>
      <span className="mt-2 font-mono text-xs font-bold text-zinc-950">{cashtag}</span>
    </div>
  );
}
