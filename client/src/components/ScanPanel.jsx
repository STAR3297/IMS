import { memo, useCallback, useRef, useState } from 'react';
import { useKeyboardWedge } from '../hooks/useKeyboardWedge';
import BarcodeInput from './BarcodeInput';
import CameraScanner from './CameraScanner';
import UsbScannerCapture from './UsbScannerCapture';

function ScanPanel({
  onScan,
  placeholder = 'Enter barcode...',
  scannerEnabled = true,
}) {
  const [mode, setMode] = useState('scanner');
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const handleScan = useCallback((code) => {
    onScanRef.current(code);
  }, []);

  useKeyboardWedge(handleScan, scannerEnabled);

  return (
    <div className="scan-panel">
      <UsbScannerCapture
        onScan={handleScan}
        enabled={scannerEnabled && mode === 'camera'}
      />

      <div className="scan-mode-tabs">
        <button
          type="button"
          className={`scan-mode-btn ${mode === 'scanner' ? 'active' : ''}`}
          onClick={() => setMode('scanner')}
        >
          USB scanner
        </button>
        <button
          type="button"
          className={`scan-mode-btn ${mode === 'camera' ? 'active' : ''}`}
          onClick={() => setMode('camera')}
        >
          Camera scan
        </button>
      </div>

      <div className="scan-panel-body">
        {mode === 'camera' ? (
          <>
            <CameraScanner onScan={handleScan} active={scannerEnabled} />
            <p className="scan-hint scan-hint-inline">
              USB scanner also works on this tab — keep scanning without switching modes.
            </p>
          </>
        ) : (
          <BarcodeInput
            onScan={handleScan}
            placeholder={placeholder}
            enabled={scannerEnabled}
          />
        )}
      </div>
    </div>
  );
}

export default memo(ScanPanel);
