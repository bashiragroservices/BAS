import React, { useEffect, useState } from 'react';
import { PaymentMethod } from '@/types/domain';
import { parseDisplayDateToIso } from '@/lib/formatters';
import { Modal } from './Modal';

export interface EditablePayment {
  id: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes?: string;
}

interface EditPaymentModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  payment: EditablePayment | null;
  onSave: (payload: {
    amount: number;
    date: string;
    method: PaymentMethod;
    reference: string;
    notes?: string;
  }) => Promise<void>;
}

export const EditPaymentModal: React.FC<EditPaymentModalProps> = ({
  open,
  onClose,
  title = 'Edit Payment',
  payment,
  onSave,
}) => {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (payment && open) {
      setAmount(String(payment.amount));
      setDate(parseDisplayDateToIso(payment.date));
      setMethod(payment.method || 'Cash');
      setReference(payment.reference || payment.id);
      setNotes(payment.notes || '');
      setErr(null);
    }
  }, [payment, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setErr('Payment amount must be greater than zero.');
      return;
    }
    if (!date) {
      setErr('Payment date is required.');
      return;
    }
    try {
      setSaving(true);
      await onSave({
        amount: num,
        date,
        method,
        reference: reference.trim(),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to update payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {err && (
          <div
            role="alert"
            className="px-3 py-2 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm"
          >
            {err}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="edit-pay-date"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Payment Date
            </label>
            <input
              id="edit-pay-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>
          <div>
            <label
              htmlFor="edit-pay-amount"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Amount (PKR)
            </label>
            <input
              id="edit-pay-amount"
              type="number"
              min={1}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm tabular-nums"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="edit-pay-method"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Method
            </label>
            <select
              id="edit-pay-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            >
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cheque">Cheque</option>
              <option value="EasyPaisa / JazzCash">EasyPaisa / JazzCash</option>
              <option value="Easypaisa">Easypaisa</option>
              <option value="JazzCash">JazzCash</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="edit-pay-ref"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Reference
            </label>
            <input
              id="edit-pay-ref"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="edit-pay-notes"
            className="block font-label text-label-md text-light-on-surface mb-1"
          >
            Notes (Optional)
          </label>
          <input
            id="edit-pay-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          />
        </div>
        <div className="pt-2 border-t border-light-outline flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
