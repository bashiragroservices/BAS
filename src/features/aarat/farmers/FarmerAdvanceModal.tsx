import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { stockService } from '@/services/stockService';
import { useToast } from '@/contexts/ToastContext';
import { formatNumber, formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { Farmer, FarmerAdvance, PaymentMethod } from '@/types/domain';
import { Modal } from '@/components/ui/Modal';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { buildProductSelectOptions } from '@/lib/itemSelectOptions';

interface AdvanceItemDraft {
  rowId: string;
  source: 'store' | 'manual';
  productCode: string;
  itemName: string;
  category: string;
  packing: string;
  unit: string;
  qty: number;
  unitRate: number;
}

interface FarmerAdvanceModalProps {
  open: boolean;
  onClose: () => void;
  farmer: Farmer | null;
  allowSelectFarmer?: boolean;
  editingAdvance?: FarmerAdvance | null;
  onCompleted?: () => void;
}

export const FarmerAdvanceModal: React.FC<FarmerAdvanceModalProps> = ({
  open,
  onClose,
  farmer,
  allowSelectFarmer = false,
  editingAdvance = null,
  onCompleted,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => stockService.listProducts(),
    enabled: open,
  });

  const { data: farmers = [] } = useQuery({
    queryKey: ['farmers'],
    queryFn: () => aaratService.listFarmers(),
    enabled: open && !farmer && allowSelectFarmer,
  });

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === 'Active'),
    [products],
  );
  const activeFarmers = useMemo(
    () => farmers.filter((f) => f.status === 'Active'),
    [farmers],
  );

  const [selectedFarmerCode, setSelectedFarmerCode] = useState('');
  const [date, setDate] = useState(() => todayIsoDate());
  const [seasonLabel, setSeasonLabel] = useState('');
  const [cashAmount, setCashAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<AdvanceItemDraft[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr(null);
    if (editingAdvance) {
      setDate(editingAdvance.isoDate || todayIsoDate());
      setSeasonLabel(editingAdvance.seasonLabel || '');
      setCashAmount(String(editingAdvance.cashAmount || 0));
      setPaymentMethod((editingAdvance.paymentMethod as PaymentMethod) || 'Cash');
      setReference(
        editingAdvance.reference === editingAdvance.advanceNo ? '' : editingAdvance.reference,
      );
      setNotes(editingAdvance.notes || '');
      setItems(
        editingAdvance.items.map((it, idx) => ({
          rowId: `edit-${idx}-${it.id}`,
          source: it.source,
          productCode: it.productCode,
          itemName: it.itemName,
          category: it.category,
          packing: it.packing,
          unit: it.unit,
          qty: it.qty,
          unitRate: it.unitRate,
        })),
      );
    } else {
      setDate(todayIsoDate());
      setSelectedFarmerCode(farmer?.code || '');
      setSeasonLabel('');
      setCashAmount('0');
      setPaymentMethod('Cash');
      setReference('');
      setNotes('');
      setItems([]);
    }
  }, [open, editingAdvance, farmer]);

  const targetFarmer = useMemo(
    () => farmer ?? farmers.find((f) => f.code === selectedFarmerCode) ?? null,
    [farmer, farmers, selectedFarmerCode],
  );

  if (!farmer && !allowSelectFarmer) return null;

  const cashNum = Math.max(0, roundPKR(Number(cashAmount) || 0));
  const itemsTotal = items.reduce(
    (s, it) => s + Math.max(0, roundPKR((Number(it.qty) || 0) * (Number(it.unitRate) || 0))),
    0,
  );
  const totalAdvance = cashNum + itemsTotal;
  const oldAdvanceTotal = editingAdvance ? editingAdvance.totalAmount : 0;
  const projectedBalance = (targetFarmer?.currentPayable ?? 0) + oldAdvanceTotal - totalAdvance;

  const addStoreItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        rowId: `row-${Date.now()}-${prev.length}`,
        source: 'store',
        productCode: '',
        itemName: '',
        category: 'Fertilizers',
        packing: '',
        unit: 'Bag',
        qty: 1,
        unitRate: 0,
      },
    ]);
  };

  const addManualItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        rowId: `row-${Date.now()}-${prev.length}`,
        source: 'manual',
        productCode: '',
        itemName: '',
        category: 'Other',
        packing: '',
        unit: 'Unit',
        qty: 1,
        unitRate: 0,
      },
    ]);
  };

  const updateRow = (rowId: string, patch: Partial<AdvanceItemDraft>) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        const next = { ...row, ...patch };
        if (patch.productCode !== undefined) {
          const prod = activeProducts.find((p) => p.code === patch.productCode);
          if (prod) {
            next.itemName = prod.name;
            next.category = prod.category;
            next.packing = prod.packing;
            next.unit = prod.unit;
            next.unitRate = prod.salePrice;
          }
        }
        return next;
      }),
    );
  };

  const removeRow = (rowId: string) => {
    setItems((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);

    if (!targetFarmer) {
      setErr('Please select a Farmer before recording an advance.');
      return;
    }

    if (cashNum <= 0 && items.length === 0) {
      setErr('Enter a Cash Advance amount or add at least one Seed / Fertilizer / Pesticide item.');
      return;
    }

    for (const it of items) {
      if (it.source === 'store' && !it.productCode) {
        setErr('Select a Store product for every Store item row (or remove empty rows).');
        return;
      }
      if (it.source === 'manual' && it.itemName.trim().length < 2) {
        setErr('Enter an item description for every Manual item row.');
        return;
      }
      if (!Number.isFinite(it.qty) || it.qty <= 0) {
        setErr('Item quantity must be greater than zero.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        date,
        seasonLabel: seasonLabel.trim(),
        cashAmount: cashNum,
        paymentMethod,
        reference: reference.trim(),
        notes: notes.trim() || undefined,
        items: items.map((it) => ({
          source: it.source,
          ...(it.source === 'store'
            ? { productCode: it.productCode }
            : {
                itemName: it.itemName.trim(),
                category: it.category,
                packing: it.packing,
              }),
          unit: it.unit,
          qty: Number(it.qty),
          unitRate: roundPKR(Number(it.unitRate) || 0),
        })),
      };

      if (editingAdvance) {
        await aaratService.updateFarmerAdvance(editingAdvance.advanceNo, payload);
        showToast(
          `Updated farmer advance ${editingAdvance.advanceNo} (${formatPKR(totalAdvance)})`,
          'success',
        );
      } else {
        const res = await aaratService.recordFarmerAdvance(targetFarmer.code, payload);
        showToast(
          `Recorded ${res.advance.advanceNo} (${formatPKR(totalAdvance)}) for ${targetFarmer.name}`,
          'success',
        );
      }
      await queryClient.invalidateQueries();
      onCompleted?.();
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save farmer advance');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editingAdvance
          ? `Edit Advance ${editingAdvance.advanceNo} — ${targetFarmer?.name ?? ''}`
          : targetFarmer
            ? `Give Farmer Advance (Cash + Store Items) — ${targetFarmer.name}`
            : 'Give Advance (Cash / Items) to Farmer'
      }
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {err && (
          <div className="px-3.5 py-2.5 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm">
            {err}
          </div>
        )}

        {!farmer && allowSelectFarmer && (
          <div>
            <label
              htmlFor="adv-farmer-select"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Select Farmer <span className="text-error-30">*</span>
            </label>
            <select
              id="adv-farmer-select"
              value={selectedFarmerCode}
              onChange={(e) => setSelectedFarmerCode(e.target.value)}
              required
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            >
              <option value="">-- Choose Farmer --</option>
              {activeFarmers.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.name} ({f.village}) —{' '}
                  {f.currentPayable < 0
                    ? `${formatPKR(Math.abs(f.currentPayable))} Adv.`
                    : formatPKR(f.currentPayable)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label
              htmlFor="adv-date"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Date
            </label>
            <input
              id="adv-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>
          <div>
            <label
              htmlFor="adv-season"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Crop / Season (Optional)
            </label>
            <input
              id="adv-season"
              type="text"
              value={seasonLabel}
              onChange={(e) => setSeasonLabel(e.target.value)}
              placeholder="e.g. Wheat 2026 / Paddy"
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>
          <div>
            <label
              htmlFor="adv-ref"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Parchi / Slip Ref (Optional)
            </label>
            <input
              id="adv-ref"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Auto-generated if blank"
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>
        </div>

        {/* Cash Advance Section */}
        <section className="p-4 rounded-md bg-light-surface-variant/60 border border-light-outline flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-label text-label-lg text-light-on-surface">
                1. Cash / Bank Money Given (Naqad)
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Leave 0 if farmer is only taking Seed, Fertilizer, or Pesticide bags today.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[5000, 10000, 25000, 50000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setCashAmount(String(amt))}
                  className="px-2.5 py-1 rounded bg-light-surface border border-light-outline hover:border-light-primary font-label text-label-sm text-light-on-surface tabular-nums cursor-pointer"
                >
                  {formatNumber(amt)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="adv-cash"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Cash Amount (PKR)
              </label>
              <input
                id="adv-cash"
                type="number"
                min={0}
                step="1"
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="adv-method"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Payment Method
              </label>
              <select
                id="adv-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-body text-body-sm"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>
          </div>
        </section>

        {/* Store Agri-Input Items Section */}
        <section className="p-4 rounded-md bg-light-surface-variant/60 border border-light-outline flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-label text-label-lg text-light-on-surface">
                2. Agri-Input Items (Seed, Fertilizer, Pesticide from Store Stock)
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Items from Store deduct Store Stock automatically and add their PKR value to Farmer Khata.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addStoreItemRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                <span>Add Store Item</span>
              </button>
              <button
                type="button"
                onClick={addManualItemRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">edit_note</span>
                <span>Add Custom Item</span>
              </button>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="p-3 rounded border border-dashed border-light-outline text-center font-body text-body-sm text-light-on-surface-variant">
              No agri-input items added yet. Click &ldquo;Add Store Item&rdquo; to issue Seed, Fertilizer, or Pesticide bags.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {items.map((row) => {
                const matchedProd =
                  row.source === 'store'
                    ? activeProducts.find((p) => p.code === row.productCode)
                    : undefined;
                const lineVal = roundPKR((Number(row.qty) || 0) * (Number(row.unitRate) || 0));
                const overStock = matchedProd ? row.qty > matchedProd.availableQty && !editingAdvance : false;

                return (
                  <div
                    key={row.rowId}
                    className="p-3 rounded bg-light-surface border border-light-outline grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                  >
                    <div className="sm:col-span-5">
                      <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
                        {row.source === 'store' ? 'Store Product (Seed / Fert / Pest)' : 'Custom Item / Service'}
                      </label>
                      {row.source === 'store' ? (
                        <SearchableSelect
                          ariaLabel="Store Product"
                          value={row.productCode}
                          onChange={(code) => updateRow(row.rowId, { productCode: code })}
                          options={buildProductSelectOptions(activeProducts, row.productCode, {
                            rateType: 'sale',
                          })}
                          placeholder="Select Store item..."
                          searchPlaceholder="Type product name, category, or code..."
                          emptyMessage="No matching Store product found."
                          size="sm"
                          minDropdownWidth={300}
                        />
                      ) : (
                        <input
                          type="text"
                          value={row.itemName}
                          onChange={(e) => updateRow(row.rowId, { itemName: e.target.value })}
                          placeholder="e.g. Diesel / Tractor Rent / Custom Seed"
                          className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                        />
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
                        Qty ({row.unit || 'Unit'})
                      </label>
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={row.qty}
                        onChange={(e) => updateRow(row.rowId, { qty: Number(e.target.value) || 0 })}
                        className={`w-full px-2.5 py-2 rounded bg-light-surface-variant border font-body text-body-sm tabular-nums ${
                          overStock ? 'border-error text-error-30' : 'border-light-outline text-light-on-surface'
                        }`}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">
                        Rate (PKR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={row.unitRate}
                        onChange={(e) =>
                          updateRow(row.rowId, { unitRate: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm tabular-nums"
                      />
                    </div>

                    <div className="sm:col-span-2 text-right">
                      <span className="block font-label text-label-sm text-light-on-surface-variant mb-1">
                        Line Total
                      </span>
                      <span className="inline-block py-2 font-headline text-label-lg text-light-on-surface tabular-nums">
                        {formatPKR(lineVal)}
                      </span>
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeRow(row.rowId)}
                        aria-label="Remove item"
                        className="p-2 rounded text-error-30 hover:bg-error-95 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div>
          <label
            htmlFor="adv-notes"
            className="block font-label text-label-md text-light-on-surface mb-1"
          >
            Notes (Optional)
          </label>
          <input
            id="adv-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any remarks about crop season, installment, or goods taken..."
            className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          />
        </div>

        {/* Live Khata Impact Summary */}
        <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <span className="block font-label text-label-sm text-light-on-surface-variant">
              Cash Given
            </span>
            <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
              {formatPKR(cashNum)}
            </span>
          </div>
          <div>
            <span className="block font-label text-label-sm text-light-on-surface-variant">
              Items Value
            </span>
            <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
              {formatPKR(itemsTotal)}
            </span>
          </div>
          <div>
            <span className="block font-label text-label-sm text-light-on-surface-variant">
              Total This Slip
            </span>
            <span className="font-headline text-headline-sm text-light-primary tabular-nums">
              {formatPKR(totalAdvance)}
            </span>
          </div>
          <div>
            <span className="block font-label text-label-sm text-light-on-surface-variant">
              Farmer Khata After
            </span>
            <span
              className={`font-headline text-headline-sm tabular-nums ${
                projectedBalance < 0 ? 'text-tertiary-40' : 'text-light-on-secondary-container'
              }`}
            >
              {projectedBalance < 0
                ? `${formatPKR(Math.abs(projectedBalance))} Adv.`
                : formatPKR(projectedBalance)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'Saving...'
              : editingAdvance
                ? 'Save Advance Changes'
                : 'Record Advance'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
