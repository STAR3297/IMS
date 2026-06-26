import { memo } from 'react';
import ScanPanel from '../components/ScanPanel';

const ReceiveScanSection = memo(function ReceiveScanSection({ onScan, placeholder, scannerEnabled = true }) {
  return (
    <div className="card scan-card scan-card-fixed">
      <ScanPanel onScan={onScan} placeholder={placeholder} scannerEnabled={scannerEnabled} />
    </div>
  );
});

export default ReceiveScanSection;
