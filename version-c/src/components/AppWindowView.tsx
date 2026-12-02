import { useRef } from 'react';
import type { AppWindow } from '../os/types';

interface Props {
  win: AppWindow;
  ownerName: string;
  onFocus: () => void;
  onMove: (x: number, y: number) => void;
  onClose: () => void;
  onText: (text: string) => void;
}

export function AppWindowView({ win, ownerName, onFocus, onMove, onClose, onText }: Props) {
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  return (
    <section
      className="app-window"
      style={{ left: win.x, top: win.y, width: win.width, height: win.height, zIndex: 10 + win.z }}
      aria-label={`${win.title} window`}
      data-window-id={win.id}
      onPointerDown={onFocus}
    >
      <div
        className="app-window__titlebar"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          drag.current = { dx: e.clientX - win.x, dy: e.clientY - win.y };
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          onMove(Math.max(0, e.clientX - drag.current.dx), Math.max(48, e.clientY - drag.current.dy));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <button type="button" className="app-window__close" aria-label={`Close ${win.title}`} onClick={onClose} />
        <h2 className="app-window__title">{win.title}</h2>
      </div>
      <label className="visually-hidden" htmlFor={`${win.id}-text`}>
        {win.title} notes
      </label>
      <textarea
        id={`${win.id}-text`}
        className="app-window__body"
        value={win.text}
        placeholder={`${ownerName}'s ${win.title.toLowerCase()} notes…`}
        onChange={(e) => onText(e.target.value)}
      />
    </section>
  );
}
