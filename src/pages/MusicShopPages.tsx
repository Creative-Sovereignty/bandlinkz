import { useState } from 'react';
import { ExternalLink, Pause, Play, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { BAND_PROFILE, DISCOGRAPHY_TRACKS } from '../data/bandData';
import type { CartItem, ShopItem, Track } from '../types';
import { buildCashAppUrl, formatCurrency, formatSeconds } from '../utils/crypto';
import { MerchArtwork, SafeImage } from '../components/Media';

interface DiscographyPageProps {
  activeTrack: Track | null;
  isPlaying: boolean;
  elapsed: number;
  onToggleTrack: (track: Track) => void;
  onBuySong: (track: Track) => void;
}

export function DiscographyPage({
  activeTrack,
  isPlaying,
  elapsed,
  onToggleTrack,
  onBuySong,
}: DiscographyPageProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-mono text-bz-accent">30-Second Interactive Previews</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Discography
          </h1>
          <p className="text-sm sm:text-base text-bz-muted">
            Play 30-second previews directly in the browser or purchase lossless digital tracks
            with instant Cash App checkout.
          </p>
        </div>
        <p className="text-xs font-mono text-bz-muted">
          Direct to artist · {BAND_PROFILE.cashtag}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DISCOGRAPHY_TRACKS.map((track, idx) => {
          const isCurrent = activeTrack?.id === track.id;
          const playingThis = isCurrent && isPlaying;
          const pct = isCurrent ? Math.min((elapsed / 30) * 100, 100) : 0;

          return (
            <div
              key={track.id}
              className={`p-5 bz-card border transition-colors space-y-4 bg-bz-surface ${
                playingThis ? 'border-bz-accent' : 'border-bz-border'
              }`}
            >
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onToggleTrack(track)}
                  aria-label={
                    playingThis ? `Pause ${track.title}` : `Play 30 second preview of ${track.title}`
                  }
                  className="relative w-20 h-20 bz-sub overflow-hidden shrink-0 border border-bz-border-strong group"
                >
                  <SafeImage
                    src={track.cover}
                    alt={track.title}
                    className={`w-full h-full object-cover transition-transform duration-300 ${
                      playingThis ? 'scale-105 opacity-55' : 'group-hover:scale-105'
                    }`}
                  />
                  <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                        playingThis
                          ? 'bg-bz-accent text-bz-accent-fg'
                          : 'bg-white/95 text-zinc-950 group-hover:bg-bz-accent group-hover:text-bz-accent-fg'
                      }`}
                    >
                      {playingThis ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </span>
                  </div>
                </button>

                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-xs font-mono text-bz-muted truncate">
                    0{idx + 1} · {track.release}
                  </p>
                  <h2 className="font-display text-lg font-bold text-bz-text truncate">
                    {track.title}
                  </h2>
                  <p className="text-xs text-bz-muted font-mono tabular-nums">
                    30s preview · Full track {track.durationLabel} · {track.bpm} BPM
                  </p>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="h-1.5 w-full bg-bz-input rounded-full overflow-hidden">
                  <div
                    className="h-full bg-bz-accent rounded-full transition-all duration-100"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between font-mono text-[11px] text-bz-muted tabular-nums">
                  <span className="flex items-center gap-2">
                    <span>{isCurrent ? formatSeconds(elapsed) : '0:00'}</span>
                    {playingThis && (
                      <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                        <span className="w-0.5 h-full bg-bz-accent eq-bar-1" />
                        <span className="w-0.5 h-full bg-bz-accent eq-bar-2" />
                        <span className="w-0.5 h-full bg-bz-accent eq-bar-3" />
                      </span>
                    )}
                  </span>
                  <span>0:30</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-bz-border">
                <button
                  type="button"
                  onClick={() => onToggleTrack(track)}
                  className="min-h-[44px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-xs font-semibold text-bz-text transition-colors"
                >
                  {playingThis ? 'Pause Preview' : 'Play 30s Preview'}
                </button>
                <button
                  type="button"
                  onClick={() => onBuySong(track)}
                  className="min-h-[44px] px-4 bz-ctrl bg-[#00D632] hover:bg-[#00e838] text-zinc-950 font-mono text-xs font-bold tabular-nums transition-colors"
                >
                  Buy Track · {formatCurrency(track.price)}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ShopPageProps {
  shopItems: ShopItem[];
  cart: CartItem[];
  onAddToCart: (
    item: { id: string; title: string; price: number; variant: string },
    openCheckoutNow?: boolean,
  ) => void;
  onRemoveFromCart: (cartKey: string) => void;
  onOpenCashAppModal: () => void;
}

export function ShopPage({
  shopItems,
  cart,
  onAddToCart,
  onRemoveFromCart,
  onOpenCashAppModal,
}: ShopPageProps) {
  const [filter, setFilter] = useState<'All' | 'Merch' | 'Music'>('All');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  const filteredItems = shopItems.filter((item) =>
    filter === 'All' ? true : item.category === filter,
  );
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const getVariant = (item: ShopItem) => selectedVariants[item.id] ?? item.variants[0];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-bz-cash-text">
            Seamless Cash App Checkout · {BAND_PROFILE.cashtag}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Mini Shop
          </h1>
          <p className="text-sm text-bz-muted">
            Official band merch, vinyl pressings, cassettes, and custom designs from the Cloud
            Studio.
          </p>
        </div>

        {/* Interactive Segmented Filter Control */}
        <div className="inline-flex items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border self-start">
          {(['All', 'Merch', 'Music'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[38px] px-4 bz-ctrl text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === tab
                  ? 'bg-bz-accent text-bz-accent-fg'
                  : 'text-bz-muted hover:text-bz-text'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Active Bag Summary */}
      {cart.length > 0 && (
        <section className="p-5 bz-card bg-bz-surface border border-bz-cash-text/50 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-bz-cash-text" />
              <h2 className="font-display text-lg font-bold text-bz-text">
                Your Bag ({cartCount} {cartCount === 1 ? 'item' : 'items'})
              </h2>
            </div>
            <p className="font-display text-2xl font-extrabold text-bz-text tabular-nums">
              {formatCurrency(cartTotal)}
            </p>
          </div>

          <div className="divide-y divide-bz-border">
            {cart.map((c) => (
              <div
                key={c.cartKey}
                className="py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="text-bz-text font-medium truncate">
                    {c.qty} × {c.title}
                  </p>
                  <p className="text-xs text-bz-muted">{c.variant}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-bz-text-sec tabular-nums">
                    {formatCurrency(c.price * c.qty)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFromCart(c.cartKey)}
                    aria-label={`Remove ${c.title} from bag`}
                    className="min-w-[36px] min-h-[36px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-muted hover:text-bz-danger flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenCashAppModal}
            className="w-full min-h-[48px] px-5 py-3 bz-ctrl bg-[#00D632] hover:bg-[#00e838] text-zinc-950 font-display font-bold text-sm transition-colors"
          >
            Pay {formatCurrency(cartTotal)} with Cash App
          </button>
        </section>
      )}

      {/* Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredItems.map((item) => {
          const activeVariant = getVariant(item);
          return (
            <div
              key={item.id}
              className="bz-card bg-bz-surface border border-bz-border overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] w-full bg-bz-input overflow-hidden border-b border-bz-border">
                {item.image ? (
                  <SafeImage
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <MerchArtwork kind={item.artKind ?? 'tee'} title={item.title} />
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-mono text-bz-muted">{item.category}</span>
                    <span className="font-mono text-base font-bold text-bz-text tabular-nums">
                      {formatCurrency(item.price)}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-bz-text">{item.title}</h2>
                  <p className="text-sm text-bz-muted leading-relaxed">{item.description}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-bz-border">
                  <div className="flex flex-wrap gap-1.5">
                    {item.variants.map((variant) => (
                      <button
                        key={variant}
                        type="button"
                        onClick={() =>
                          setSelectedVariants((prev) => ({ ...prev, [item.id]: variant }))
                        }
                        className={`min-h-[34px] px-3 bz-ctrl font-mono text-xs transition-colors ${
                          activeVariant === variant
                            ? 'bg-bz-inverted-bg text-bz-inverted-fg font-bold'
                            : 'bg-bz-btn text-bz-muted hover:text-bz-text border border-bz-border'
                        }`}
                      >
                        {variant}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onAddToCart({
                          id: item.id,
                          title: item.title,
                          price: item.price,
                          variant: activeVariant,
                        })
                      }
                      className="min-h-[44px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to Bag</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onAddToCart(
                          {
                            id: item.id,
                            title: item.title,
                            price: item.price,
                            variant: activeVariant,
                          },
                          true,
                        )
                      }
                      className="min-h-[44px] px-4 bz-ctrl bg-[#00D632] hover:bg-[#00e838] text-zinc-950 font-mono text-xs font-bold transition-colors"
                    >
                      $ Cash App Buy
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Direct Band Tip Link */}
      <div className="p-6 bz-card bg-bz-surface-alt border border-bz-border flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-bz-text">Support the Tour Fund</h2>
          <p className="text-sm text-bz-muted">
            Send a direct tip for van gas, guitar strings, and analog tape directly to the band.
          </p>
        </div>
        <a
          href={buildCashAppUrl(BAND_PROFILE.cashtag)}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-[#00D632]/15 hover:bg-[#00D632] border border-bz-cash-text/50 text-bz-cash-text hover:text-zinc-950 font-mono text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Send Tip to {BAND_PROFILE.cashtag}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
