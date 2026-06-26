import { memo, useEffect, useRef, useState } from 'react';

const BARCODE_FORMATS = [
  'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code',
];

function CameraScanner({ onScan, active = true }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const controlsRef = useRef(null);
  const onScanRef = useRef(onScan);
  const lastScanRef = useRef({ code: '', at: 0 });
  const [status, setStatus] = useState('starting');
  const [error, setError] = useState('');

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!active) return;

    let mounted = true;
    let detectTimer = null;

    const emitScan = (code) => {
      const trimmed = String(code).trim();
      if (!trimmed) return;
      const now = Date.now();
      if (lastScanRef.current.code === trimmed && now - lastScanRef.current.at < 2500) return;
      lastScanRef.current = { code: trimmed, at: now };
      onScanRef.current(trimmed);
    };

    const stopAll = async () => {
      clearTimeout(detectTimer);
      controlsRef.current?.stop();
      controlsRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };

    const startNativeDetector = (video) => {
      const detector = new window.BarcodeDetector({ formats: BARCODE_FORMATS });

      const tick = async () => {
        if (!mounted) return;
        try {
          if (video.readyState >= 2 && video.videoWidth > 0) {
            const codes = await detector.detect(video);
            if (codes.length > 0) emitScan(codes[0].rawValue);
          }
        } catch {
          /* skip failed frames */
        }
        if (mounted) detectTimer = setTimeout(tick, 300);
      };

      tick();
    };

    const startZxing = async (video) => {
      const { BrowserCodeReader, BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      const devices = await BrowserCodeReader.listVideoInputDevices();
      const deviceId = devices[0]?.deviceId;

      controlsRef.current = await reader.decodeFromVideoDevice(
        deviceId,
        video,
        (result) => {
          if (result) emitScan(result.getText());
        }
      );
    };

    const start = async () => {
      try {
        const video = videoRef.current;

        if ('BarcodeDetector' in window) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });

          if (!mounted) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }

          streamRef.current = stream;
          video.srcObject = stream;
          await video.play();

          if (!mounted) return;
          setStatus('scanning');
          startNativeDetector(video);
        } else {
          if (!mounted) return;
          setStatus('scanning');
          await startZxing(video);
        }
      } catch (err) {
        if (!mounted) return;
        setStatus('error');
        const msg = err?.message || '';
        setError(
          msg.includes('NotAllowed') || msg.includes('Permission')
            ? 'Camera permission denied. Allow camera access in your browser, or use "Type barcode".'
            : msg || 'Could not start camera'
        );
      }
    };

    start();

    return () => {
      mounted = false;
      stopAll();
    };
  }, [active]);

  return (
    <div className="camera-scanner">
      <div className="camera-viewfinder">
        <video ref={videoRef} playsInline muted autoPlay />
        <div className="scan-frame" aria-hidden="true" />
      </div>
      {status === 'starting' && <p className="scan-hint">Starting camera...</p>}
      {status === 'scanning' && (
        <p className="scan-hint">Hold the barcode steady inside the box. Works with dress tags &amp; product labels.</p>
      )}
      {status === 'error' && <div className="error-banner">{error}</div>}
    </div>
  );
}

export default memo(CameraScanner);
