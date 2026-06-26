import { useEffect, useRef } from 'react';
import { isScanTerminator, shouldAcceptScan, shouldRefocusScanner } from '../utils/scanner';

export default function UsbScannerCapture({ onScan, enabled = true }) {
  const inputRef = useRef(null);
  const onScanRef = useRef(onScan);
  const lastScanRef = useRef({ code: '', at: 0 });
  const idleTimerRef = useRef(null);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!enabled) return undefined;

    const refocus = () => {
      if (!enabled || !shouldRefocusScanner(document.activeElement)) return;
      inputRef.current?.focus({ preventScroll: true });
    };

    refocus();
    const intervalId = window.setInterval(refocus, 800);
    const onPointerUp = () => window.setTimeout(refocus, 50);

    document.addEventListener('pointerup', onPointerUp);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('pointerup', onPointerUp);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [enabled]);

  const submit = () => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    const code = shouldAcceptScan(inputRef.current?.value ?? '', lastScanRef);
    if (!code) return;
    if (inputRef.current) inputRef.current.value = '';
    onScanRef.current(code);
  };

  if (!enabled) return null;

  return (
    <input
      ref={inputRef}
      type="text"
      className="usb-scanner-capture"
      aria-label="USB barcode scanner input"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      onKeyDown={(e) => {
        if (isScanTerminator(e.key)) {
          e.preventDefault();
          submit();
        }
      }}
      onInput={() => {
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        idleTimerRef.current = window.setTimeout(() => {
          const value = inputRef.current?.value?.trim() ?? '';
          if (value.length >= 3) submit();
        }, 150);
      }}
      onBlur={() => {
        window.setTimeout(() => {
          if (enabled && shouldRefocusScanner(document.activeElement)) {
            inputRef.current?.focus({ preventScroll: true });
          }
        }, 120);
      }}
    />
  );
}
