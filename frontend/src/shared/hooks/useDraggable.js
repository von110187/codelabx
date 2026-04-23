import { useEffect } from 'react';

/**
 * Core drag factory used by all resizable panels.
 *
 * Design notes:
 * - The drag HANDLE may be conditionally rendered (inside lazy/Suspense or
 *   review-gated JSX). A MutationObserver watches document.body and
 *   re-attaches the mousedown listener whenever the handle appears or is
 *   replaced by a React re-render.
 * - The resize TARGET is resolved fresh on every mousedown so swapped-out
 *   DOM nodes are always current.
 * - Old listeners are explicitly removed before re-attaching to prevent
 *   duplicates accumulating across tab switches and review loads.
 */
function makeDrag(handleId, getTarget, onMove) {
  useEffect(() => {
    let currentHandle   = null;
    let currentListener = null;

    function buildListener() {
      return function onDown(e) {
        const target = getTarget();
        if (!target) return;

        e.preventDefault();
        currentHandle?.classList.add('dragging');

        const rect   = target.getBoundingClientRect();
        const startX = e.clientX;
        const startY = e.clientY;
        const startW = rect.width;
        const startH = rect.height;

        function move(ev) { onMove(ev, target, startX, startY, startW, startH); }
        function up() {
          currentHandle?.classList.remove('dragging');
          document.removeEventListener('mousemove', move);
          document.removeEventListener('mouseup',   up);
        }

        document.addEventListener('mousemove', move);
        document.addEventListener('mouseup',   up);
      };
    }

    function attach() {
      const handle = document.getElementById(handleId);
      if (!handle) return;
      if (handle === currentHandle) return; // already attached — nothing to do

      // Clean up the old listener if the handle element was replaced in the DOM
      if (currentHandle && currentListener) {
        currentHandle.removeEventListener('mousedown', currentListener);
      }

      currentHandle   = handle;
      currentListener = buildListener();
      currentHandle.addEventListener('mousedown', currentListener);
    }

    attach();

    // Re-attach whenever the DOM changes (handles inside Suspense boundaries
    // or conditionally rendered panels may appear later than the initial mount)
    const observer = new MutationObserver(attach);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      if (currentHandle && currentListener) {
        currentHandle.removeEventListener('mousedown', currentListener);
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleId]);
}


// ── Horizontal resize (sidebar and right column) ──────────────────────────
// isRight=true inverts the delta so dragging right shrinks the panel
// (used for the right column where the handle is on the left edge).

export function useHDrag(handleId, targetId, isRight) {
  makeDrag(
    handleId,
    () => document.getElementById(targetId),
    (e, target, startX, _sy, startW) => {
      const delta = isRight ? startX - e.clientX : e.clientX - startX;
      const style = getComputedStyle(target);
      const minW  = parseInt(style.minWidth) || 180;
      const maxW  = parseInt(style.maxWidth) || 600;
      target.style.width = Math.max(minW, Math.min(maxW, startW + delta)) + 'px';
    }
  );
}


// ── Output panel (drag handle above → drag up = grow) ─────────────────────

export function useOutputDrag(handleId, targetId) {
  makeDrag(
    handleId,
    () => document.getElementById(targetId),
    (e, target, _sx, startY, _sw, startH) => {
      target.style.height = Math.max(40, Math.min(500, startH - (e.clientY - startY))) + 'px';
    }
  );
}


// ── AI assistant (drag handle above → drag up = grow) ─────────────────────
// Dragging is disabled while the panel is collapsed.
// The CSS transition is suppressed during the drag for instant tracking,
// then re-enabled on mouseup via the 'dragging-active' class.

export function useAiDrag(handleId, targetId) {
  makeDrag(
    handleId,
    () => {
      const el = document.getElementById(targetId);
      if (!el || el.classList.contains('ai-collapsed')) return null;
      return el;
    },
    (e, target, _sx, startY, _sw, startH) => {
      target.classList.add('dragging-active');
      const h = Math.max(48, Math.min(600, startH - (e.clientY - startY)));
      target.style.height    = h + 'px';
      target.style.maxHeight = h + 'px';
    }
  );

  // Remove dragging-active on mouseup so the CSS height transition re-enables
  useEffect(() => {
    function onUp() {
      document.getElementById(targetId)?.classList.remove('dragging-active');
    }
    document.addEventListener('mouseup', onUp);
    return () => document.removeEventListener('mouseup', onUp);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId]);
}


// ── Changes section (drag handle above → drag up = grow) ──────────────────

export function useChangesDrag(handleId, changesId) {
  makeDrag(
    handleId,
    () => document.getElementById(changesId),
    (e, target, _sx, startY, _sw, startH) => {
      const h = Math.max(60, Math.min(500, startH - (e.clientY - startY)));
      target.style.maxHeight = h + 'px';
      target.style.height    = h + 'px';
    }
  );
}
