import { useEffect, useRef } from 'react';
import {
  isManualEntryActive,
  isScanTerminator,
  isScannerInput,
  shouldAcceptScan,
} from '../utils/scanner';

const MIN_BARCODE_LEN = 3;
const INTER_CHAR_MS = 120;
const IDLE_FLUSH_MS = 150;

/**
 * Document-level USB scanner capture. Works even when focus is on nav buttons
 * or other non-input elements — typical for keyboard-wedge barcode scanners.
 */
export function useKeyboardWedge(onScan, enabled = true) {
  const onScanRef = useRef(onScan);
  const lastScanRef = useRef({ code: '', at: 0 });
  const bufferRef = useRef('');
  const lastKeyAtRef = useRef(0);
  const idleTimerRef = useRef(null);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!enabled) return undefined;

    const clearIdleTimer = () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };

    const flush = () => {
      clearIdleTimer();
      const code = shouldAcceptScan(bufferRef.current, lastScanRef);
      bufferRef.current = '';
      if (code) onScanRef.current(code);
    };

    const scheduleIdleFlush = () => {
      clearIdleTimer();
      idleTimerRef.current = window.setTimeout(() => {
        if (bufferRef.current.length >= MIN_BARCODE_LEN) flush();
        else bufferRef.current = '';
      }, IDLE_FLUSH_MS);
    };

    const onKeyDown = (e) => {
      const active = document.activeElement;
      if (isManualEntryActive(active)) return;
      if (isScannerInput(active)) return;

      const now = Date.now();
      if (now - lastKeyAtRef.current > INTER_CHAR_MS) {
        bufferRef.current = '';
      }
      lastKeyAtRef.current = now;

      if (isScanTerminator(e.key)) {
        if (bufferRef.current.length >= MIN_BARCODE_LEN) {
          e.preventDefault();
          flush();
        }
        return;
      }

      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;

      bufferRef.current += e.key;
      scheduleIdleFlush();
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      clearIdleTimer();
      bufferRef.current = '';
    };
  }, [enabled]);
}
