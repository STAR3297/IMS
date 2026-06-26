import { memo } from 'react';
import ScanPanel from '../components/ScanPanel';

const SalesScanSection = memo(function SalesScanSection({ onScan, placeholder, scannerEnabled = true }) {
  return (
    <div className="card scan-card scan-card-fixed">
      <ScanPanel onScan={onScan} placeholder={placeholder} scannerEnabled={scannerEnabled} />
    </div>
  );
});

export default SalesScanSection;
