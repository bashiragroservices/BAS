import React from 'react';
import { formatIsoToDisplayDate, formatNumber, todayIsoDate } from '@/lib/formatters';
import { Employee, PayrollEntry } from '@/types/domain';

interface A4PayrollStatementProps {
  employee: Employee;
  entries: PayrollEntry[];
  monthLabel: string;
  generatedBy?: string;
}

export const A4PayrollStatement: React.FC<A4PayrollStatementProps> = ({
  employee,
  entries,
  monthLabel,
  generatedBy = 'Owner',
}) => {
  const totalCredit = entries.reduce((sum, e) => sum + e.credit, 0);
  const totalDebit = entries.reduce((sum, e) => sum + e.debit, 0);
  const cashTotal = entries
    .filter((e) => e.type === 'Cash Payout')
    .reduce((sum, e) => sum + e.debit, 0);
  const goodsTotal = entries
    .filter((e) => e.type === 'In-Kind Goods')
    .reduce((sum, e) => sum + e.debit, 0);
  const generatedDisplay = formatIsoToDisplayDate(todayIsoDate());

  const formatBal = (val: number) =>
    val < 0 ? `PKR ${formatNumber(Math.abs(val))} Overdrawn` : `PKR ${formatNumber(val)}`;

  return (
    <article
      className="w-[794px] min-h-[1123px] bg-light-surface border border-light-outline px-10 py-10 flex flex-col justify-between gap-6 text-light-on-surface"
      aria-label="A4 Employee Salary Statement"
    >
      <div className="flex flex-col gap-6">
        {/* Document Header */}
        <header className="flex items-start justify-between gap-6 pb-5 border-b-2 border-deep-forest-navy">
          <div className="flex items-center gap-4">
            <img
              src="/assets/logo.png"
              alt="Bashir Agro Services Logo"
              className="h-14 w-auto object-contain shrink-0"
            />
            <div className="flex flex-col gap-0.5">
              <h1 className="font-headline text-headline-lg text-deep-forest-navy">
                Bashir Agro Services
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Chowk Dharam Kot, Daska
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Tel: 0321 3939363
              </p>
            </div>
          </div>

          <div className="text-right flex flex-col items-end gap-1">
            <span className="px-3 py-1 rounded-sm bg-deep-forest-navy text-light-on-sidebar font-headline text-label-lg uppercase tracking-wider">
              Employee Salary Khata
            </span>
            <span className="font-label text-label-md text-light-on-surface mt-1">
              Period: {monthLabel}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Generated: {generatedDisplay} · By {generatedBy}
            </span>
          </div>
        </header>

        {/* Employee Information Box */}
        <section
          aria-label="Employee Details"
          className="rounded bg-light-surface-variant border border-light-outline p-4 grid grid-cols-3 gap-4"
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
              Employee Account
            </span>
            <span className="font-headline text-headline-md text-light-on-surface">
              {employee.name}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {employee.code} · {employee.designation}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
              Contact &amp; CNIC
            </span>
            <span className="font-label text-label-lg text-light-on-surface tabular-nums">
              {employee.phone || '—'}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {employee.cnic ? `CNIC: ${employee.cnic}` : employee.address || '—'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 text-right">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
              Agreed Monthly Salary
            </span>
            <span className="font-headline text-headline-md text-light-primary tabular-nums">
              PKR {formatNumber(employee.agreedSalary)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Joined: {employee.joiningDate}
            </span>
          </div>
        </section>

        {/* 4-Column Summary */}
        <section aria-label="Salary Summary" className="grid grid-cols-4 gap-3">
          <div className="rounded border border-light-outline p-3.5 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Earned / Credited (+)
            </span>
            <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
              PKR {formatNumber(totalCredit)}
            </span>
          </div>
          <div className="rounded border border-light-outline p-3.5 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Cash / Bank Drawn (−)
            </span>
            <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
              PKR {formatNumber(cashTotal)}
            </span>
          </div>
          <div className="rounded border border-light-outline p-3.5 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Wheat / Rice / Goods (−)
            </span>
            <span className="font-metric text-metric-md text-tertiary-40 tabular-nums">
              PKR {formatNumber(goodsTotal)}
            </span>
          </div>
          <div
            className={`rounded border p-3.5 flex flex-col gap-1 ${
              employee.currentBalance < 0
                ? 'border-error/50 bg-error-95/40'
                : 'border-agriculture-green/50 bg-secondary-95/40'
            }`}
          >
            <span className="font-label text-label-sm text-light-on-surface">
              {employee.currentBalance < 0 ? 'Excess / Overdrawn' : 'Net Salary Payable'}
            </span>
            <span
              className={`font-metric text-metric-md tabular-nums ${
                employee.currentBalance < 0
                  ? 'text-error-30'
                  : 'text-light-on-secondary-container'
              }`}
            >
              {formatBal(employee.currentBalance)}
            </span>
          </div>
        </section>

        {/* Ledger Table */}
        <section
          aria-label="Salary Ledger Table"
          className="border border-light-outline rounded overflow-hidden"
        >
          <table className="w-full text-left border-collapse">
            <thead className="bg-deep-forest-navy text-light-on-sidebar">
              <tr>
                <th scope="col" className="pl-3 pr-2 py-2.5 font-label text-label-sm whitespace-nowrap">
                  Date
                </th>
                <th scope="col" className="px-2 py-2.5 font-label text-label-sm whitespace-nowrap">
                  Ref / Month
                </th>
                <th scope="col" className="px-2 py-2.5 font-label text-label-sm">
                  Description / Item
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-label text-label-sm whitespace-nowrap">
                  Earned (+)
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-label text-label-sm whitespace-nowrap">
                  Drawn (−)
                </th>
                <th scope="col" className="pl-2 pr-3 py-2.5 text-right font-label text-label-sm whitespace-nowrap">
                  Net Balance
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline text-body-sm">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-light-on-surface-variant">
                    No salary entries found for the selected period.
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => (
                  <tr key={entry.id} className={idx % 2 === 1 ? 'bg-light-surface-variant/50' : ''}>
                    <td className="pl-3 pr-2 py-3 text-light-on-surface-variant whitespace-nowrap tabular-nums">
                      {entry.date}
                    </td>
                    <td className="px-2 py-3 font-label text-label-md text-light-on-surface whitespace-nowrap tabular-nums">
                      {entry.entryNo} · {entry.salaryMonth}
                    </td>
                    <td className="px-2 py-3 text-light-on-surface">
                      <div className="flex flex-col">
                        <span>{entry.description}</span>
                        {entry.paymentMethod && (
                          <span className="text-[11px] text-light-on-surface-variant">
                            Method: {entry.paymentMethod}
                            {entry.reference && entry.reference !== entry.entryNo
                              ? ` · Ref: ${entry.reference}`
                              : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-3 text-right text-light-on-secondary-container font-medium tabular-nums whitespace-nowrap">
                      {entry.credit > 0 ? `PKR ${formatNumber(entry.credit)}` : '—'}
                    </td>
                    <td className="px-2 py-3 text-right text-tertiary-40 font-medium tabular-nums whitespace-nowrap">
                      {entry.debit > 0 ? `PKR ${formatNumber(entry.debit)}` : '—'}
                    </td>
                    <td className="pl-2 pr-3 py-3 text-right font-headline text-label-md tabular-nums whitespace-nowrap">
                      {formatBal(entry.runningBalance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-light-surface-variant border-t-2 border-light-outline-strong">
              <tr>
                <td colSpan={3} className="pl-3 pr-2 py-3 font-headline text-label-lg text-light-on-surface">
                  Totals ({entries.length} {entries.length === 1 ? 'Entry' : 'Entries'})
                </td>
                <td className="px-2 py-3 text-right font-headline text-label-lg text-light-on-secondary-container tabular-nums whitespace-nowrap">
                  PKR {formatNumber(totalCredit)}
                </td>
                <td className="px-2 py-3 text-right font-headline text-label-lg text-tertiary-40 tabular-nums whitespace-nowrap">
                  PKR {formatNumber(totalDebit)}
                </td>
                <td className="pl-2 pr-3 py-3 text-right font-headline text-label-lg text-light-on-surface tabular-nums whitespace-nowrap">
                  {formatBal(employee.currentBalance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        <div className="rounded bg-light-surface-variant border border-light-outline px-4 py-3 flex items-center justify-between gap-4 text-body-sm text-light-on-surface-variant">
          <span>
            <strong>Note:</strong> Earned (+) adds accrued salary/bonus. Drawn (−) deducts cash draws
            and wheat/rice/store goods taken against salary. Overdrawn balances carry forward.
          </span>
          <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
            Currency: PKR
          </span>
        </div>
      </div>

      <footer className="flex flex-col gap-6 pt-6">
        <div className="grid grid-cols-2 gap-12 pt-8">
          <div className="border-t border-light-outline-strong pt-2 flex flex-col gap-0.5">
            <span className="font-label text-label-md text-light-on-surface">
              Prepared By: {generatedBy}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Bashir Agro Services
            </span>
          </div>
          <div className="border-t border-light-outline-strong pt-2 flex flex-col gap-0.5 text-right">
            <span className="font-label text-label-md text-light-on-surface">
              Employee Signature / Thumbprint
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {employee.name} ({employee.code})
            </span>
          </div>
        </div>
        <div className="border-t border-light-outline pt-3 flex items-center justify-between text-[11px] text-light-on-surface-variant">
          <span>Bashir Agro Services · Staff Payroll Statement</span>
          <span>Developed by Code Envision Technologies</span>
        </div>
      </footer>
    </article>
  );
};
