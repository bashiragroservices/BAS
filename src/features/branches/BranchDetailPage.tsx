import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { branchService } from '@/services/branchService';
import { payrollService } from '@/services/payrollService';
import { BranchPayment, BranchTransfer, Employee } from '@/types/domain';
import { formatNumber, formatPKR, todayIsoDate } from '@/lib/formatters';
import { employeePartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { EditPaymentModal, EditablePayment } from '@/components/ui/EditPaymentModal';
import { Modal } from '@/components/ui/Modal';
import { PayrollCashPayoutModal, PayrollInKindModal } from '@/features/payroll/PayrollActionModals';
import { BranchPaymentModal } from './BranchPaymentModal';
import { BranchTransferModal } from './BranchTransferModal';

export const BranchDetailPage: React.FC = () => {
  const { code = '' } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'stock' | 'transfers' | 'khata' | 'staff'>('stock');
  const [selectedMonth, setSelectedMonth] = useState(() => todayIsoDate().slice(0, 7));

  // Modals
  const [transferModalMode, setTransferModalMode] = useState<'dispatch' | 'request' | null>(null);
  const [transferInitialProduct, setTransferInitialProduct] = useState<string | undefined>(undefined);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<EditablePayment | null>(null);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState<BranchPayment | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [deletePaymentErr, setDeletePaymentErr] = useState<string | null>(null);
  const [deleteTransferTarget, setDeleteTransferTarget] = useState<BranchTransfer | null>(null);
  const [deletingTransfer, setDeletingTransfer] = useState(false);
  const [deleteTransferErr, setDeleteTransferErr] = useState<string | null>(null);

  // Branch Staff Actions
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [empName, setEmpName] = useState('');
  const [empDesignation, setEmpDesignation] = useState('Branch Manager');
  const [empPhone, setEmpPhone] = useState('');
  const [empSalary, setEmpSalary] = useState('');
  const [empErr, setEmpErr] = useState<string | null>(null);
  const [savingEmp, setSavingEmp] = useState(false);
  const [payoutTarget, setPayoutTarget] = useState<Employee | null>(null);
  const [inKindTarget, setInKindTarget] = useState<Employee | null>(null);

  const { data: branch, isLoading } = useQuery({
    queryKey: ['branch', code],
    queryFn: () => branchService.getByCode(code),
    enabled: Boolean(code),
  });

  const { data: branchStock = [] } = useQuery({
    queryKey: ['branch-stock', code],
    queryFn: () => branchService.getBranchStock(code),
    enabled: Boolean(code),
  });

  const { data: transfers = [] } = useQuery({
    queryKey: ['branch-transfers', code],
    queryFn: () => branchService.listTransfers({ branchCode: code }),
    enabled: Boolean(code),
  });

  const { data: ledger = [] } = useQuery({
    queryKey: ['branch-ledger', code],
    queryFn: () => branchService.listLedger(code),
    enabled: Boolean(code),
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['branch-payments', code],
    queryFn: () => branchService.listPayments(code),
    enabled: Boolean(code),
  });

  const { data: staff = [] } = useQuery({
    queryKey: ['payroll-employees', selectedMonth, 'branch', code],
    queryFn: () => payrollService.listEmployees({ month: selectedMonth, branchCode: code }),
    enabled: Boolean(code),
  });

  const staffTotals = useMemo(() => {
    const agreed = staff.reduce((s, e) => s + e.agreedSalary, 0);
    const drawn = staff.reduce((s, e) => s + e.monthTotalDrawn, 0);
    const payable = staff.reduce((s, e) => s + Math.max(0, e.currentBalance), 0);
    return { agreed, drawn, payable };
  }, [staff]);

  if (isLoading) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center font-body text-body-md">
        Loading branch details...
      </div>
    );
  }

  if (!branch) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center">
        <p className="font-headline text-headline-md">Branch not found.</p>
        <Link to="/branches" className="mt-3 inline-block text-light-primary hover:underline">
          Back to Branches
        </Link>
      </div>
    );
  }

  const handleAddBranchStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingEmp) return;
    setEmpErr(null);
    const parsed = employeePartySchema.safeParse({
      name: empName,
      designation: empDesignation,
      branchCode: branch.code,
      phone: empPhone,
      agreedSalary: empSalary,
      openingBalanceType: 'payable',
      openingBalance: 0,
      status: 'Active',
    });
    if (!parsed.success) {
      setEmpErr(parsed.error.issues[0]?.message || 'Invalid employee details');
      return;
    }

    setSavingEmp(true);
    try {
      await payrollService.createEmployee({
        name: parsed.data.name,
        designation: parsed.data.designation,
        branchCode: branch.code,
        phone: parsed.data.phone,
        address: branch.address,
        agreedSalary: parsed.data.agreedSalary,
        openingBalanceType: 'payable',
        openingBalance: 0,
        status: 'Active',
      });
      await queryClient.invalidateQueries();
      setAddStaffOpen(false);
      setEmpName('');
      setEmpDesignation('Branch Manager');
      setEmpPhone('');
      setEmpSalary('');
      showToast(`Added ${parsed.data.name} to ${branch.name}`, 'success');
    } catch (err) {
      setEmpErr(err instanceof Error ? err.message : 'Unable to add branch staff');
    } finally {
      setSavingEmp(false);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/branches"
          className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Back to Branches</span>
        </Link>
      </div>

      {/* Header Card */}
      <section className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-headline-md flex items-center justify-center shrink-0">
            {branch.initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-display-md text-light-on-surface">{branch.name}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-light-surface-variant border border-light-outline font-label text-label-sm">
                {branch.code}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  branch.status === 'Active'
                    ? 'bg-secondary-95 text-light-on-secondary-container'
                    : 'bg-error-95 text-error-30'
                }`}
              >
                {branch.status}
              </span>
            </div>
            <p className="font-label text-label-md text-light-on-surface flex items-center gap-1 mt-1">
              <span className="material-symbols-outlined text-[15px] text-light-primary">
                location_on
              </span>
              <span>{branch.address || 'No location specified'}</span>
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Manager: <strong className="text-light-on-surface">{branch.managerName || '—'}</strong> ·{' '}
              {branch.phone || 'No phone'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTransferInitialProduct(undefined);
              setTransferModalMode('request');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-tertiary-95 border border-harvest-amber/50 text-light-on-tertiary-container font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">swap_horiz</span>
            <span>Request Stock Back</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTransferInitialProduct(undefined);
              setTransferModalMode('dispatch');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">local_shipping</span>
            <span>Supply Stock</span>
          </button>
          <button
            type="button"
            onClick={() => setPaymentModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-secondary-95 border border-agriculture-green/40 text-light-on-secondary-container font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">payments</span>
            <span>Receive Amount</span>
          </button>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article
          className={`bg-light-surface border rounded-md p-4 ${
            branch.currentBalance < 0
              ? 'border-error/50'
              : branch.currentBalance > 0
                ? 'border-agriculture-green/50'
                : 'border-light-outline'
          }`}
        >
          <span className="font-label text-label-md text-light-on-surface-variant">
            {branch.currentBalance < 0 ? 'Branch Advance Credit' : 'Receivable from Branch'}
          </span>
          <p
            className={`font-metric text-metric-lg tabular-nums mt-1 ${
              branch.currentBalance < 0
                ? 'text-error-30'
                : branch.currentBalance > 0
                  ? 'text-agriculture-green'
                  : 'text-light-on-surface'
            }`}
          >
            {formatPKR(Math.abs(branch.currentBalance))}
          </p>
        </article>
        <article className="bg-light-surface border border-light-outline rounded-md p-4">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Stock Held at Branch
          </span>
          <p className="font-metric text-metric-lg text-light-primary tabular-nums mt-1">
            {formatPKR(branch.stockTotalValue)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {branch.stockItemsCount} items · {formatNumber(branch.stockTotalQty)} total qty
          </span>
        </article>
        <article className="bg-light-surface border border-light-outline rounded-md p-4">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Pending Stock Requests
          </span>
          <p className="font-metric text-metric-lg text-light-on-surface tabular-nums mt-1">
            {branch.pendingRequestsCount}
          </p>
        </article>
        <article className="bg-light-surface border border-light-outline rounded-md p-4">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Branch Staff &amp; Salaries ({selectedMonth})
          </span>
          <p className="font-metric text-metric-lg text-light-on-surface tabular-nums mt-1">
            {formatPKR(staffTotals.drawn)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {staff.length} staff · Agreed {formatPKR(staffTotals.agreed)}
          </span>
        </article>
      </section>

      {/* Tabs */}
      <div
        role="tablist"
        className="flex flex-wrap bg-light-surface border border-light-outline rounded-md p-1.5 gap-1 self-start"
      >
        {(
          [
            { id: 'stock', label: `Branch Stock (${branchStock.length})` },
            { id: 'transfers', label: `Dispatches & Requests (${transfers.length})` },
            { id: 'khata', label: `Khata & Remittances (${ledger.length})` },
            { id: 'staff', label: `Managers & Staff Salaries (${staff.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded font-label text-label-md cursor-pointer ${
              tab === t.id
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-variant'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Branch Stock */}
      {tab === 'stock' && (
        <section className="bg-light-surface border border-light-outline rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Product
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Category
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Branch Stock
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Avg Unit Rate
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Stock Value
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {branchStock.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      No stock dispatched to this branch yet.
                    </td>
                  </tr>
                ) : (
                  branchStock.map((item) => (
                    <tr key={item.id} className="hover:bg-light-surface-variant/50">
                      <td className="px-4 py-3">
                        <span className="font-label text-label-lg text-light-on-surface">
                          {item.productName}
                        </span>
                        <span className="block font-body text-body-sm text-light-on-surface-variant">
                          {item.productCode} · {item.packing}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-body text-body-sm text-light-on-surface-variant">
                        {item.category}
                      </td>
                      <td className="px-4 py-3 text-right font-headline text-label-lg tabular-nums">
                        {formatNumber(item.availableQty)} {item.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-body text-body-sm tabular-nums">
                        {formatPKR(item.avgUnitRate)}
                      </td>
                      <td className="px-4 py-3 text-right font-label text-label-md text-light-primary tabular-nums">
                        {formatPKR(item.stockValue)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {item.availableQty > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setTransferInitialProduct(item.productCode);
                              setTransferModalMode('request');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-tertiary-95 border border-harvest-amber/40 text-light-on-tertiary-container font-label text-label-sm cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">swap_horiz</span>
                            <span>Pull to Main Store</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: Transfers & Requests */}
      {tab === 'transfers' && (
        <section className="bg-light-surface border border-light-outline rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Ref #
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Date
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Direction
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Items
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Total
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {transfers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      No dispatches or stock requests recorded for this branch.
                    </td>
                  </tr>
                ) : (
                  transfers.map((tr) => (
                    <tr key={tr.transferNo} className="hover:bg-light-surface-variant/50">
                      <td className="px-4 py-3 font-headline text-label-lg text-light-primary whitespace-nowrap">
                        {tr.transferNo}
                      </td>
                      <td className="px-4 py-3 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {tr.date}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                            tr.direction === 'dispatch'
                              ? 'bg-primary-95 text-light-on-primary-container'
                              : 'bg-tertiary-95 text-light-on-tertiary-container'
                          }`}
                        >
                          {tr.direction === 'dispatch' ? 'Supplied to Branch' : 'Pulled to Main Store'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-body text-body-sm text-light-on-surface">
                        {tr.items.map((i) => `${i.qty} ${i.unit} ${i.productName}`).join(', ')}
                      </td>
                      <td className="px-4 py-3 text-right font-label text-label-md tabular-nums whitespace-nowrap">
                        {formatPKR(tr.totalAmount)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{tr.status}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {tr.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await branchService.fulfillTransfer(tr.transferNo);
                                await queryClient.invalidateQueries();
                                showToast(`Fulfilled ${tr.transferNo}`, 'success');
                              }}
                              className="px-2 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                            >
                              Fulfill
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTransferErr(null);
                              setDeleteTransferTarget(tr);
                            }}
                            aria-label={`Delete ${tr.transferNo}`}
                            className="p-1.5 rounded text-light-on-surface-variant hover:text-error-30 hover:bg-error-95 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: Khata & Remittances */}
      {tab === 'khata' && (
        <div className="flex flex-col gap-5">
          <section className="bg-light-surface border border-light-outline rounded-md overflow-hidden">
            <header className="px-5 py-3.5 border-b border-light-outline flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Branch Financial Khata Ledger
              </h2>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Debit (+) = Stock Supplied · Credit (−) = Cash Received / Stock Returned
              </span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-variant border-b border-light-outline">
                  <tr>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                      Date
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                      Reference
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                      Type
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                      Description
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Debit (+)
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Credit (−)
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline">
                  {ledger.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-6 py-8 text-center font-body text-body-md text-light-on-surface-variant"
                      >
                        No Khata entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    ledger.map((row) => (
                      <tr key={row.id} className="hover:bg-light-surface-variant/50">
                        <td className="px-4 py-3 font-body text-body-sm whitespace-nowrap">
                          {row.date}
                        </td>
                        <td className="px-4 py-3 font-label text-label-md text-light-primary whitespace-nowrap">
                          {row.reference}
                        </td>
                        <td className="px-4 py-3 font-label text-label-sm whitespace-nowrap">
                          {row.type}
                        </td>
                        <td className="px-4 py-3 font-body text-body-sm">{row.description}</td>
                        <td className="px-4 py-3 text-right font-label text-label-md text-tertiary-40 tabular-nums whitespace-nowrap">
                          {row.debit > 0 ? formatPKR(row.debit) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-label text-label-md text-agriculture-green tabular-nums whitespace-nowrap">
                          {row.credit > 0 ? formatPKR(row.credit) : '—'}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-headline text-label-lg tabular-nums whitespace-nowrap ${
                            row.runningBalance < 0
                              ? 'text-error-30'
                              : row.runningBalance > 0
                                ? 'text-agriculture-green'
                                : 'text-light-on-surface'
                          }`}
                        >
                          {row.runningBalance < 0
                            ? `${formatPKR(Math.abs(row.runningBalance))} Adv.`
                            : formatPKR(row.runningBalance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-light-surface border border-light-outline rounded-md overflow-hidden">
            <header className="px-5 py-3.5 border-b border-light-outline flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Remittances Received ({payments.length})
              </h2>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
              >
                + Record Amount Received
              </button>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-variant border-b border-light-outline">
                  <tr>
                    <th className="px-4 py-3 font-label text-label-md">Receipt #</th>
                    <th className="px-4 py-3 font-label text-label-md">Date</th>
                    <th className="px-4 py-3 font-label text-label-md">Method</th>
                    <th className="px-4 py-3 font-label text-label-md">Reference</th>
                    <th className="px-4 py-3 text-right font-label text-label-md">Amount</th>
                    <th className="px-4 py-3 text-right font-label text-label-md">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline">
                  {payments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-6 py-8 text-center font-body text-body-sm text-light-on-surface-variant"
                      >
                        No remittances recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-label text-label-md text-light-primary">
                          {p.id}
                        </td>
                        <td className="px-4 py-3 font-body text-body-sm">{p.date}</td>
                        <td className="px-4 py-3 font-body text-body-sm">{p.method}</td>
                        <td className="px-4 py-3 font-body text-body-sm">{p.reference}</td>
                        <td className="px-4 py-3 text-right font-headline text-label-lg text-agriculture-green tabular-nums">
                          {formatPKR(p.amount)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingPayment({
                                  id: p.id,
                                  date: p.isoDate,
                                  amount: p.amount,
                                  method: p.method,
                                  reference: p.reference,
                                  notes: p.notes,
                                })
                              }
                              aria-label={`Edit ${p.id}`}
                              className="p-1.5 rounded text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]">edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletePaymentErr(null);
                                setDeletePaymentTarget(p);
                              }}
                              aria-label={`Delete ${p.id}`}
                              className="p-1.5 rounded text-light-on-surface-variant hover:text-error-30 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Tab 4: Branch Managers & Staff Salaries */}
      {tab === 'staff' && (
        <section className="bg-light-surface border border-light-outline rounded-md overflow-hidden">
          <header className="px-5 py-4 border-b border-light-outline flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Branch Managers &amp; Staff Salaries ({selectedMonth})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Synced directly with Staff Payroll — pay cash or issue goods as advance/salary.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="month"
                aria-label="Salary month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm"
              />
              <button
                type="button"
                onClick={() => setAddStaffOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                <span>Add Branch Manager / Staff</span>
              </button>
            </div>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md">Employee</th>
                  <th className="px-4 py-3 font-label text-label-md">Role</th>
                  <th className="px-4 py-3 text-right font-label text-label-md">Agreed Salary</th>
                  <th className="px-4 py-3 text-right font-label text-label-md">
                    Drawn ({selectedMonth})
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md">Net Standing</th>
                  <th className="px-4 py-3 text-right font-label text-label-md">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {staff.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      No managers or employees assigned to {branch.name} yet.
                    </td>
                  </tr>
                ) : (
                  staff.map((emp) => (
                    <tr key={emp.code} className="hover:bg-light-surface-variant/50">
                      <td
                        onClick={() => navigate(`/payroll/${emp.code}`)}
                        className="px-4 py-3 cursor-pointer"
                      >
                        <span className="font-label text-label-lg text-light-primary hover:underline">
                          {emp.name}
                        </span>
                        <span className="block font-body text-body-sm text-light-on-surface-variant">
                          {emp.address || branch.address || 'No location'} · {emp.code} · {emp.phone || 'No phone'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-body text-body-sm">{emp.designation}</td>
                      <td className="px-4 py-3 text-right font-label text-label-md tabular-nums">
                        {formatPKR(emp.agreedSalary)}
                      </td>
                      <td className="px-4 py-3 text-right font-label text-label-md tabular-nums">
                        {formatPKR(emp.monthTotalDrawn)}
                        {emp.monthExceededBy > 0 && (
                          <span className="block font-body text-[11px] text-error-30">
                            +{formatPKR(emp.monthExceededBy)} over
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-headline text-label-lg tabular-nums ${
                          emp.currentBalance < 0
                            ? 'text-agriculture-green'
                            : emp.currentBalance > 0
                              ? 'text-error-30'
                              : 'text-light-on-surface-variant'
                        }`}
                      >
                        {emp.currentBalance < 0
                          ? `${formatPKR(Math.abs(emp.currentBalance))} Overdrawn`
                          : `${formatPKR(emp.currentBalance)} Payable`}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPayoutTarget(emp)}
                            className="px-2.5 py-1 rounded bg-light-surface border border-light-outline hover:border-light-primary font-label text-label-sm cursor-pointer"
                          >
                            Pay Cash
                          </button>
                          <button
                            type="button"
                            onClick={() => setInKindTarget(emp)}
                            className="px-2.5 py-1 rounded bg-tertiary-95 border border-harvest-amber/40 text-light-on-tertiary-container font-label text-label-sm cursor-pointer"
                          >
                            Give Goods
                          </button>
                          <Link
                            to={`/payroll/${emp.code}`}
                            className="px-2.5 py-1 rounded bg-primary-95 text-light-primary font-label text-label-sm"
                          >
                            Ledger
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Add Branch Staff Modal */}
      <Modal
        open={addStaffOpen}
        onClose={() => setAddStaffOpen(false)}
        title={`Add Staff / Manager to ${branch.name}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddBranchStaff} className="flex flex-col gap-4" noValidate>
          {empErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {empErr}
            </div>
          )}
          <div>
            <label className="block font-label text-label-lg mb-1">
              Employee / Manager Name <span className="text-error-30">*</span>
            </label>
            <input
              type="text"
              required
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              placeholder="e.g. Tariq Mehmood"
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg mb-1">Role / Designation</label>
              <input
                type="text"
                required
                value={empDesignation}
                onChange={(e) => setEmpDesignation(e.target.value)}
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg mb-1">Phone (Optional)</label>
              <input
                type="tel"
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md"
              />
            </div>
          </div>
          <div>
            <label className="block font-label text-label-lg mb-1">
              Monthly Agreed Salary (PKR) <span className="text-error-30">*</span>
            </label>
            <input
              type="number"
              min={0}
              required
              value={empSalary}
              onChange={(e) => setEmpSalary(e.target.value)}
              placeholder="e.g. 45000"
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md tabular-nums"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddStaffOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEmp}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {savingEmp ? 'Saving...' : 'Save Staff'}
            </button>
          </div>
        </form>
      </Modal>

      {transferModalMode && (
        <BranchTransferModal
          open={Boolean(transferModalMode)}
          onClose={() => setTransferModalMode(null)}
          mode={transferModalMode}
          initialBranchCode={branch.code}
          initialProductCode={transferInitialProduct}
        />
      )}

      <BranchPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        initialBranchCode={branch.code}
      />

      <EditPaymentModal
        open={Boolean(editingPayment)}
        onClose={() => setEditingPayment(null)}
        title={`Edit Branch Remittance ${editingPayment?.id ?? ''}`}
        payment={editingPayment}
        onSave={async (payload) => {
          if (!editingPayment) return;
          await branchService.updatePayment(branch.code, editingPayment.id, payload);
          await queryClient.invalidateQueries();
          showToast('Branch remittance updated', 'success');
        }}
      />

      <ConfirmDeleteModal
        open={Boolean(deletePaymentTarget)}
        onClose={() => {
          setDeletePaymentTarget(null);
          setDeletePaymentErr(null);
        }}
        onConfirm={async () => {
          if (!deletePaymentTarget) return;
          setDeletingPayment(true);
          setDeletePaymentErr(null);
          try {
            await branchService.deletePayment(branch.code, deletePaymentTarget.id);
            await queryClient.invalidateQueries();
            setDeletePaymentTarget(null);
            showToast('Payment deleted and branch Khata updated', 'success');
          } catch (err) {
            setDeletePaymentErr(err instanceof Error ? err.message : 'Unable to delete payment');
          } finally {
            setDeletingPayment(false);
          }
        }}
        loading={deletingPayment}
        error={deletePaymentErr}
        title={`Delete Payment ${deletePaymentTarget?.id ?? ''}`}
        description="Deleting this remittance will restore the corresponding receivable on this branch's Khata."
      />

      <ConfirmDeleteModal
        open={Boolean(deleteTransferTarget)}
        onClose={() => {
          setDeleteTransferTarget(null);
          setDeleteTransferErr(null);
        }}
        onConfirm={async () => {
          if (!deleteTransferTarget) return;
          setDeletingTransfer(true);
          setDeleteTransferErr(null);
          try {
            await branchService.deleteTransfer(deleteTransferTarget.transferNo);
            await queryClient.invalidateQueries();
            setDeleteTransferTarget(null);
            showToast(`Deleted ${deleteTransferTarget.transferNo}`, 'success');
          } catch (err) {
            setDeleteTransferErr(
              err instanceof Error ? err.message : 'Unable to delete transfer',
            );
          } finally {
            setDeletingTransfer(false);
          }
        }}
        loading={deletingTransfer}
        error={deleteTransferErr}
        title={`Delete ${deleteTransferTarget?.transferNo ?? ''}`}
        description="Reverses Main Store stock, Branch inventory, and Branch Khata entry for this transfer."
      />

      <PayrollCashPayoutModal
        onClose={() => setPayoutTarget(null)}
        employee={payoutTarget}
        defaultMonth={selectedMonth}
      />

      <PayrollInKindModal
        onClose={() => setInKindTarget(null)}
        employee={inKindTarget}
        defaultMonth={selectedMonth}
      />
    </>
  );
};
