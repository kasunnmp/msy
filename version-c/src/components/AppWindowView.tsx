import { useRef, type PointerEvent } from 'react';
import { PatientsApp } from '../apps/patients/PatientsApp';
import type { AppWindow } from '../os/types';

interface Props {
  win: AppWindow;
  ownerName: string;
  onFocus: () => void;
  onMove: (x: number, y: number) => void;
  onClose: () => void;
  onText: (text: string) => void;
}

/** Pointer handlers that drag a window by the element they are spread on. */
export function useWindowDrag(win: AppWindow, onMove: (x: number, y: number) => void) {
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if ((e.target as HTMLElement).closest('button, a, input, [role="menu"]')) return;
      drag.current = { dx: e.clientX - win.x, dy: e.clientY - win.y };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!drag.current) return;
      onMove(Math.max(0, e.clientX - drag.current.dx), Math.max(48, e.clientY - drag.current.dy));
    },
    onPointerUp: () => (drag.current = null),
    onPointerCancel: () => (drag.current = null),
  };
}

export function AppWindowView({ win, ownerName, onFocus, onMove, onClose, onText }: Props) {
  const dragHandlers = useWindowDrag(win, onMove);
  const frame = { left: win.x, top: win.y, width: win.width, height: win.height, zIndex: 10 + win.z };

  if (win.appId === 'patients') {
    return (
      <section className="app-window app-window--patients" style={frame} aria-label={`${win.title} window`} data-window-id={win.id} onPointerDown={onFocus}>
        <PatientsApp dragHandlers={dragHandlers} onClose={onClose} />
      </section>
    );
  }

  return (
    <section className="app-window" style={frame} aria-label={`${win.title} window`} data-window-id={win.id} onPointerDown={onFocus}>
      <div className="app-window__titlebar" {...dragHandlers}>
        <button type="button" className="app-window__close" aria-label={`Close ${win.title}`} onClick={onClose} />
        <h2 className="app-window__title">{win.title}</h2>
      </div>
      {/* Labelled directly (no id): background copies of the desktop must not repeat ids. */}
      <textarea
        aria-label={`${win.title} notes`}
        className="app-window__body"
        value={win.text}
        placeholder={`${ownerName}'s ${win.title.toLowerCase()} notes…`}
        onChange={(e) => onText(e.target.value)}
      />
    </section>
  );
}
