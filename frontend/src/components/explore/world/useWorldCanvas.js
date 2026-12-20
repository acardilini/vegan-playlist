import { useEffect, useRef } from 'react';
import { createRenderer } from './worldRenderer.js';

// Owns the World canvas: creates the renderer once per dataset, keeps it sized, forwards pointer, wheel and pinch input
// and mirrors the page's view and model into it. Pointer rules: a drag turns the globe or pans the flat and hex maps; a
// press that never moved is a click; hover is for mouse and pen only (a finger has no hover).
export default function useWorldCanvas({ data, idx, view, model, onSelect, onHover }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const rendererRef = useRef(null);
  const handlers = useRef({ onSelect, onHover });
  handlers.current = { onSelect, onHover };
  const viewRef = useRef(view);
  viewRef.current = view;
  const modelRef = useRef(model);
  modelRef.current = model;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !data) return undefined;
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = createRenderer({ canvas, data, idx, reducedMotion: reduced });
    rendererRef.current = renderer;
    renderer.snapTo(viewRef.current.proj);
    renderer.setView(viewRef.current);
    renderer.setModel(modelRef.current);

    const size = () => {
      const r = container.getBoundingClientRect();
      renderer.resize(r.width, r.height, window.devicePixelRatio || 1);
    };
    size();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(size) : null;
    if (ro) ro.observe(container);
    renderer.start();

    const pointers = new Map();
    let drag = null;
    let pinch = null;
    const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

    const down = (e) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
        drag = null;
      } else {
        drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      }
    };
    const move = (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch != null && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) renderer.zoomBy(d / pinch);
        pinch = d;
        return;
      }
      if (drag) {
        const now = performance.now();
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 3) drag.moved = true;
        if (drag.moved) renderer.dragBy(dx, dy, Math.max(0.008, (now - drag.t) / 1000));
        drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
        handlers.current.onHover(null);
        return;
      }
      if (e.pointerType === 'touch') return;
      const [x, y] = local(e);
      const hit = renderer.pick(x, y);
      renderer.hover(hit);
      handlers.current.onHover(hit, e.clientX, e.clientY);
    };
    const up = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (!drag) return;
      const wasClick = !drag.moved;
      drag = null;
      if (!wasClick) return;
      const [x, y] = local(e);
      const hit = renderer.pick(x, y);
      handlers.current.onSelect(hit);
    };
    const cancel = (e) => { pointers.delete(e.pointerId); drag = null; pinch = null; };
    const leave = () => { renderer.hover(null); handlers.current.onHover(null); };
    const wheel = (e) => { e.preventDefault(); renderer.zoomBy(e.deltaY < 0 ? 1.12 : 0.89); };

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel);
      if (ro) ro.disconnect();
      renderer.stop();
      rendererRef.current = null;
    };
  }, [data, idx]);

  useEffect(() => { if (rendererRef.current) rendererRef.current.setView(view); }, [view]);
  useEffect(() => { if (rendererRef.current) rendererRef.current.setModel(model); }, [model]);

  return { containerRef, canvasRef, rendererRef };
}
