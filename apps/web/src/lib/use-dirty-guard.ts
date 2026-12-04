import { useCallback, useState } from 'react';

export interface DirtyGuard {
  confirming: boolean;
  requestClose: () => void;
  confirmClose: () => void;
  cancelConfirm: () => void;
}

/**
 * Plan 3 Micro-UX — dirty-check before losing typed input.
 * Pristine forms close at once; dirty forms show an inline confirm first.
 */
export function useDirtyGuard(isDirty: boolean, onClose: () => void): DirtyGuard {
  const [confirming, setConfirming] = useState(false);

  const requestClose = useCallback(() => {
    if (isDirty) setConfirming(true);
    else onClose();
  }, [isDirty, onClose]);

  const confirmClose = useCallback(() => {
    setConfirming(false);
    onClose();
  }, [onClose]);

  const cancelConfirm = useCallback(() => setConfirming(false), []);

  return { confirming, requestClose, confirmClose, cancelConfirm };
}

export default useDirtyGuard;
