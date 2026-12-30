import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { payrollService } from '@/services/payrollService';
import { stockService } from '@/services/stockService';
import { Employee, InKindSource, PaymentMethod } from '@/types/domain';
import { formatNumber, formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';

interface PayoutModalProps {
  employee: Employee | null;
  defaultMonth: string;
  onClose: () => void;
}

export const PayrollCashPayoutModal: React.FC<PayoutModalProps> = ({
  employee,
  defaultMonth,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => todayIsoDate());
  const [salaryMonth, setSalaryMonth] = useState(defaultMonth);
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (employee) {
      setAmount('');
      setDate(todayIsoDate());
      setSalaryMonth(defaultMonth);
      setMethod('Cash');
      setReference('');
      setNotes('');
      setErr(null);
    }
  }, [employee, defaultMonth]);

  if (!employee) return null;

  const amtNum = Math.max(0, Number(amount) || 0);
  const projectedMonthDraw = roundPKR(employee.monthTotalDrawn + amtNum);
  const projectedExceed = Math.max(0, projectedMonthDraw - employee.agreedSalary);
  const projectedBalance = roundPKR(employee.currentBalance - amtNum);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!Number.isFinite(amtNum) || amtNum <= 0) {
      setErr('Enter a valid payout amount greater than zero.');
      return;
    }
    setSubmitting(true);
    try {
      await payrollService.recordPayout(employee.code, {
        amount: amtNum,
        date,
        salaryMonth,
        method,
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      await queryClient.invalidateQueries();
      showToast(`Recorded ${formatPKR(amtNum)} payout for ${employee.name}`, 'success');
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to record payout');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(employee)}
      onClose={onClose}
      title={`Pay Cash / Salary Advance — ${employee.name}`}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {err && (
          <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
            {err}
          </div>
        )}

        <div className="p-3 rounded bg-light-surface-variant border border-light-outline grid grid-cols-3 gap-2 text-center">
          <div>
            <span className="block font-label text-[11px] text-light-on-surface-variant">
              Agreed Salary
            </span>
            <span className="font-headline text-label-lg text-light-on-surface tabular-nums">
              {formatPKR(employee.agreedSalary)}
            </span>
          </div>
          <div>
            <span className="block font-label text-[11px] text-light-on-surface-variant">
              Drawn ({salaryMonth})
            </span>
            <span className="font-headline text-label-lg text-tertiary-40 tabular-nums">
              {formatPKR(employee.monthTotalDrawn)}
            </span>
          </div>
          <div>
            <span className="block font-label text-[11px] text-light-on-surface-variant">
              Net Khata
            </span>
            <span
              className={`font-headline text-label-lg tabular-nums ${
                employee.currentBalance < 0 ? 'text-error-30' : 'text-agriculture-green'
              }`}
            >
              {employee.currentBalance < 0
                ? `${formatPKR(Math.abs(employee.currentBalance))} Adv.`
                : formatPKR(employee.currentBalance)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="payout-amount"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Amount (PKR) <span className="text-error-30">*</span>
            </label>
            <input
              id="payout-amount"
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 5000"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {[1000, 2000, 5000, 10000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="px-2 py-0.5 rounded bg-light-surface border border-light-outline text-[11px] font-label text-light-primary hover:bg-primary-99 cursor-pointer"
                >
                  +{formatNumber(preset)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="payout-method"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Payment Method
            </label>
            <select
              id="payout-method"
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="payout-date"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Date <span className="text-error-30">*</span>
            </label>
            <input
              id="payout-date"
              type="date"
              required
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value.length >= 7) {
                  setSalaryMonth(e.target.value.slice(0, 7));
                }
              }}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div>
            <label
              htmlFor="payout-month"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Count Toward Salary Month
            </label>
            <input
              id="payout-month"
              type="month"
              required
              value={salaryMonth}
              onChange={(e) => setSalaryMonth(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="payout-ref"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Reference (Optional)
            </label>
            <input
              id="payout-ref"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Voucher / receipt no."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div>
            <label
              htmlFor="payout-notes"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Notes (Optional)
            </label>
            <input
              id="payout-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Home expense advance"
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        {amtNum > 0 && projectedExceed > 0 && (
          <div className="px-3.5 py-2.5 rounded bg-tertiary-95 border border-harvest-amber/60 text-light-on-tertiary-container font-body text-body-sm flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">warning</span>
            <span>
              Allowed: Monthly total will reach <strong>{formatPKR(projectedMonthDraw)}</strong> —{' '}
              <strong>exceeding</strong> agreed salary by{' '}
              <strong>{formatPKR(projectedExceed)}</strong>. Net Khata after:{' '}
              <strong>
                {projectedBalance < 0
                  ? `${formatPKR(Math.abs(projectedBalance))} Overdrawn`
                  : formatPKR(projectedBalance)}
              </strong>
              .
            </span>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Save Cash Payout'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

interface InKindModalProps {
  employee: Employee | null;
  defaultMonth: string;
  onClose: () => void;
}

export const PayrollInKindModal: React.FC<InKindModalProps> = ({
  employee,
  defaultMonth,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [source, setSource] = useState<InKindSource>('aarat');
  const [commodityCode, setCommodityCode] = useState('');
  const [productCode, setProductCode] = useState('');
  const [manualItemName, setManualItemName] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('Mann');
  const [valueAmount, setValueAmount] = useState('');
  const [date, setDate] = useState(() => todayIsoDate());
  const [salaryMonth, setSalaryMonth] = useState(defaultMonth);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const { data: commodities = [] } = useQuery({
    queryKey: ['commodities'],
    queryFn: () => aaratService.listCommodities(),
    enabled: Boolean(employee),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => stockService.listProducts(),
    enabled: Boolean(employee),
  });

  useEffect(() => {
    if (employee) {
      setSource('aarat');
      setCommodityCode('');
      setProductCode('');
      setManualItemName('');
      setQty('1');
      setUnit('Mann');
      setValueAmount('');
      setDate(todayIsoDate());
      setSalaryMonth(defaultMonth);
      setNotes('');
      setErr(null);
    }
  }, [employee, defaultMonth]);

  if (!employee) return null;

  const selectedCommodity = commodities.find((c) => c.code === commodityCode);
  const selectedProduct = products.find((p) => p.code === productCode);

  const qtyNum = Math.max(0, Number(qty) || 0);
  const valNum = Math.max(0, Number(valueAmount) || 0);

  const recomputeSuggestedValue = (
    nextSrc: InKindSource,
    nextCode: string,
    nextQty: number,
    nextUnit: string,
  ) => {
    if (nextSrc === 'aarat') {
      const cmd = commodities.find((c) => c.code === nextCode);
      if (!cmd) return;
      const baseRate = cmd.refSaleRatePerMann || cmd.avgRatePerMann || 0;
      const qtyMann = nextUnit === 'kg' ? nextQty / (cmd.kgPerMann || 40) : nextQty;
      setValueAmount(String(roundPKR(qtyMann * baseRate)));
    } else if (nextSrc === 'store') {
      const prod = products.find((p) => p.code === nextCode);
      if (!prod) return;
      setValueAmount(String(roundPKR(nextQty * (prod.salePrice || prod.purchasePrice || 0))));
    }
  };

  const qtyInMannNeeded =
    source === 'aarat' && selectedCommodity
      ? unit === 'kg'
        ? qtyNum / (selectedCommodity.kgPerMann || 40)
        : qtyNum
      : 0;

  const insufficientStock =
    (source === 'aarat' && selectedCommodity && qtyInMannNeeded > selectedCommodity.availMann) ||
    (source === 'store' && selectedProduct && qtyNum > selectedProduct.availableQty);

  const projectedMonthDraw = roundPKR(employee.monthTotalDrawn + valNum);
  const projectedExceed = Math.max(0, projectedMonthDraw - employee.agreedSalary);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (qtyNum <= 0) {
      setErr('Quantity must be greater than zero.');
      return;
    }
    if (source === 'aarat' && !commodityCode) {
      setErr('Select a commodity (e.g. Wheat or Rice).');
      return;
    }
    if (source === 'store' && !productCode) {
      setErr('Select a Store product.');
      return;
    }
    if (source === 'manual' && manualItemName.trim().length < 2) {
      setErr('Enter item description (e.g. Wheat Bag 50kg).');
      return;
    }
    if (insufficientStock) {
      setErr('Requested quantity exceeds available stock.');
      return;
    }

    setSubmitting(true);
    try {
      await payrollService.recordInKind(employee.code, {
        source,
        ...(source === 'aarat' ? { commodityCode } : {}),
        ...(source === 'store' ? { productCode } : {}),
        ...(source === 'manual' ? { itemName: manualItemName.trim() } : {}),
        qty: qtyNum,
        unit: source === 'store' && selectedProduct ? selectedProduct.unit : unit,
        valueAmount: valNum,
        date,
        salaryMonth,
        notes: notes.trim() || undefined,
      });
      await queryClient.invalidateQueries();
      showToast(`In-kind salary issue recorded for ${employee.name}`, 'success');
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to record in-kind item');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(employee)}
      onClose={onClose}
      title={`Give Wheat / Rice / Goods — ${employee.name}`}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {err && (
          <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
            {err}
          </div>
        )}

        <div>
          <span className="block font-label text-label-md text-light-on-surface mb-1.5">
            Stock Source
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: 'aarat', label: 'Aarat Grain / Rice' },
                { key: 'store', label: 'Store Product' },
                { key: 'manual', label: 'Custom / Other' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setSource(tab.key);
                  setErr(null);
                  setValueAmount('');
                  if (tab.key === 'aarat') setUnit('Mann');
                  else if (tab.key === 'manual') setUnit('Bag');
                }}
                className={`px-3 py-2 rounded border font-label text-label-md cursor-pointer transition-colors ${
                  source === tab.key
                    ? 'bg-primary-95 border-light-primary text-light-primary'
                    : 'bg-light-surface border-light-outline text-light-on-surface hover:bg-light-surface-variant'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {source === 'aarat' && (
          <div>
            <label
              htmlFor="inkind-commodity"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Wheat / Rice / Commodity <span className="text-error-30">*</span>
            </label>
            <select
              id="inkind-commodity"
              value={commodityCode}
              onChange={(e) => {
                setCommodityCode(e.target.value);
                recomputeSuggestedValue('aarat', e.target.value, qtyNum, unit);
              }}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            >
              <option value="" disabled>
                -- Select Commodity --
              </option>
              {commodities
                .filter((c) => c.status === 'Active')
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} — {c.variety} (Avail: {formatNumber(c.availMann, 2)} Mann)
                  </option>
                ))}
            </select>
            {selectedCommodity && (
              <p className="mt-1 font-body text-[12px] text-light-on-surface-variant tabular-nums">
                Available: <strong>{formatNumber(selectedCommodity.availMann, 2)} Mann</strong> (
                {formatNumber(selectedCommodity.availMann * selectedCommodity.kgPerMann)} KG) · Ref
                Rate: {formatPKR(selectedCommodity.refSaleRatePerMann)}/Mann
              </p>
            )}
          </div>
        )}

        {source === 'store' && (
          <div>
            <label
              htmlFor="inkind-product"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Store Product <span className="text-error-30">*</span>
            </label>
            <select
              id="inkind-product"
              value={productCode}
              onChange={(e) => {
                const code = e.target.value;
                setProductCode(code);
                const prod = products.find((p) => p.code === code);
                if (prod) setUnit(prod.unit || 'Bag');
                recomputeSuggestedValue('store', code, qtyNum, prod?.unit || 'Bag');
              }}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            >
              <option value="" disabled>
                -- Select Product --
              </option>
              {products
                .filter((p) => p.status === 'Active')
                .map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code}) — Avail: {p.availableQty} {p.unit}
                  </option>
                ))}
            </select>
            {selectedProduct && (
              <p className="mt-1 font-body text-[12px] text-light-on-surface-variant tabular-nums">
                Available: <strong>{selectedProduct.availableQty} {selectedProduct.unit}</strong> ·
                Sale Price: {formatPKR(selectedProduct.salePrice)}
              </p>
            )}
          </div>
        )}

        {source === 'manual' && (
          <div>
            <label
              htmlFor="inkind-manual-name"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Item Name / Description <span className="text-error-30">*</span>
            </label>
            <input
              id="inkind-manual-name"
              type="text"
              value={manualItemName}
              onChange={(e) => setManualItemName(e.target.value)}
              placeholder="e.g. Wheat Bag 50 kg / Super Basmati Rice"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="inkind-qty"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Quantity <span className="text-error-30">*</span>
            </label>
            <input
              id="inkind-qty"
              type="number"
              min={0.01}
              step="any"
              value={qty}
              onChange={(e) => {
                setQty(e.target.value);
                const qn = Math.max(0, Number(e.target.value) || 0);
                if (source === 'aarat' && commodityCode) {
                  recomputeSuggestedValue('aarat', commodityCode, qn, unit);
                } else if (source === 'store' && productCode) {
                  recomputeSuggestedValue('store', productCode, qn, unit);
                }
              }}
              className="w-full px-3 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="inkind-unit"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Unit
            </label>
            {source === 'aarat' ? (
              <select
                id="inkind-unit"
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value);
                  if (commodityCode) recomputeSuggestedValue('aarat', commodityCode, qtyNum, e.target.value);
                }}
                className="w-full px-3 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Mann">Mann (40 kg)</option>
                <option value="kg">KG</option>
              </select>
            ) : source === 'store' ? (
              <input
                id="inkind-unit"
                type="text"
                readOnly
                value={selectedProduct?.unit || unit}
                className="w-full px-3 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-body text-body-md"
              />
            ) : (
              <input
                id="inkind-unit"
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Bag / kg / Mann"
                className="w-full px-3 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="inkind-value"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Salary Value (PKR) <span className="text-error-30">*</span>
            </label>
            <input
              id="inkind-value"
              type="number"
              min={0}
              value={valueAmount}
              onChange={(e) => setValueAmount(e.target.value)}
              placeholder="PKR value"
              className="w-full px-3 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="inkind-date"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Issue Date
            </label>
            <input
              id="inkind-date"
              type="date"
              required
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value.length >= 7) setSalaryMonth(e.target.value.slice(0, 7));
              }}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div>
            <label
              htmlFor="inkind-month"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Count Toward Salary Month
            </label>
            <input
              id="inkind-month"
              type="month"
              required
              value={salaryMonth}
              onChange={(e) => setSalaryMonth(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="inkind-notes"
            className="block font-label text-label-md text-light-on-surface mb-1"
          >
            Notes (Optional)
          </label>
          <input
            id="inkind-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Home ration / 1 bag Super Kernel Rice"
            className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
          />
        </div>

        {insufficientStock && (
          <div className="px-3.5 py-2.5 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm">
            Insufficient stock available for this quantity.
          </div>
        )}

        {valNum > 0 && projectedExceed > 0 && (
          <div className="px-3.5 py-2.5 rounded bg-tertiary-95 border border-harvest-amber/60 text-light-on-tertiary-container font-body text-body-sm flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">warning</span>
            <span>
              Allowed: Monthly total will reach <strong>{formatPKR(projectedMonthDraw)}</strong> —{' '}
              <strong>exceeding</strong> agreed salary by{' '}
              <strong>{formatPKR(projectedExceed)}</strong>.
            </span>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || Boolean(insufficientStock)}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Issue Goods & Deduct Salary'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
