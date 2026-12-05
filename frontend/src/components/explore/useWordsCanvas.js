import { useEffect, useRef } from 'react';

// The font the cloud is measured AND drawn in (they must match or the layout drifts from the pixels).
export const WORDS_FONT = 'Manrope, "Segoe UI", system-ui, sans-serif';

// Draws and animates the Spatial Islands cloud (port of the approved prototype's frame loop). All layout comes in
// as `layout` (positions are targets; each word springs toward its own), so this hook owns only pixels, springs,
// hit-testing and events. Props are read through a ref every frame, so the loop is created once and never torn
// down on a re-render.
//   layout: layoutWords() result;  index: buildIndex();  selected: string[]
//   highlightWord: a word highlighted from the keyboard (drawn like a hover);  focusRing: draw a ring on it
//   onToggleWord(word) on click/tap;  onHoverWord(word|null) when the mouse hover changes
export default function useWordsCanvas({ canvasRef, size, layout, index, selected, highlightWord, focusRing, onToggleWord, onHoverWord }) {
  const propsRef = useRef(null);
  useEffect(() => {
    propsRef.current = { size, layout, index, selected, highlightWord, focusRing, onToggleWord, onHoverWord };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const cText = css.getPropertyValue('--text-primary').trim() || '#f5f0e8';
    const cDark = css.getPropertyValue('--bg-canvas').trim() || '#12100e';
    const cAccent = css.getPropertyValue('--accent-ember-60').trim() || '#e88c5a';

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduce = mq.matches;
    const onMq = (e) => { reduce = e.matches; };
    mq.addEventListener('change', onMq);

    const springs = new Map(); // word -> { x, y, fontSize, alpha, drawW, drawH, size, tIdx }
    let headAlphas = [];
    let t = 0;
    const mouse = { x: -9999, y: -9999, active: false };
    let hovered = null;
    let focusedIdx = -1;
    let rendered = []; // last frame's visible words, for hit-testing a click
    let raf = 0;
    let alive = true;

    // The topmost word under (x, y); words of the lifted island win ties.
    function pick(x, y, foc) {
      let hit = null;
      let bestScore = -1;
      for (const r of rendered) {
        if (r.s.alpha < 0.14) continue;
        const hw = Math.max(r.liveW * 0.52, 12);
        const hh = Math.max(r.liveH * 0.55, 9);
        if (Math.abs(x - r.s.x) <= hw && Math.abs(y - r.s.y) <= hh) {
          const score = (r.tIdx === foc ? 1000 : 0) + r.s.alpha * 10 + r.s.fontSize;
          if (score > bestScore) { bestScore = score; hit = r.word; }
        }
      }
      return hit;
    }

    function frame() {
      raf = requestAnimationFrame(frame);
      const P = propsRef.current;
      if (!P || !P.layout || !P.index || P.size.w <= 0 || P.size.h <= 0) return;
      const { layout: L, index: idx, size: sz } = P;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.floor(sz.w * dpr);
      const bh = Math.floor(sz.h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, sz.w, sz.h);
      t += 0.016;

      const sectors = L.sectors;
      const N = sectors.length;
      if (headAlphas.length !== N) headAlphas = sectors.map(() => 0.8);
      const selSet = new Set(P.selected);
      const refS = sectors[0];

      // Guide lines between the islands and the open centre.
      if (refS) {
        ctx.save();
        ctx.globalAlpha = 0.035;
        ctx.strokeStyle = cText;
        ctx.lineWidth = 1;
        const step = (Math.PI * 2) / N;
        for (let i = 0; i < N; i++) {
          const a = (i - 0.5) * step - Math.PI * 0.5;
          ctx.beginPath();
          ctx.moveTo(refS.cx + Math.cos(a) * refS.eyeRx * 0.96, refS.cy + Math.sin(a) * refS.eyeRy * 0.96);
          ctx.lineTo(refS.cx + Math.cos(a) * refS.rMaxX * 0.90, refS.cy + Math.sin(a) * refS.rMaxY * 0.90);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.ellipse(refS.cx, refS.cy, refS.eyeRx * 0.92, refS.eyeRy * 0.92, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Which island the mouse is over (the open centre stays neutral).
      focusedIdx = -1;
      if (mouse.active && refS) {
        const ex = (mouse.x - refS.cx) / Math.max(1, refS.eyeRx);
        const ey = (mouse.y - refS.cy) / Math.max(1, refS.eyeRy);
        const nx = (mouse.x - refS.cx) / Math.max(1, refS.rMaxX);
        const ny = (mouse.y - refS.cy) / Math.max(1, refS.rMaxY);
        if (Math.hypot(ex, ey) > 0.78 && Math.hypot(nx, ny) < 1.15) {
          let ang = Math.atan2(ny, nx) + Math.PI * 0.5;
          if (ang < 0) ang += Math.PI * 2;
          const idxF = Math.round(ang / ((Math.PI * 2) / N)) % N;
          if (sectors[idxF] && sectors[idxF].activeWordsCount > 0) focusedIdx = idxF;
        }
      }

      const kPos = reduce ? 1 : 0.13;
      const kSize = reduce ? 1 : 0.14;
      const kAlpha = reduce ? 1 : 0.15;
      const renderList = [];
      for (const w of idx.words) {
        const tg = L.targets.get(w.w);
        let s = springs.get(w.w);
        if (!s) {
          if (!tg) continue;
          s = { x: tg.x, y: tg.y, fontSize: tg.size, alpha: 0, drawW: tg.w, drawH: tg.h, size: tg.size, tIdx: tg.tIdx };
          springs.set(w.w, s);
        }
        if (tg) { s.drawW = tg.w; s.drawH = tg.h; s.size = tg.size; s.tIdx = tg.tIdx; }
        const sector = sectors[s.tIdx];
        const isSel = selSet.has(w.w);
        const isFocIsland = focusedIdx === s.tIdx;

        let aimX = tg ? tg.x : s.x;
        let aimY = tg ? tg.y : s.y;
        let aimSize = tg ? tg.size : s.fontSize;
        let aimAlpha = tg ? tg.alpha : 0;
        if (tg && focusedIdx !== -1) {
          if (isFocIsland) {
            aimX = sector.bellyX + (tg.x - sector.bellyX) * 1.04;
            aimY = sector.bellyY + (tg.y - sector.bellyY) * 1.04;
            aimSize += 2.0;
            aimAlpha = Math.min(1.0, tg.alpha + 0.22);
          } else if (!isSel) {
            aimAlpha = tg.alpha * 0.48;
          }
        }

        let repX = 0;
        let repY = 0;
        if (tg && mouse.active && isFocIsland) {
          const dx = s.x - mouse.x;
          const dy = s.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 95 && dist > 1) {
            const push = (1 - dist / 95) * 8;
            repX = (dx / dist) * push;
            repY = (dy / dist) * push;
          }
        }

        const driftX = reduce ? 0 : Math.sin(t * 0.55 + w.id * 0.7) * 1.8;
        const driftY = reduce ? 0 : Math.cos(t * 0.48 + w.id * 1.1) * 1.8;
        s.x += (aimX + driftX + repX - s.x) * kPos;
        s.y += (aimY + driftY + repY - s.y) * kPos;
        s.fontSize += (aimSize - s.fontSize) * kSize;
        s.alpha += (aimAlpha - s.alpha) * kAlpha;

        if (s.alpha > 0.015) {
          const scaleF = s.fontSize / Math.max(1, s.size);
          renderList.push({ word: w.w, s, tIdx: s.tIdx, liveW: s.drawW * scaleF, liveH: s.drawH * scaleF, color: sector.color });
        }
      }
      rendered = renderList;

      // Hover (mouse only; touch has no hover and selects on tap).
      const hit = mouse.active ? pick(mouse.x, mouse.y, focusedIdx) : null;
      if (hit !== hovered) {
        hovered = hit;
        canvas.style.cursor = hit ? 'pointer' : 'default';
        if (alive && P.onHoverWord) P.onHoverWord(hit);
      }
      const eff = hovered || P.highlightWord || null;
      const effWord = eff ? idx.wordByKey.get(eff) : null;
      const synSet = effWord ? new Set(effWord.syns || []) : null;

      const drawHeading = (sector, isFoc) => {
        const isEmpty = sector.activeWordsCount === 0;
        const target = isEmpty ? 0.18 : (focusedIdx === -1 ? 0.84 : (isFoc ? 1.0 : 0.36));
        headAlphas[sector.idx] += (target - headAlphas[sector.idx]) * (reduce ? 1 : 0.14);
        ctx.save();
        ctx.globalAlpha = headAlphas[sector.idx];
        ctx.textAlign = sector.headAlign || 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 11px ${WORDS_FONT}`;
        ctx.fillStyle = sector.color;
        ctx.fillText(sector.label.toUpperCase(), sector.headX, sector.headY);
        ctx.restore();
      };

      const drawWord = (r) => {
        const { s, word, color } = r;
        const isSelected = selSet.has(word);
        const isHovered = eff === word;
        const isSyn = !!(synSet && synSet.has(word));
        let a = s.alpha;
        if (eff && !isHovered && !isSyn && !isSelected) a *= 0.50;
        else if (isSyn || isHovered || isSelected) a = 1.0;
        ctx.font = `${(isSelected || isHovered || s.fontSize >= 20) ? 700 : 600} ${s.fontSize.toFixed(1)}px ${WORDS_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.save();
        ctx.globalAlpha = a;
        if (isSelected || isHovered) {
          ctx.shadowColor = color;
          ctx.shadowBlur = isSelected ? 16 : 12;
          ctx.fillStyle = cText;
        } else if (isSyn) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 8;
          ctx.fillStyle = color;
        } else {
          ctx.fillStyle = color;
        }
        ctx.fillText(word, s.x, s.y);
        ctx.restore();
      };

      for (const sector of sectors) if (sector.idx !== focusedIdx) drawHeading(sector, false);
      for (const r of renderList) if (r.tIdx !== focusedIdx) drawWord(r);

      // Synonym threads from the highlighted word.
      if (effWord && effWord.syns && effWord.syns.length) {
        const hs = springs.get(effWord.w);
        if (hs && hs.alpha > 0.08) {
          ctx.save();
          ctx.strokeStyle = sectors[hs.tIdx].color;
          ctx.lineWidth = 1;
          for (const synKey of effWord.syns) {
            const ss = springs.get(synKey);
            if (!ss || ss.alpha < 0.08) continue;
            ctx.globalAlpha = 0.36;
            ctx.beginPath();
            ctx.moveTo(hs.x, hs.y);
            ctx.quadraticCurveTo((hs.x + ss.x) * 0.5, (hs.y + ss.y) * 0.5 - 16, ss.x, ss.y);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // The lifted island: dark cushion, warm aura, then its words on top.
      if (focusedIdx !== -1) {
        const fs = sectors[focusedIdx];
        if (fs && fs.activeWordsCount > 0) {
          const rad = Math.min(fs.rMaxX, fs.rMaxY) * 0.72;
          ctx.save();
          ctx.globalAlpha = 0.58;
          const pad = ctx.createRadialGradient(fs.bellyX, fs.bellyY, rad * 0.18, fs.bellyX, fs.bellyY, rad);
          pad.addColorStop(0, cDark);
          pad.addColorStop(1, 'transparent');
          ctx.fillStyle = pad;
          ctx.beginPath();
          ctx.arc(fs.bellyX, fs.bellyY, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          const glow = ctx.createRadialGradient(fs.bellyX, fs.bellyY, 8, fs.bellyX, fs.bellyY, rad);
          glow.addColorStop(0, `${fs.color}1e`);
          glow.addColorStop(1, `${fs.color}00`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(fs.bellyX, fs.bellyY, rad, 0, Math.PI * 2);
          ctx.fill();

          drawHeading(fs, true);
          for (const r of renderList) if (r.tIdx === focusedIdx) drawWord(r);
        }
      }

      // The keyboard focus ring (the mirror's buttons are invisible, so the canvas shows where focus is).
      if (P.focusRing && P.highlightWord) {
        const r = renderList.find(x => x.word === P.highlightWord);
        if (r) {
          ctx.save();
          ctx.strokeStyle = cAccent;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(r.s.x - r.liveW / 2 - 2, r.s.y - r.liveH / 2, r.liveW + 4, r.liveH);
          ctx.restore();
        }
      }
    }

    const local = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      const p = local(e);
      mouse.x = p.x; mouse.y = p.y; mouse.active = true;
    };
    const onLeave = () => {
      mouse.active = false;
      mouse.x = -9999; mouse.y = -9999;
    };
    // A click or a tap hit-tests at its own coordinates, so a tap works with no prior mouse move.
    const onClick = (e) => {
      const p = local(e);
      const word = pick(p.x, p.y, focusedIdx);
      const P = propsRef.current;
      if (word && P && P.onToggleWord) P.onToggleWord(word);
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', onClick);
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      mq.removeEventListener('change', onMq);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
    };
  }, [canvasRef]);
}
