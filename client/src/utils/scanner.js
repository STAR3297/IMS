export function isEditableField(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = el.type?.toLowerCase() ?? 'text';
    return type !== 'hidden' && !el.classList.contains('usb-scanner-capture');
  }
  return el.isContentEditable;
}

export function isScannerInput(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  return el.classList.contains('barcode-input') || el.classList.contains('usb-scanner-capture');
}

/** True when the user is typing in a normal form field (not the scanner capture inputs). */
export function isManualEntryActive(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (isScannerInput(el)) return false;
  return isEditableField(el);
}

export function isInteractiveElement(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (isEditableField(el)) return true;
  const tag = el.tagName;
  if (tag === 'BUTTON' || tag === 'A' || tag === 'LABEL') return true;
  return Boolean(el.closest('button, a, label, [role="button"]'));
}

/** Whether auto-focus can move back to the scanner input. */
export function shouldRefocusScanner(el) {
  if (!el || !(el instanceof HTMLElement)) return true;
  if (isScannerInput(el)) return false;
  return !isManualEntryActive(el);
}

export function shouldAcceptScan(code, lastScanRef, windowMs = 2500) {
  const trimmed = String(code).trim();
  if (!trimmed) return null;
  const now = Date.now();
  if (lastScanRef.current.code === trimmed && now - lastScanRef.current.at < windowMs) {
    return null;
  }
  lastScanRef.current = { code: trimmed, at: now };
  return trimmed;
}

const TERMINATOR_KEYS = new Set(['Enter', 'Tab', 'NumpadEnter']);

export function isScanTerminator(key) {
  return TERMINATOR_KEYS.has(key);
}
