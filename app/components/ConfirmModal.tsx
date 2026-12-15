'use client';

import ModalShell, { modalCancel, modalDanger } from '@/app/components/editorial/ModalShell';
import { Spinner } from '@/app/components/editorial/forms';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
}

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Delete',
  loading = false,
}: ConfirmModalProps) {
  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title={title} busy={loading}>
      <p className="mt-2 text-steel leading-relaxed">{message}</p>
      <div className="mt-6 flex gap-2.5">
        <button onClick={onClose} disabled={loading} className={modalCancel}>
          Cancel
        </button>
        <button onClick={onConfirm} disabled={loading} className={modalDanger}>
          {loading ? <><Spinner /> Working...</> : confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}
