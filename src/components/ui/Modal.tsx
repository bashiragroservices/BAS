import React, { useEffect } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  printable?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
  printable = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`fixed inset-0 z-50 bg-deep-forest-navy/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto ${
        printable ? 'print-only-root' : ''
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] bg-light-surface border border-light-outline rounded-md shadow-xl overflow-hidden my-auto flex flex-col`}
      >
        <header className="px-4 py-3 sm:px-6 sm:py-4 bg-light-surface-variant border-b border-light-outline flex items-start justify-between gap-3 sm:gap-4 shrink-0 no-print">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h3 className="font-headline text-headline-sm sm:text-headline-md text-light-on-surface">
              {title}
            </h3>
            {subtitle && (
              <p className="font-body text-body-sm text-light-on-surface-variant">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded inline-flex items-center justify-center bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </header>
        <div className="p-4 sm:p-6 flex-1 min-h-0 overflow-y-auto">{children}</div>
        {footer && (
          <footer
            className="px-4 py-3 sm:px-6 sm:py-4 bg-light-surface-variant border-t border-light-outline flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 shrink-0 no-print"
            style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
          >
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
};
