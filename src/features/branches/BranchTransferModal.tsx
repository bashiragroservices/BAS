import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { branchService } from '@/services/branchService';
import { stockService } from '@/services/stockService';
import { BranchTransfer, BranchTransferDirection } from '@/types/domain';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';

interface TransferDraftRow {
  rowId: string;
  productCode: string;
  qty: number;
  rate: number;
}

interface BranchTransferModalProps {
  open: boolean;
  onClose: () => void;
  mode: BranchTransferDirection;
  initialBranchCode?: string;
  initialProductCode?: string;
  initialQty?: number;
  onSuccess?: (transfer: BranchTransfer) => void;
}

export const BranchTransferModal: React.FC<BranchTransferModalProps> = ({
  open,
  onClose,
  mode,
  initialBranchCode,
  initialProductCode,
  initialQty,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [branchCode, setBranchCode] = useState(initialBranchCode || '');
  const [transferDate, setTransferDate] = useState(() => todayIsoDate());
  const [fulfillNow, setFulfillNow] = useState(true);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<TransferDraftRow[]>([
    {
      rowId: 'tr-1',
      productCode: initialProductCode || '',
      qty: initialQty && initialQty > 0 ? initialQty : 1,
      rate: 0,
    },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.list(),
    enabled: open,
  });

  const { data: mainProducts = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => stockService.listProducts(),
    enabled: open,
  });

  const { data: branchAvailability = [] } = useQuery({
    queryKey: ['branch-stock-availability'],
    queryFn: () => branchService.getStockAvailability(),
    enabled: open,
  });

  const activeBranches = useMemo(
    () => branches.filter((b) => b.status === 'Active' || b.code === initialBranchCode),
    [branches, initialBranchCode],
  );

  // Initialize form whenever opened
  useEffect(() => {
    if (!open) return;
    setError(null);
    setTransferDate(todayIsoDate());
    setFulfillNow(true);
    setReason(
      mode === 'request' && initialProductCode
        ? 'Customer demand — replenish Main Store stock from Branch'
        : '',
    );
    setNotes('');

    let chosenBranch = initialBranchCode || '';
    if (!chosenBranch && mode === 'request' && initialProductCode) {
      const firstHolder = branchAvailability.find(
        (b) => b.productCode === initialProductCode && b.availableQty > 0,
      );
      if (firstHolder) chosenBranch = firstHolder.branchCode;
    }
    setBranchCode(chosenBranch);

    const matchedMain = mainProducts.find((p) => p.code === initialProductCode);
    const matchedBranchItem = chosenBranch
      ? branchAvailability.find(
          (b) => b.branchCode === chosenBranch && b.productCode === initialProductCode,
        )
      : undefined;
    const defaultRate =
      mode === 'request'
        ? matchedBranchItem?.avgUnitRate ?? matchedMain?.salePrice ?? 0
        : matchedMain?.salePrice || matchedMain?.purchasePrice || 0;

    setRows([
      {
        rowId: `tr-${Date.now()}`,
        productCode: initialProductCode || '',
        qty: initialQty && initialQty > 0 ? initialQty : 1,
        rate: defaultRate,
      },
    ]);
  }, [open, mode, initialBranchCode, initialProductCode, initialQty, mainProducts, branchAvailability]);

  const branchStockForSelected = useMemo(() => {
    if (!branchCode) return [];
    return branchAvailability.filter((b) => b.branchCode === branchCode && b.availableQty > 0);
  }, [branchAvailability, branchCode]);

  const matchingHoldersForInitial = useMemo(() => {
    if (mode !== 'request' || !initialProductCode) return [];
    return branchAvailability.filter(
      (b) => b.productCode === initialProductCode && b.availableQty > 0,
    );
  }, [mode, initialProductCode, branchAvailability]);

  const enrichedRows = useMemo(() => {
    const reqByCode: Record<string, number> = {};
    for (const r of rows) {
      if (!r.productCode) continue;
      reqByCode[r.productCode] = (reqByCode[r.productCode] || 0) + r.qty;
    }

    return rows.map((r) => {
      const mainProd = mainProducts.find((p) => p.code === r.productCode);
      const bItem = branchStockForSelected.find((b) => b.productCode === r.productCode);
      const maxAvail =
        mode === 'dispatch' ? mainProd?.availableQty ?? 0 : bItem?.availableQty ?? 0;
      const exceedsStock = Boolean(
        fulfillNow && r.productCode && (reqByCode[r.productCode] || 0) > maxAvail,
      );
      const lineTotal = Math.round(r.qty * r.rate);
      return {
        ...r,
        mainProd,
        bItem,
        maxAvail,
        exceedsStock,
        lineTotal,
      };
    });
  }, [rows, mainProducts, branchStockForSelected, mode, fulfillNow]);

  const totalAmount = enrichedRows.reduce((s, r) => s + r.lineTotal, 0);
  const hasStockViolation = enrichedRows.some((r) => r.exceedsStock);

  const updateRow = (rowId: string, patch: Partial<TransferDraftRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const next = { ...r, ...patch };
        if (patch.productCode) {
          if (mode === 'request') {
            const bItem = branchStockForSelected.find((b) => b.productCode === patch.productCode);
            const mainP = mainProducts.find((p) => p.code === patch.productCode);
            next.rate = bItem?.avgUnitRate ?? mainP?.salePrice ?? 0;
          } else {
            const mainP = mainProducts.find((p) => p.code === patch.productCode);
            next.rate = mainP ? mainP.salePrice || mainP.purchasePrice : 0;
          }
        }
        return next;
      }),
    );
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      { rowId: `tr-${Date.now()}-${prev.length}`, productCode: '', qty: 1, rate: 0 },
    ]);
  };

  const removeRow = (rowId: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!branchCode) {
      setError('Please select a Branch.');
      return;
    }
    if (rows.some((r) => !r.productCode)) {
      setError('Please select a product for every row.');
      return;
    }
    if (rows.some((r) => r.qty <= 0)) {
      setError('All quantities must be greater than zero.');
      return;
    }
    if (hasStockViolation) {
      setError(
        mode === 'dispatch'
          ? 'Requested dispatch quantity exceeds available Main Store stock.'
          : 'Requested quantity exceeds stock available at the selected Branch.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date: transferDate,
        fulfillNow,
        items: rows.map((r) => ({
          productCode: r.productCode,
          qty: r.qty,
          rate: r.rate,
        })),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      };

      const saved =
        mode === 'dispatch'
          ? await branchService.dispatchStock(branchCode, payload)
          : await branchService.requestStock(branchCode, payload);

      await queryClient.invalidateQueries();
      showToast(
        mode === 'dispatch'
          ? fulfillNow
            ? `Stock dispatched to ${saved.branchName} (${saved.transferNo})`
            : `Pending dispatch ${saved.transferNo} created`
          : fulfillNow
            ? `Received stock from ${saved.branchName} into Main Store (${saved.transferNo})`
            : `Stock request ${saved.transferNo} created`,
        'success',
      );
      onSuccess?.(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save stock transfer');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        mode === 'dispatch'
          ? 'Supply Stock to Branch (Head Office → Branch)'
          : 'Request / Pull Stock from Branch (Branch → Main Store)'
      }
      subtitle={
        mode === 'dispatch'
          ? 'Deducts Main Store stock, increases Branch inventory, and debits Branch Khata.'
          : 'Pulls stock from a Branch holding surplus stock back into Main Store and credits Branch Khata.'
      }
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && (
          <div className="px-3.5 py-2.5 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm">
            {error}
          </div>
        )}

        {mode === 'request' && matchingHoldersForInitial.length > 0 && (
          <div className="p-3 rounded bg-primary-95/60 border border-light-primary/30 flex flex-col gap-2">
            <span className="font-label text-label-md text-light-primary">
              Branches currently holding {initialProductCode}:
            </span>
            <div className="flex flex-wrap gap-2">
              {matchingHoldersForInitial.map((holder) => (
                <button
                  key={`${holder.branchCode}-${holder.productCode}`}
                  type="button"
                  onClick={() => {
                    setBranchCode(holder.branchCode);
                    setRows((prev) =>
                      prev.map((row) =>
                        row.productCode === initialProductCode
                          ? { ...row, rate: holder.avgUnitRate }
                          : row,
                      ),
                    );
                  }}
                  className={`px-2.5 py-1 rounded border font-label text-label-sm cursor-pointer ${
                    branchCode === holder.branchCode
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface text-light-on-surface border-light-outline hover:border-light-primary'
                  }`}
                >
                  {holder.branchName} ({holder.branchCode}): {holder.availableQty} {holder.unit}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="bt-branch"
              className="block font-label text-label-lg text-light-on-surface mb-1"
            >
              {mode === 'dispatch' ? 'Destination Branch' : 'Source Branch'}{' '}
              <span className="text-error-30">*</span>
            </label>
            <select
              id="bt-branch"
              value={branchCode}
              disabled={Boolean(initialBranchCode)}
              onChange={(e) => {
                setBranchCode(e.target.value);
                if (mode === 'request' && !initialProductCode) {
                  setRows([{ rowId: `tr-${Date.now()}`, productCode: '', qty: 1, rate: 0 }]);
                }
              }}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md disabled:opacity-70"
            >
              <option value="">-- Choose Branch --</option>
              {activeBranches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name} ({b.code}) — {b.address}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bt-date"
              className="block font-label text-label-lg text-light-on-surface mb-1"
            >
              Transfer Date <span className="text-error-30">*</span>
            </label>
            <input
              id="bt-date"
              type="date"
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        {/* Line Items Table */}
        <div className="border border-light-outline rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant">
                    Product
                  </th>
                  <th className="px-3 py-2.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    {mode === 'dispatch' ? 'Main Avail' : 'Branch Avail'}
                  </th>
                  <th className="px-3 py-2.5 text-right font-label text-label-md text-light-on-surface-variant w-24">
                    Qty
                  </th>
                  <th className="px-3 py-2.5 text-right font-label text-label-md text-light-on-surface-variant w-28">
                    Unit Rate
                  </th>
                  <th className="px-3 py-2.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Line Total
                  </th>
                  <th className="px-2 py-2.5 text-right font-label text-label-md text-light-on-surface-variant" />
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {enrichedRows.map((row) => (
                  <tr key={row.rowId} className={row.exceedsStock ? 'bg-error-95/30' : ''}>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label="Select Product"
                        value={row.productCode}
                        onChange={(e) => updateRow(row.rowId, { productCode: e.target.value })}
                        className="w-full min-w-[180px] px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                      >
                        <option value="">-- Select Product --</option>
                        {mode === 'dispatch'
                          ? mainProducts
                              .filter((p) => p.status === 'Active' || p.code === row.productCode)
                              .map((p) => (
                                <option key={p.code} value={p.code}>
                                  {p.name} ({p.availableQty} {p.unit} avail)
                                </option>
                              ))
                          : branchStockForSelected.length > 0
                            ? branchStockForSelected.map((b) => (
                                <option key={b.productCode} value={b.productCode}>
                                  {b.productName} ({b.availableQty} {b.unit} @ Branch)
                                </option>
                              ))
                            : mainProducts
                                .filter((p) => p.status === 'Active' || p.code === row.productCode)
                                .map((p) => (
                                  <option key={p.code} value={p.code}>
                                    {p.name} ({p.code})
                                  </option>
                                ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full font-label text-label-sm tabular-nums ${
                          row.exceedsStock
                            ? 'bg-error-95 text-error-30'
                            : 'bg-secondary-95 text-light-on-secondary-container'
                        }`}
                      >
                        {row.maxAvail} {row.mainProd?.unit || row.bItem?.unit || ''}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={row.qty}
                        onChange={(e) =>
                          updateRow(row.rowId, { qty: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-24 px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        min={0}
                        value={row.rate}
                        onChange={(e) =>
                          updateRow(row.rowId, { rate: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-28 px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right font-headline text-label-lg tabular-nums whitespace-nowrap">
                      {formatPKR(row.lineTotal)}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeRow(row.rowId)}
                        disabled={rows.length <= 1}
                        aria-label="Remove product line"
                        className="p-1 rounded text-light-on-surface-variant hover:text-error-30 disabled:opacity-40 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-3.5 py-2.5 bg-light-surface-variant border-t border-light-outline flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary hover:underline cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Add Another Item</span>
            </button>
            <div className="flex items-center gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Transfer Total:
              </span>
              <span className="font-headline text-headline-sm text-light-primary tabular-nums">
                {formatPKR(totalAmount)}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label
              htmlFor="bt-reason"
              className="block font-label text-label-lg text-light-on-surface mb-1"
            >
              Reason / Reference (Optional)
            </label>
            <input
              id="bt-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                mode === 'dispatch'
                  ? 'e.g. Monthly stock allocation'
                  : 'e.g. Customer urgent order at Main Store'
              }
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <label className="flex items-start gap-2.5 p-3 rounded border border-light-outline bg-light-surface-variant/60 cursor-pointer mt-2 sm:mt-5">
            <input
              type="checkbox"
              checked={fulfillNow}
              onChange={(e) => setFulfillNow(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-light-primary rounded"
            />
            <span className="flex flex-col">
              <span className="font-label text-label-md text-light-on-surface">
                {mode === 'dispatch'
                  ? 'Dispatch & Update Stock Immediately'
                  : 'Receive into Main Store Now (Instant Fulfill)'}
              </span>
              <span className="font-body text-[11px] text-light-on-surface-variant">
                Uncheck to save as a Pending request/dispatch slip first.
              </span>
            </span>
          </label>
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
            className="px-5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'Saving...'
              : mode === 'dispatch'
                ? fulfillNow
                  ? 'Confirm Dispatch'
                  : 'Save Pending Dispatch'
                : fulfillNow
                  ? 'Receive from Branch'
                  : 'Submit Stock Request'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
