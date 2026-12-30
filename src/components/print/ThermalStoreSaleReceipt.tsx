import React from 'react';
import { formatNumber } from '@/lib/formatters';
import { Customer, Farmer, SaleRecord } from '@/types/domain';
import { BarcodeSvg } from './BarcodeSvg';

interface ThermalStoreSaleReceiptProps {
  sale: SaleRecord;
  customer?: Customer;
  farmer?: Farmer;
  recordedBy?: string;
}

export const ThermalStoreSaleReceipt: React.FC<ThermalStoreSaleReceiptProps> = ({
  sale,
  customer,
  farmer,
  recordedBy = 'Hamid Mahmood',
}) => {
  const isWalkInSale = Boolean(
    sale.buyerType === 'walkin' || sale.isWalkIn || sale.customerCode === 'WALK-IN',
  );
  const isFarmerSale = Boolean(
    !isWalkInSale && (sale.buyerType === 'farmer' || sale.customerCode.startsWith('FRM-')),
  );
  const remaining = Math.max(0, sale.totalAmount - sale.receivedAmount);
  const payBadge =
    sale.status === 'Reversed'
      ? 'Reversed'
      : sale.receivedAmount <= 0
        ? `${sale.status} · Unpaid`
        : remaining <= 0
          ? `${sale.status} · Paid`
          : `${sale.status} · Partially Paid`;

  const shippingFee = sale.shippingFee ?? 0;
  const advanceApplied = sale.advanceApplied ?? 0;
  const closingKhata =
    sale.saleDivision === 'aarat'
      ? customer?.aaratBalance ?? remaining
      : sale.saleDivision === 'mixed'
        ? (customer?.storeBalance ?? 0) + (customer?.aaratBalance ?? 0)
        : customer?.storeBalance ?? remaining;
  const previousKhata =
    sale.status === 'Posted' ? closingKhata - remaining - advanceApplied : closingKhata;
  const formatKhataVal = (val: number) =>
    val < 0 ? `PKR ${formatNumber(Math.abs(val))} Adv.` : `PKR ${formatNumber(val)}`;
  const farmerClosingPayable = farmer?.currentPayable ?? -remaining;
  const farmerPreviousPayable =
    sale.status === 'Posted' ? farmerClosingPayable + remaining : farmerClosingPayable;
  const formatFarmerPayable = (val: number) =>
    val < 0
      ? `PKR ${formatNumber(Math.abs(val))} Adv. Recv.`
      : val > 0
        ? `PKR ${formatNumber(val)} Payable`
        : 'PKR 0';
  const receiptTitle =
    sale.saleDivision === 'aarat'
      ? 'Aarat Crop Sale Receipt'
      : sale.saleDivision === 'mixed'
        ? 'Sales Receipt (Store & Crop)'
        : 'Store Sale Receipt';

  const unitTotals = Object.entries(
    sale.items.reduce<Record<string, number>>((acc, item) => {
      acc[item.unit] = (acc[item.unit] ?? 0) + item.qty;
      return acc;
    }, {}),
  )
    .map(([unit, qty]) => `${formatNumber(qty)} ${unit}`)
    .join(', ');

  return (
    <article
      className="w-[380px] bg-light-surface border border-light-outline-strong px-5 py-6 flex flex-col gap-3.5 text-light-on-surface grayscale"
      aria-label="80mm Thermal Store Sale Receipt"
    >
      {/* Store Logo & Header */}
      <header className="flex flex-col items-center text-center gap-1 pb-3 border-b border-dashed border-light-outline-strong">
        <img
          src="/assets/logo.png"
          alt="Bashir Agro Services Logo"
          className="h-12 w-auto object-contain grayscale contrast-125 mb-0.5"
        />
        <h1 className="font-headline text-headline-md text-light-on-surface tracking-tight">
          Bashir Agro Services
        </h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Chowk Dharam Kot, Daska
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          Tel: 0321 3939363
        </p>
        <div className="mt-1.5 w-full py-1.5 bg-light-on-surface text-light-surface font-headline text-label-lg uppercase tracking-widest rounded-sm">
          {receiptTitle}
        </div>
      </header>

      {/* Invoice Metadata */}
      <section
        aria-label="Invoice Metadata"
        className="flex flex-col gap-1 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Invoice No:</span>
          <span className="font-headline text-label-lg text-light-on-surface tabular-nums">
            {sale.id}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Date:</span>
          <span className="font-body text-light-on-surface tabular-nums">{sale.date}</span>
        </div>
        {sale.dispatchRef && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-light-on-surface-variant">Truck / Bilty No:</span>
            <span className="font-body text-light-on-surface tabular-nums">{sale.dispatchRef}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Status:</span>
          <span className="font-label text-label-md text-light-on-surface uppercase">
            {payBadge}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Recorded By:</span>
          <span className="font-body text-light-on-surface">
            {sale.payments[0]?.recordedBy || recordedBy}
          </span>
        </div>
      </section>

      {/* Customer Details */}
      <section
        aria-label="Customer Details"
        className="flex flex-col gap-0.5 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
          {isFarmerSale ? 'Farmer (Aarat)' : 'Customer'}
        </span>
        <span className="font-headline text-headline-sm text-light-on-surface">
          {sale.customerName}{' '}
          <span className="font-body text-body-sm text-light-on-surface-variant">
            ({isWalkInSale ? 'Walk-in' : sale.customerCode})
          </span>
        </span>
        <span className="font-body text-light-on-surface-variant tabular-nums">
          {[sale.customerPhone, isFarmerSale ? farmer?.village : customer?.address]
            .filter(Boolean)
            .join(' · ') || '—'}
        </span>
      </section>

      {/* Sold Items */}
      <section
        aria-label="Sold Items"
        className="flex flex-col gap-2 pb-3 border-b border-dashed border-light-outline-strong"
      >
        <div className="flex items-center justify-between font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant border-b border-light-outline pb-1.5">
          <span>Item / Qty × Rate</span>
          <span>Amount (PKR)</span>
        </div>

        <div className="flex flex-col gap-2.5 text-body-sm">
          {sale.items.length === 0 ? (
            <p className="text-light-on-surface-variant py-1">
              Cash-only voucher (no inventory items).
            </p>
          ) : sale.items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-label text-label-lg text-light-on-surface">
                  {item.productName}
                </span>
                <span className="text-light-on-surface-variant tabular-nums">
                  {item.itemSource === 'aarat'
                    ? `${formatNumber(item.qty, 2)} ${item.unit} (${formatNumber(item.qtyInMann ?? item.qty, 2)} Md)`
                    : `${item.packing} · ${formatNumber(item.qty)} ${item.unit}`}{' '}
                  × {formatNumber(item.rate)}
                  {item.discount > 0 ? ` (−${formatNumber(item.discount)})` : ''}
                </span>
              </div>
              <span className="font-headline text-label-lg text-light-on-surface tabular-nums shrink-0">
                {formatNumber(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-1.5 border-t border-light-outline flex items-center justify-between text-label-md text-light-on-surface-variant">
          <span>Total Items: {sale.items.length}</span>
          <span>{unitTotals}</span>
        </div>
      </section>

      {/* Financial Totals */}
      <section
        aria-label="Sale Totals"
        className="flex flex-col gap-1 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <div className="flex items-center justify-between">
          <span className="text-light-on-surface-variant">Subtotal</span>
          <span className="tabular-nums text-light-on-surface">
            PKR {formatNumber(sale.subtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-light-on-surface-variant">Discount</span>
          <span className="tabular-nums text-light-on-surface">
            PKR {formatNumber(sale.discount)}
          </span>
        </div>
        {shippingFee > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-light-on-surface-variant">Shipping Fee</span>
            <span className="tabular-nums text-light-on-surface">
              PKR {formatNumber(shippingFee)}
            </span>
          </div>
        )}
        {(sale.cashGiven ?? 0) > 0 && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-light-on-surface-variant">
              Cash / Money Issued{sale.cashGivenNotes ? ` (${sale.cashGivenNotes})` : ''}
            </span>
            <span className="tabular-nums text-light-on-surface shrink-0">
              PKR {formatNumber(sale.cashGiven ?? 0)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-light-outline">
          <span className="font-headline text-headline-sm text-light-on-surface">Grand Total</span>
          <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
            PKR {formatNumber(sale.totalAmount)}
          </span>
        </div>
      </section>

      {/* Payment & Khata Summary */}
      <section
        aria-label="Payment and Khata Summary"
        className="flex flex-col gap-1 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        {sale.payments.map((p) => (
          <div key={p.id} className="flex items-center justify-between">
            <span className="text-light-on-surface-variant">
              Received ({p.method} · {p.id})
            </span>
            <span className="tabular-nums text-light-on-surface">
              PKR {formatNumber(p.amount)}
            </span>
          </div>
        ))}
        {advanceApplied > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-light-on-surface-variant">Advance Credit Deducted</span>
            <span className="tabular-nums text-light-on-surface">
              PKR {formatNumber(advanceApplied)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between font-label text-label-lg text-light-on-surface pt-1">
          <span>Total Received / Settled</span>
          <span className="tabular-nums">PKR {formatNumber(sale.receivedAmount)}</span>
        </div>
        <div className="flex items-center justify-between font-headline text-headline-sm text-light-on-surface">
          <span>Remaining Receivable</span>
          <span className="tabular-nums">PKR {formatNumber(remaining)}</span>
        </div>

        {!isWalkInSale && !isFarmerSale && customer && (
          <div className="mt-2 pt-2 border-t border-dashed border-light-outline-strong flex flex-col gap-0.5 bg-light-surface-variant p-2.5 rounded-sm">
            <div className="flex items-center justify-between text-label-md text-light-on-surface-variant">
              <span>Previous Khata Balance</span>
              <span className="tabular-nums">{formatKhataVal(previousKhata)}</span>
            </div>
            <div className="flex items-center justify-between font-headline text-label-lg text-light-on-surface">
              <span>{closingKhata < 0 ? 'Closing Advance Balance' : 'Closing Khata Receivable'}</span>
              <span className="tabular-nums">{formatKhataVal(closingKhata)}</span>
            </div>
          </div>
        )}

        {isFarmerSale && farmer && (
          <div className="mt-2 pt-2 border-t border-dashed border-light-outline-strong flex flex-col gap-0.5 bg-light-surface-variant p-2.5 rounded-sm">
            <div className="flex items-center justify-between text-label-md text-light-on-surface-variant">
              <span>Previous Farmer Khata</span>
              <span className="tabular-nums">{formatFarmerPayable(farmerPreviousPayable)}</span>
            </div>
            <div className="flex items-center justify-between font-headline text-label-lg text-light-on-surface">
              <span>
                {farmerClosingPayable < 0 ? 'Closing Farmer Advance' : 'Closing Farmer Payable'}
              </span>
              <span className="tabular-nums">{formatFarmerPayable(farmerClosingPayable)}</span>
            </div>
          </div>
        )}
      </section>

      {/* Barcode & Footer */}
      <footer className="flex flex-col items-center text-center gap-1.5 pt-1">
        <BarcodeSvg label={sale.id} />
        <span className="font-label text-label-sm tracking-widest text-light-on-surface tabular-nums">
          {sale.id} · {sale.date.toUpperCase()}
        </span>
        <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
          Thank you for your business with Bashir Agro.
        </p>
        <p className="font-label text-label-sm text-light-on-surface-variant">
          Developed by Code Envision Technologies
        </p>
      </footer>
    </article>
  );
};
