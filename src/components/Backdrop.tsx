import { assets } from '../os/assets';
import type { Account } from '../os/types';

/**
 * Background wallpaper, in the given person's colours. `base` is the
 * colourful layer the session screen blurs.
 */
export function Wallpaper({ variant = 'full', account }: { variant?: 'full' | 'base'; account?: Account }) {
  return (
    <div className="wallpaper" aria-hidden="true" style={account?.wallpaperFilter ? { filter: account.wallpaperFilter } : undefined}>
      <img src={assets.wallpaperBase} alt="" />
      {variant === 'full' && <img src={assets.wallpaperOverlay} alt="" />}
    </div>
  );
}

/** Fog: the protective blur used on Login and the lock screen. */
export function Fog({ className = '' }: { className?: string }) {
  return (
    <div className={`fog ${className}`} aria-hidden="true">
      <div className="fog__dodge" />
      <div className="fog__blur" />
    </div>
  );
}
