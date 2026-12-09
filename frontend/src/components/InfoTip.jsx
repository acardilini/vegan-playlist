import { useState, useRef, useEffect, useId } from 'react';

// Hover/focus tooltip wrapping its trigger. Replaces the native `title` attribute, which
// waits about a second before appearing and cannot be styled. Shows fast on hover,
// immediately on keyboard focus.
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
function InfoTip({ text, children, focusable = true, block = false }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const id = useId();

  useEffect(() => () => clearTimeout(timer.current), []);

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
    <span
      className={block ? 'infotip infotip-row' : 'infotip'}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={() => setOpen(true)}
      onBlur={hide}
      onKeyDown={(e) => { if (e.key === 'Escape') hide(); }}
    >
      <span className="infotip-trigger" tabIndex={focusable ? 0 : undefined} aria-describedby={open ? id : undefined}>
        {children}
      </span>
      {open && <span role="tooltip" id={id} className="infotip-bubble">{text}</span>}
    </span>
  );
}

export default InfoTip;
