import React from 'react';
import { useDirtyGuard } from '../lib/use-dirty-guard';
import { DirtyConfirm } from '../components/common/DirtyConfirm';

export const DirtyGuardProbe: React.FC<{ isDirty: boolean; onClose: () => void }> = ({
  isDirty,
  onClose,
}) => {
  const guard = useDirtyGuard(isDirty, onClose);
  return (
    <div>
      <button type="button" onClick={guard.requestClose}>
        بستن
      </button>
      {guard.confirming && <DirtyConfirm onConfirm={guard.confirmClose} onCancel={guard.cancelConfirm} />}
    </div>
  );
};

export default DirtyGuardProbe;
