import { useEffect, type RefObject } from 'react';
import type { NetworkScene } from './scene';

const DRAG_THRESHOLD = 4;

/** Drag to pan, pinch / ctrl+wheel to zoom, arrow keys + / - for keyboard users. */
export function useCameraGestures(host: RefObject<HTMLElement>, scene: NetworkScene | null, onDragStart: () => void) {
  useEffect(() => {
    const el = host.current;
    if (!el || !scene) return;

    const pointers = new Map<number, { x: number; y: number }>();
    let moved = false;
    let pinchDist = 0;

    const local = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) moved = false;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };

    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const next = { x: e.clientX, y: e.clientY };
      if (pointers.size === 1) {
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        if (!moved) {
          moved = true;
          onDragStart();
          try { el.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
          el.style.cursor = 'grabbing';
        }
        scene.panBy(dx, dy);
        pointers.set(e.pointerId, next);
      } else if (pointers.size === 2) {
        pointers.set(e.pointerId, next);
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) {
          const mid = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
          scene.zoomAt(dist / pinchDist, mid.x, mid.y);
        }
        pinchDist = dist;
        moved = true;
      }
    };

    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
      if (pointers.size === 0) el.style.cursor = '';
    };

    // A drag must not also activate whatever node it ended on.
    const onClickCapture = (e: MouseEvent) => {
      if (moved) {
        e.stopPropagation();
        e.preventDefault();
        moved = false;
      }
    };

    const onWheel = (e: WheelEvent) => {
      const fs = document.fullscreenElement && el.closest('[data-hof-frame]') === document.fullscreenElement;
      if (!e.ctrlKey && !e.metaKey && !fs) return;
      e.preventDefault();
      const p = local(e);
      scene.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.004)), p.x, p.y);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.target !== el) return;
      const step = 60;
      if (e.key === 'ArrowLeft') scene.panBy(step, 0);
      else if (e.key === 'ArrowRight') scene.panBy(-step, 0);
      else if (e.key === 'ArrowUp') scene.panBy(0, step);
      else if (e.key === 'ArrowDown') scene.panBy(0, -step);
      else if (e.key === '+' || e.key === '=') scene.zoomBy(1.25);
      else if (e.key === '-') scene.zoomBy(0.8);
      else return;
      e.preventDefault();
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('click', onClickCapture, true);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('click', onClickCapture, true);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('keydown', onKey);
    };
  }, [host, scene, onDragStart]);
}
