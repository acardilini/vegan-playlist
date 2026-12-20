import { useEffect } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Modal behaviour for a drawer, the same rules as the Data lenses' SongDrawer: focus moves to the title on open and
// returns to the opener on close, Tab stays inside the panel, Escape closes.
export default function useModalFocus({ open, onClose, panelRef, titleRef }) {
  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    titleRef.current?.focus();
    return () => {
      if (opener && opener !== document.body && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
    };
  }, [open, titleRef]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = [...panel.querySelectorAll(FOCUSABLE)];
      if (!items.length) { e.preventDefault(); titleRef.current?.focus(); return; }
      const first = items[0], last = items[items.length - 1], active = document.activeElement;
      if (!panel.contains(active)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
      else if (e.shiftKey && (active === first || active === titleRef.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, panelRef, titleRef]);
}
