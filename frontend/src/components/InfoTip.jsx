import { useState, useRef, useEffect, useId } from 'react';

// Hover/focus tooltip wrapping its trigger. Replaces the native `title` attribute, which
// waits about a second before appearing and cannot be styled. Shows fast on hover,
// immediately on keyboard focus. A touch tap and a mouse click on a control do not open it
// (touch has no hover, and the bubble would cover the row just tapped), and using the
// control closes a bubble that is already open; hovering again brings it back.
//
// There was an "i" icon mode; the curator found the icons cluttered both the sidebar and
// the song page, so it was removed rather than left as an unused branch. That explanatory
// copy is headed for the About pages instead.
const SHOW_DELAY_MS = 120;

// `focusable` (default true) gives the trigger its own tab stop. Pass false when the children already
// contain a focusable control (a checkbox, a toggle button): focus on that control still opens the
// bubble, because focus events bubble to the wrapper, and the tab order stays one stop per control.
// `block` makes the wrapper a block box so it can enclose a whole option row (checkbox and label): hover
// anywhere on the row and keyboard focus on the checkbox both open the bubble.
//
// A screen reader reads the text too: with `focusable={false}` the description sits in an always-present
// visually hidden span and the first control inside the wrapper is pointed at it with aria-describedby
// (the wrapper itself never takes focus, so describing it would announce nothing).
function InfoTip({ text, children, focusable = true, block = false }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const wrapRef = useRef(null);
  const id = useId();
  const descId = `${id}-desc`;

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!text || focusable) return undefined;
    const control = wrapRef.current && wrapRef.current.querySelector('input, button, select, textarea');
    if (!control) return undefined;
    control.setAttribute('aria-describedby', descId);
    return () => control.removeAttribute('aria-describedby');
  }, [text, focusable, descId]);

  if (!text) return children;

  const show = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), SHOW_DELAY_MS);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    // The wrapper only listens for hover, focus, click and Escape bubbling up from the trigger inside it; the trigger is the control.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <span
      ref={wrapRef}
      className={block ? 'infotip infotip-row' : 'infotip'}
      onPointerEnter={(e) => { if (e.pointerType !== 'touch') show(); }}
      onPointerLeave={hide}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) setOpen(true); }}
      onBlur={hide}
      onClick={focusable ? undefined : hide}
      onKeyDown={(e) => { if (e.key === 'Escape') hide(); }}
    >
      {/* A tooltip trigger around plain text must be reachable by keyboard, or its help is hover-only. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <span className="infotip-trigger" tabIndex={focusable ? 0 : undefined} aria-describedby={open ? id : undefined}>
        {children}
      </span>
      {!focusable && <span id={descId} className="visually-hidden" aria-hidden="true">{text}</span>}
      {open && <span role="tooltip" id={id} className="infotip-bubble" aria-hidden={focusable ? undefined : true}>{text}</span>}
    </span>
  );
}

export default InfoTip;
