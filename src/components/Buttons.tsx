import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { assets } from '../os/assets';

/** "Overide-button" / Button Tertiary from Maisey OS (e.g. "Add account"). */
export const TertiaryButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string }>(function TertiaryButton(
  { icon, children, className = '', ...rest },
  ref,
) {
  return (
    <button ref={ref} type="button" className={`btn-tertiary ${className}`} {...rest}>
      {icon && (
        <span className="btn-tertiary__icon" aria-hidden="true">
          <img src={icon} alt="" width={24} height={24} />
        </span>
      )}
      <span>{children}</span>
    </button>
  );
});

export function AddAccountButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <TertiaryButton icon={assets.icon.add} {...props}>
      Add account
    </TertiaryButton>
  );
}

/** Icon Button, Tertiary style (the Login back arrow). */
export const BackIconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label?: string }>(
  function BackIconButton({ label = 'Back', ...rest }, ref) {
    return (
      <button ref={ref} type="button" className="icon-btn-tertiary" aria-label={label} {...rest}>
        <span className="btn-tertiary__icon" aria-hidden="true">
          <img src={assets.icon.arrowBack} alt="" width={24} height={24} />
        </span>
      </button>
    );
  },
);
