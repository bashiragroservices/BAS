import React from 'react';
import { Modal } from './Modal';

interface ConfirmDeleteModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  loading?: boolean;
  error?: string | null;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Delete Entry',
  loading = false,
  error = null,
}) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="px-4 py-2 rounded bg-error text-white hover:bg-error-30 font-label text-label-md cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">delete</span>
            <span>{loading ? 'Deleting...' : confirmLabel}</span>
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error && (
          <div
            role="alert"
            className="px-3 py-2 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm"
          >
            {error}
          </div>
        )}
        <div className="font-body text-body-md text-light-on-surface-variant">{description}</div>
      </div>
    </Modal>
  );
};
