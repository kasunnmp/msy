import { assets } from '../os/assets';

export function LockFooter() {
  return (
    <footer className="lock-footer">
      <button type="button" className="link-btn">
        <img src={assets.icon.globe} alt="" width={20} height={20} className="link-btn__icon" />
        English (United States)
        <img src={assets.icon.caretDown} alt="" width={20} height={20} className="link-btn__icon" />
      </button>
      <p className="lock-footer__copy">© 2026 MediTrust. All Rights Reserved.</p>
      <nav className="lock-footer__links" aria-label="Help and legal">
        <button type="button" className="link-btn">Trouble unlocking?</button>
        <button type="button" className="link-btn">Terms</button>
        <button type="button" className="link-btn">Privacy</button>
      </nav>
    </footer>
  );
}
