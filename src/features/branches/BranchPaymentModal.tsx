import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { branchService } from '@/services/branchService';
import { PaymentMethod } from '@/types/domain';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { paymentSchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';

interface BranchPaymentModalProps {
  open: boolean;
  onClose: () => void;
  initialBranchCode?: string;
}

export const BranchPaymentModal: React.FC<BranchPaymentModalProps> = ({
  open,
  onClose,
  initialBranchCode,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [branchCode, setBranchCode] = useState(initialBranchCode || '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => todayIsoDate());
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.list(),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    setBranchCode(initialBranchCode || '');
    setAmount('');
    setDate(todayIsoDate());
    setMethod('Cash');
    setReference('');
    setNotes('');
    setError(null);
  }, [open, initialBranchCode]);

  const selectedBranch = branches.find((b) => b.code === branchCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (!branchCode) {
      setError('Please select a Branch.');
      return;
    }

    const parsed = paymentSchema().safeParse({
      amount,
      date,
      method,
      reference,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Invalid payment details');
      return;
    }

    setSubmitting(true);
    try {
      const res = await branchService.recordPayment(branchCode, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        reference: parsed.data.reference,
        notes: parsed.data.notes,
      });
      await queryClient.invalidateQueries();
      showToast(
        `Received ${formatPKR(parsed.data.amount)} from ${res.branch.name} (${res.paymentNo})`,
        'success',
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record branch remittance');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Receive Amount from Branch"
      subtitle="Record cash or bank remittance received from a branch against supplied stock."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && (
          <div className="px-3 py-2 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="bp-branch"
            className="block font-label text-label-lg text-light-on-surface mb-1"
          >
            Branch <span className="text-error-30">*</span>
          </label>
          <select
            id="bp-branch"
            value={branchCode}
            disabled={Boolean(initialBranchCode)}
            onChange={(e) => setBranchCode(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md disabled:opacity-70"
          >
            <option value="">-- Choose Branch --</option>
            {branches.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>

        {selectedBranch && (
          <div className="p-3 rounded bg-light-surface-variant border border-light-outline flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {selectedBranch.currentBalance < 0
                ? 'Branch Advance Credit'
                : 'Current Receivable from Branch'}
            </span>
            <span
              className={`font-headline text-headline-sm tabular-nums ${
                selectedBranch.currentBalance < 0 ? 'text-agriculture-green' : 'text-tertiary-40'
              }`}
            >
              {formatPKR(Math.abs(selectedBranch.currentBalance))}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="bp-amount"
              className="block font-label text-label-lg text-light-on-surface mb-1"
            >
              Amount Received (PKR) <span className="text-error-30">*</span>
            </label>
            <input
              id="bp-amount"
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 50000"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="bp-date"
              className="block font-label text-label-lg text-light-on-surface mb-1"
            >
              Date <span className="text-error-30">*</span>
            </label>
            <input
              id="bp-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="bp-method"
              className="block font-label text-label-lg text-light-on-surface mb-1"
            >
              Payment Method
            </label>
            <select
              id="bp-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            >
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Easypaisa">Easypaisa</option>
              <option value="JazzCash">JazzCash</option>
              <option value="Cheque">Cheque</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="bp-ref"
              className="block font-label text-label-lg text-light-on-surface mb-1"
            >
              Reference / Slip No.
            </label>
            <input
              id="bp-ref"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Optional slip or bank ref"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="bp-notes"
            className="block font-label text-label-lg text-light-on-surface mb-1"
          >
            Notes (Optional)
          </label>
          <input
            id="bp-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Remittance notes..."
            className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
          />
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Recording...' : 'Save Remittance'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
