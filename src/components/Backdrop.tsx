import { assets } from '../os/assets';

/** Background wallpaper. `base` is the colourful layer the session screen blurs. */
export function Wallpaper({ variant = 'full' }: { variant?: 'full' | 'base' }) {
  return (
    <div className="wallpaper" aria-hidden="true">
      <img src={assets.wallpaperBase} alt="" />
      {variant === 'full' && <img src={assets.wallpaperOverlay} alt="" />}
    </div>
  );
}

/** Fog: the protective blur used on Login and the lock screen. */
export function Fog() {
  return (
    <div className="fog" aria-hidden="true">
      <div className="fog__dodge" />
      <div className="fog__blur" />
    </div>
  );
}
