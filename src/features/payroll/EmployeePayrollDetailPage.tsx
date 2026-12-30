import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { payrollService } from '@/services/payrollService';
import { branchService } from '@/services/branchService';
import { PageSizeOption, PaymentMethod, PayrollEntry } from '@/types/domain';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { employeePartySchema } from '@/lib/validators';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { PrintPreviewModal } from '@/components/print/PrintPreviewModal';
import { A4PayrollStatement } from '@/components/print/A4PayrollStatement';
import { PayrollCashPayoutModal, PayrollInKindModal } from './PayrollActionModals';

export const EmployeePayrollDetailPage: React.FC = () => {
  const { code = '' } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();

  const [selectedMonth, setSelectedMonth] = useState(() => todayIsoDate().slice(0, 7));
  const [ledgerMonthScope, setLedgerMonthScope] = useState<'month' | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [refSearch, setRefSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  // Action Modals
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [inKindOpen, setInKindOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  // Post Month Salary Modal
  const [postMonthOpen, setPostMonthOpen] = useState(false);
  const [postBaseAmt, setPostBaseAmt] = useState('');
  const [postBonusAmt, setPostBonusAmt] = useState('0');
  const [postDedAmt, setPostDedAmt] = useState('0');
  const [postDate, setPostDate] = useState(() => todayIsoDate());
  const [postNotes, setPostNotes] = useState('');
  const [postErr, setPostErr] = useState<string | null>(null);
  const [postingSalary, setPostingSalary] = useState(false);

  // Bonus / Deduction Modal
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjType, setAdjType] = useState<'Bonus' | 'Deduction'>('Bonus');
  const [adjAmt, setAdjAmt] = useState('');
  const [adjDate, setAdjDate] = useState(() => todayIsoDate());
  const [adjDesc, setAdjDesc] = useState('');
  const [adjNotes, setAdjNotes] = useState('');
  const [adjErr, setAdjErr] = useState<string | null>(null);
  const [savingAdj, setSavingAdj] = useState(false);

  // Edit Employee Modal
  const [editEmpOpen, setEditEmpOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesig, setEditDesig] = useState('');
  const [editBranchCode, setEditBranchCode] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCnic, setEditCnic] = useState('');
  const [editAddr, setEditAddr] = useState('');
  const [editJoining, setEditJoining] = useState('');
  const [editAgreed, setEditAgreed] = useState('0');
  const [editOpenType, setEditOpenType] = useState<'payable' | 'advance'>('payable');
  const [editOpenAmt, setEditOpenAmt] = useState('0');
  const [editStatus, setEditStatus] = useState<'Active' | 'Inactive'>('Active');
  const [editNotes, setEditNotes] = useState('');
  const [editEmpErr, setEditEmpErr] = useState<string | null>(null);

  // Delete Employee
  const [deleteEmpOpen, setDeleteEmpOpen] = useState(false);
  const [deletingEmp, setDeletingEmp] = useState(false);
  const [deleteEmpErr, setDeleteEmpErr] = useState<string | null>(null);

  // Edit / Delete Entry
  const [editingEntry, setEditingEntry] = useState<PayrollEntry | null>(null);
  const [entryAmt, setEntryAmt] = useState('');
  const [entryDate, setEntryDate] = useState('');
  const [entryMonth, setEntryMonth] = useState('');
  const [entryMethod, setEntryMethod] = useState<PaymentMethod>('Cash');
  const [entryRef, setEntryRef] = useState('');
  const [entryDesc, setEntryDesc] = useState('');
  const [entryNotes, setEntryNotes] = useState('');
  const [entryErr, setEntryErr] = useState<string | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  const [deleteEntryTarget, setDeleteEntryTarget] = useState<PayrollEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState(false);
  const [deleteEntryErr, setDeleteEntryErr] = useState<string | null>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onOut = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('click', onOut);
    return () => document.removeEventListener('click', onOut);
  }, [moreOpen]);

  const { data: employee, isLoading: loadingEmp } = useQuery({
    queryKey: ['payroll-employee', code, selectedMonth],
    queryFn: () => payrollService.getEmployee(code, selectedMonth),
    enabled: Boolean(code),
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.list(),
  });

  useEffect(() => {
    setPage(1);
  }, [code, ledgerMonthScope, selectedMonth, typeFilter, refSearch]);

  const { data: ledgerPage } = useQuery({
    queryKey: [
      'payroll-ledger',
      'paginated',
      code,
      page,
      pageSize,
      ledgerMonthScope,
      selectedMonth,
      typeFilter,
      refSearch,
    ],
    queryFn: () =>
      payrollService.listLedgerPaginated(code, {
        page,
        limit: pageSize,
        month: ledgerMonthScope === 'month' ? selectedMonth : undefined,
        type: typeFilter,
        search: refSearch,
      }),
    enabled: Boolean(code),
    placeholderData: keepPreviousData,
  });

  const { data: entries = [] } = useQuery({
    queryKey: ['payroll-ledger', code],
    queryFn: () => payrollService.listLedger(code),
    enabled: Boolean(code) && printOpen,
  });

  const filteredEntries = useMemo(() => {
    const q = refSearch.trim().toLowerCase();
    return entries.filter((entry) => {
      const okMonth = ledgerMonthScope === 'all' || entry.salaryMonth === selectedMonth;
      const okType = typeFilter === 'all' || entry.type === typeFilter;
      const okQ =
        !q ||
        entry.entryNo.toLowerCase().includes(q) ||
        entry.reference.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        (entry.itemName || '').toLowerCase().includes(q);
      return okMonth && okType && okQ;
    });
  }, [entries, ledgerMonthScope, selectedMonth, typeFilter, refSearch]);

  const pagedEntries = ledgerPage?.items ?? [];
  const totalLedgerEntries = ledgerPage?.total ?? 0;

  if (loadingEmp) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center font-body text-body-md text-light-on-surface-variant">
        Loading employee salary ledger...
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center">
        <p className="font-headline text-headline-md">Employee not found.</p>
        <Link to="/payroll" className="mt-3 inline-block text-light-primary hover:underline">
          Back to Staff Payroll
        </Link>
      </div>
    );
  }

  const pctDrawn =
    employee.agreedSalary > 0
      ? Math.round((employee.monthTotalDrawn / employee.agreedSalary) * 100)
      : employee.monthTotalDrawn > 0
        ? 100
        : 0;
  const barWidthPct = Math.min(100, pctDrawn);
  const monthRemaining = Math.max(0, employee.agreedSalary - employee.monthTotalDrawn);

  const openPostSalary = () => {
    setPostBaseAmt(String(employee.agreedSalary));
    setPostBonusAmt('0');
    setPostDedAmt('0');
    setPostDate(todayIsoDate());
    setPostNotes('');
    setPostErr(null);
    setPostMonthOpen(true);
  };

  const openEditEmployee = () => {
    setEditName(employee.name);
    setEditDesig(employee.designation);
    setEditBranchCode(employee.branchCode || '');
    setEditPhone(employee.phone);
    setEditCnic(employee.cnic || '');
    setEditAddr(employee.address || '');
    setEditJoining(employee.isoJoiningDate);
    setEditAgreed(String(employee.agreedSalary));
    setEditOpenType(employee.openingBalance < 0 ? 'advance' : 'payable');
    setEditOpenAmt(String(Math.abs(employee.openingBalance)));
    setEditStatus(employee.status);
    setEditNotes(employee.notes || '');
    setEditEmpErr(null);
    setMoreOpen(false);
    setEditEmpOpen(true);
  };

  const openEditEntry = (entry: PayrollEntry) => {
    setEditingEntry(entry);
    setEntryAmt(String(entry.credit > 0 ? entry.credit : entry.debit));
    setEntryDate(entry.isoDate);
    setEntryMonth(entry.salaryMonth);
    setEntryMethod((entry.paymentMethod as PaymentMethod) || 'Cash');
    setEntryRef(entry.reference);
    setEntryDesc(entry.description);
    setEntryNotes(entry.notes || '');
    setEntryErr(null);
  };

  const handlePostMonthSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostErr(null);
    setPostingSalary(true);
    try {
      await payrollService.postMonthlySalaries({
        salaryMonth: selectedMonth,
        date: postDate,
        items: [
          {
            employeeCode: employee.code,
            amount: Math.max(0, Number(postBaseAmt) || 0),
            bonus: Math.max(0, Number(postBonusAmt) || 0),
            deduction: Math.max(0, Number(postDedAmt) || 0),
            notes: postNotes.trim() || undefined,
          },
        ],
      });
      await queryClient.invalidateQueries();
      setPostMonthOpen(false);
      showToast(`Posted ${selectedMonth} salary for ${employee.name}!`, 'success');
    } catch (err) {
      setPostErr(err instanceof Error ? err.message : 'Unable to post monthly salary');
    } finally {
      setPostingSalary(false);
    }
  };

  const handleRecordAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjErr(null);
    const amt = Math.max(0, Number(adjAmt) || 0);
    if (amt <= 0) {
      setAdjErr('Enter an amount greater than zero.');
      return;
    }
    if (adjDesc.trim().length < 2) {
      setAdjErr('Enter a reason / description.');
      return;
    }
    setSavingAdj(true);
    try {
      await payrollService.recordAdjustment(employee.code, {
        type: adjType,
        amount: amt,
        date: adjDate,
        salaryMonth: adjDate.slice(0, 7),
        description: adjDesc.trim(),
        notes: adjNotes.trim() || undefined,
      });
      await queryClient.invalidateQueries();
      setAdjOpen(false);
      setAdjAmt('');
      setAdjDesc('');
      setAdjNotes('');
      showToast(`${adjType} recorded for ${employee.name}!`, 'success');
    } catch (err) {
      setAdjErr(err instanceof Error ? err.message : 'Unable to record adjustment');
    } finally {
      setSavingAdj(false);
    }
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditEmpErr(null);
    const parsed = employeePartySchema.safeParse({
      name: editName,
      designation: editDesig,
      branchCode: editBranchCode,
      phone: editPhone,
      cnic: editCnic,
      address: editAddr,
      agreedSalary: editAgreed,
      openingBalanceType: editOpenType,
      openingBalance: editOpenAmt,
      status: editStatus,
      notes: editNotes,
    });
    if (!parsed.success) {
      setEditEmpErr(parsed.error.issues[0]?.message || 'Invalid employee details');
      return;
    }
    try {
      await payrollService.updateEmployee(employee.code, {
        name: parsed.data.name,
        designation: parsed.data.designation,
        branchCode: parsed.data.branchCode || null,
        phone: parsed.data.phone,
        cnic: parsed.data.cnic || undefined,
        address: parsed.data.address,
        joiningDate: editJoining || undefined,
        agreedSalary: parsed.data.agreedSalary,
        openingBalanceType: parsed.data.openingBalanceType,
        openingBalance: parsed.data.openingBalance,
        status: parsed.data.status,
        notes: parsed.data.notes || undefined,
      });
      await queryClient.invalidateQueries();
      setEditEmpOpen(false);
      showToast('Employee profile updated!', 'success');
    } catch (err) {
      setEditEmpErr(err instanceof Error ? err.message : 'Unable to update employee');
    }
  };

  const handleToggleStatus = async () => {
    setMoreOpen(false);
    try {
      const updated = await payrollService.toggleEmployeeStatus(employee.code);
      await queryClient.invalidateQueries();
      showToast(`${updated.name} marked ${updated.status}`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update status', 'error');
    }
  };

  const handleDeleteEmployee = async () => {
    setDeletingEmp(true);
    setDeleteEmpErr(null);
    try {
      await payrollService.deleteEmployee(employee.code);
      await queryClient.invalidateQueries();
      showToast(`Deleted employee ${employee.name}`, 'success');
      navigate('/payroll');
    } catch (err) {
      setDeleteEmpErr(err instanceof Error ? err.message : 'Unable to delete employee');
    } finally {
      setDeletingEmp(false);
    }
  };

  const handleSaveEntryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setEntryErr(null);
    const amt = Math.max(0, Number(entryAmt) || 0);
    setSavingEntry(true);
    try {
      await payrollService.updateEntry(editingEntry.entryNo, {
        amount: amt,
        date: entryDate,
        salaryMonth: entryMonth,
        method: editingEntry.type === 'Cash Payout' ? entryMethod : undefined,
        reference: entryRef.trim(),
        description: entryDesc.trim() || undefined,
        notes: entryNotes.trim() || undefined,
      });
      await queryClient.invalidateQueries();
      setEditingEntry(null);
      showToast('Payroll entry updated and balances recalculated!', 'success');
    } catch (err) {
      setEntryErr(err instanceof Error ? err.message : 'Unable to update payroll entry');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleConfirmDeleteEntry = async () => {
    if (!deleteEntryTarget) return;
    setDeletingEntry(true);
    setDeleteEntryErr(null);
    try {
      await payrollService.deleteEntry(deleteEntryTarget.entryNo);
      await queryClient.invalidateQueries();
      showToast(
        deleteEntryTarget.type === 'In-Kind Goods' &&
          (deleteEntryTarget.inKindSource === 'aarat' ||
            deleteEntryTarget.inKindSource === 'store')
          ? 'Entry deleted and stock restored!'
          : 'Payroll entry deleted!',
        'success',
      );
      setDeleteEntryTarget(null);
    } catch (err) {
      setDeleteEntryErr(err instanceof Error ? err.message : 'Unable to delete entry');
    } finally {
      setDeletingEntry(false);
    }
  };

  return (
    <>
      {/* Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link
          to="/payroll"
          className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Back to Staff Payroll</span>
        </Link>
        <div className="flex items-center gap-2">
          <label htmlFor="detail-month-picker" className="font-label text-label-md text-light-on-surface-variant">
            Tracking Month:
          </label>
          <input
            id="detail-month-picker"
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              if (e.target.value) setSelectedMonth(e.target.value);
            }}
            className="px-3 py-1.5 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-on-surface"
          />
        </div>
      </div>

      {/* Employee Header Card */}
      <section
        aria-label="Employee Account Header"
        className="bg-light-surface border border-light-outline rounded-md p-4 sm:p-6 flex flex-col gap-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-12 h-12 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-headline-md flex items-center justify-center shrink-0">
              {employee.initials}
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-headline text-headline-lg text-light-on-surface">
                  {employee.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
                  {employee.designation}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${
                    employee.status === 'Active'
                      ? 'bg-secondary-95 text-light-on-secondary-container'
                      : 'bg-light-surface-variant border border-light-outline text-light-on-surface-variant'
                  }`}
                >
                  {employee.status}
                </span>
              </div>
              <p className="font-label text-label-md text-light-on-surface flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px] text-light-primary">
                  location_on
                </span>
                <span>{employee.address || 'No location specified'}</span>
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {employee.code} · {employee.phone || 'No phone'} ·{' '}
                {employee.branchCode ? (
                  <Link
                    to={`/branches/${employee.branchCode}`}
                    className="text-light-primary hover:underline font-label"
                  >
                    {employee.branchName || employee.branchCode}
                  </Link>
                ) : (
                  'Head Office'
                )}{' '}
                · Agreed Salary:{' '}
                <strong className="text-light-on-surface">{formatPKR(employee.agreedSalary)}/mo</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 relative no-print">
            {employee.status === 'Active' && (
              <>
                <button
                  type="button"
                  onClick={() => setPayoutOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">payments</span>
                  <span>Pay Cash / Advance</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInKindOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-light-surface border border-light-primary text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">grain</span>
                  <span>Give Wheat / Rice / Item</span>
                </button>
                {!employee.hasPostedMonthSalary && (
                  <button
                    type="button"
                    onClick={openPostSalary}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-secondary-95 border border-agriculture-green/40 text-light-on-secondary-container hover:bg-secondary-90 font-label text-label-md cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">event_available</span>
                    <span>Post {selectedMonth} Salary</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-md cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              <span>Print</span>
            </button>

            <div ref={moreRef} className="relative">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-md cursor-pointer"
              >
                <span>More</span>
                <span className="material-symbols-outlined text-[18px]">expand_more</span>
              </button>
              {moreOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-light-surface border border-light-outline rounded-md shadow-md z-30 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setAdjType('Bonus');
                      setAdjAmt('');
                      setAdjDesc('');
                      setAdjNotes('');
                      setAdjErr(null);
                      setAdjOpen(true);
                    }}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">add_circle</span>
                    <span>Add Bonus / Deduction</span>
                  </button>
                  <button
                    type="button"
                    onClick={openEditEmployee}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">edit</span>
                    <span>Edit Employee Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleStatus}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">sync</span>
                    <span>{employee.status === 'Active' ? 'Mark Inactive' : 'Mark Active'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setDeleteEmpErr(null);
                      setDeleteEmpOpen(true);
                    }}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-error-30 hover:bg-error-95 flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                    <span>Delete Employee</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Monthly Salary Progress Bar */}
        <div className="pt-4 border-t border-light-outline flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm">
            <span className="font-label text-label-md text-light-on-surface">
              {selectedMonth} Salary Draw Progress: {pctDrawn}% of Agreed{' '}
              {formatPKR(employee.agreedSalary)}
            </span>
            {employee.monthExceededBy > 0 ? (
              <span className="px-2.5 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-md tabular-nums">
                Exceeded by {formatPKR(employee.monthExceededBy)}
              </span>
            ) : (
              <span className="font-label text-label-md text-light-on-secondary-container tabular-nums">
                Remaining in Agreed Salary: {formatPKR(monthRemaining)}
              </span>
            )}
          </div>
          <div className="h-2.5 w-full rounded-full bg-light-surface-variant overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                employee.monthExceededBy > 0
                  ? 'bg-error'
                  : pctDrawn >= 85
                    ? 'bg-harvest-amber'
                    : 'bg-agriculture-green'
              }`}
              style={{ width: `${barWidthPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* 4 Summary KPIs */}
      <section
        aria-label="Employee Salary Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Cash Drawn ({selectedMonth})
          </span>
          <div>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(employee.monthCashDrawn)}
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Cash, Bank &amp; Wallet advances
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Wheat / Rice / Goods ({selectedMonth})
          </span>
          <div>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(employee.monthGoodsDrawn)}
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              In-kind items deducted from stock
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Salary Accrued ({selectedMonth})
          </span>
          <div>
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatPKR(employee.monthSalaryPosted + employee.monthBonus)}
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {employee.hasPostedMonthSalary
                ? 'Monthly salary posted to Khata'
                : 'Not yet posted for this month'}
            </p>
          </div>
        </article>

        <article
          className={`h-full bg-light-surface border rounded-md p-4 flex flex-col justify-between gap-2 ${
            employee.currentBalance < 0
              ? 'border-agriculture-green/50'
              : employee.currentBalance > 0
                ? 'border-error/50'
                : 'border-light-outline'
          }`}
        >
          <span className="font-label text-label-md text-light-on-surface">
            {employee.currentBalance < 0 ? 'Excess / Overdrawn Advance' : 'Net Salary Payable'}
          </span>
          <div>
            <span
              className={`font-metric text-metric-lg tabular-nums ${
                employee.currentBalance < 0
                  ? 'text-agriculture-green'
                  : employee.currentBalance > 0
                    ? 'text-error-30'
                    : 'text-light-on-surface'
              }`}
            >
              {employee.currentBalance < 0
                ? `${formatPKR(Math.abs(employee.currentBalance))} Adv.`
                : formatPKR(employee.currentBalance)}
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {employee.currentBalance < 0
                ? 'Carries forward against future salary'
                : 'Remaining owed to employee'}
            </p>
          </div>
        </article>
      </section>

      {/* Ledger Filters & Table */}
      <section
        aria-label="Salary Khata Ledger"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="p-4 border-b border-light-outline flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Scope by month"
              value={ledgerMonthScope}
              onChange={(e) => {
                setLedgerMonthScope(e.target.value as 'month' | 'all');
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            >
              <option value="all">All Months (Running Khata)</option>
              <option value="month">Only {selectedMonth}</option>
            </select>

            <select
              aria-label="Filter by entry type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            >
              <option value="all">All Entry Types</option>
              <option value="Cash Payout">Cash / Bank Payouts</option>
              <option value="In-Kind Goods">Wheat / Rice / Goods</option>
              <option value="Salary">Monthly Salary Accrued</option>
              <option value="Bonus">Bonus / Overtime</option>
              <option value="Deduction">Deductions</option>
              <option value="Opening">Opening Balance</option>
            </select>

            <input
              type="search"
              value={refSearch}
              onChange={(e) => {
                setRefSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search item, ref, or description..."
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Earned (+) adds payable · Drawn (−) deducts cash or goods
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-5 pr-2 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Date
                </th>
                <th className="px-2 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Ref / Month
                </th>
                <th className="px-2 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Type
                </th>
                <th className="px-2 py-3 font-label text-label-md text-light-on-surface-variant">
                  Details
                </th>
                <th className="px-2 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Earned (+)
                </th>
                <th className="px-2 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Drawn (−)
                </th>
                <th className="px-2 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Balance
                </th>
                <th className="pl-2 pr-5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap no-print">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {pagedEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No salary entries match the selected filters.
                  </td>
                </tr>
              ) : (
                pagedEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-light-surface-variant/60">
                    <td className="pl-5 pr-2 py-3 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {entry.date}
                    </td>
                    <td className="px-2 py-3 whitespace-nowrap">
                      <span className="font-label text-label-md text-light-primary tabular-nums">
                        {entry.entryNo}
                      </span>
                      <span className="block font-body text-[11px] text-light-on-surface-variant tabular-nums">
                        {entry.salaryMonth}
                      </span>
                    </td>
                    <td className="px-2 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-[11px] ${
                          entry.type === 'Salary' || entry.type === 'Bonus'
                            ? 'bg-secondary-95 text-light-on-secondary-container'
                            : entry.type === 'In-Kind Goods'
                              ? 'bg-tertiary-95 text-light-on-tertiary-container'
                              : entry.type === 'Cash Payout'
                                ? 'bg-primary-95 text-light-on-primary-container'
                                : 'bg-light-surface-variant border border-light-outline text-light-on-surface-variant'
                        }`}
                      >
                        {entry.type}
                      </span>
                    </td>
                    <td className="px-2 py-3 font-body text-body-sm text-light-on-surface">
                      <div className="flex flex-col">
                        <span>{entry.description}</span>
                        {(entry.paymentMethod || entry.inKindSource || entry.notes) && (
                          <span className="text-[11px] text-light-on-surface-variant">
                            {[
                              entry.paymentMethod,
                              entry.inKindSource === 'aarat'
                                ? 'Aarat Stock Deducted'
                                : entry.inKindSource === 'store'
                                  ? 'Store Stock Deducted'
                                  : entry.inKindSource === 'manual'
                                    ? 'Custom Item'
                                    : null,
                              entry.notes,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-3 text-right font-label text-label-md text-light-on-secondary-container tabular-nums whitespace-nowrap">
                      {entry.credit > 0 ? formatPKR(entry.credit) : '—'}
                    </td>
                    <td className="px-2 py-3 text-right font-label text-label-md text-tertiary-40 tabular-nums whitespace-nowrap">
                      {entry.debit > 0 ? formatPKR(entry.debit) : '—'}
                    </td>
                    <td
                      className={`px-2 py-3 text-right font-headline text-label-lg tabular-nums whitespace-nowrap ${
                        entry.runningBalance < 0
                          ? 'text-agriculture-green'
                          : entry.runningBalance > 0
                            ? 'text-error-30'
                            : 'text-light-on-surface'
                      }`}
                    >
                      {entry.runningBalance < 0
                        ? `${formatPKR(Math.abs(entry.runningBalance))} Adv.`
                        : formatPKR(entry.runningBalance)}
                    </td>
                    <td className="pl-2 pr-5 py-3 text-right whitespace-nowrap no-print">
                      {entry.type !== 'Opening' ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditEntry(entry)}
                            aria-label={`Edit entry ${entry.entryNo}`}
                            className="p-1 rounded text-light-on-surface-variant hover:text-light-primary hover:bg-primary-99 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteEntryErr(null);
                              setDeleteEntryTarget(entry);
                            }}
                            aria-label={`Delete entry ${entry.entryNo}`}
                            className="p-1 rounded text-light-on-surface-variant hover:text-error-30 hover:bg-error-95 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                          </button>
                        </div>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface-variant">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          totalItems={totalLedgerEntries}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="entries"
        />
      </section>

      {/* Cash Payout & In-Kind Modals */}
      <PayrollCashPayoutModal
        employee={payoutOpen ? employee : null}
        defaultMonth={selectedMonth}
        onClose={() => setPayoutOpen(false)}
      />
      <PayrollInKindModal
        employee={inKindOpen ? employee : null}
        defaultMonth={selectedMonth}
        onClose={() => setInKindOpen(false)}
      />

      {/* Post Monthly Salary Modal */}
      <Modal
        open={postMonthOpen}
        onClose={() => setPostMonthOpen(false)}
        title={`Post ${selectedMonth} Salary — ${employee.name}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handlePostMonthSalary} className="flex flex-col gap-4" noValidate>
          {postErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {postErr}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="post-sal-base" className="block font-label text-label-md mb-1">
                Base Salary (PKR)
              </label>
              <input
                id="post-sal-base"
                type="number"
                min={0}
                value={postBaseAmt}
                onChange={(e) => setPostBaseAmt(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="post-sal-date" className="block font-label text-label-md mb-1">
                Posting Date
              </label>
              <input
                id="post-sal-date"
                type="date"
                value={postDate}
                onChange={(e) => setPostDate(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="post-sal-bonus" className="block font-label text-label-md mb-1">
                Bonus / Overtime (+)
              </label>
              <input
                id="post-sal-bonus"
                type="number"
                min={0}
                value={postBonusAmt}
                onChange={(e) => setPostBonusAmt(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="post-sal-ded" className="block font-label text-label-md mb-1">
                Leave / Deduction (−)
              </label>
              <input
                id="post-sal-ded"
                type="number"
                min={0}
                value={postDedAmt}
                onChange={(e) => setPostDedAmt(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline tabular-nums"
              />
            </div>
          </div>
          <div>
            <label htmlFor="post-sal-notes" className="block font-label text-label-md mb-1">
              Notes (Optional)
            </label>
            <input
              id="post-sal-notes"
              type="text"
              value={postNotes}
              onChange={(e) => setPostNotes(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPostMonthOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={postingSalary}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {postingSalary ? 'Posting...' : 'Post Monthly Salary'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bonus / Deduction Adjustment Modal */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title={`Add Bonus / Deduction — ${employee.name}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRecordAdjustment} className="flex flex-col gap-4" noValidate>
          {adjErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {adjErr}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="adj-type" className="block font-label text-label-md mb-1">
                Adjustment Type
              </label>
              <select
                id="adj-type"
                value={adjType}
                onChange={(e) => setAdjType(e.target.value as 'Bonus' | 'Deduction')}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              >
                <option value="Bonus">Bonus / Overtime (+)</option>
                <option value="Deduction">Deduction / Fine (−)</option>
              </select>
            </div>
            <div>
              <label htmlFor="adj-amt" className="block font-label text-label-md mb-1">
                Amount (PKR)
              </label>
              <input
                id="adj-amt"
                type="number"
                min={1}
                value={adjAmt}
                onChange={(e) => setAdjAmt(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="adj-date" className="block font-label text-label-md mb-1">
                Date
              </label>
              <input
                id="adj-date"
                type="date"
                value={adjDate}
                onChange={(e) => setAdjDate(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              />
            </div>
            <div>
              <label htmlFor="adj-desc" className="block font-label text-label-md mb-1">
                Reason / Description *
              </label>
              <input
                id="adj-desc"
                type="text"
                required
                value={adjDesc}
                onChange={(e) => setAdjDesc(e.target.value)}
                placeholder="e.g. Eid bonus / extra harvest shift"
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdjOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingAdj}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {savingAdj ? 'Saving...' : 'Save Adjustment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        open={editEmpOpen}
        onClose={() => setEditEmpOpen(false)}
        title={`Edit Employee — ${employee.code}`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveEmployee} className="flex flex-col gap-4" noValidate>
          {editEmpErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {editEmpErr}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-emp-name" className="block font-label text-label-md mb-1">
                Name *
              </label>
              <input
                id="edit-emp-name"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              />
            </div>
            <div>
              <label htmlFor="edit-emp-desig" className="block font-label text-label-md mb-1">
                Role / Designation *
              </label>
              <input
                id="edit-emp-desig"
                type="text"
                value={editDesig}
                onChange={(e) => setEditDesig(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="edit-emp-phone" className="block font-label text-label-md mb-1">
                Phone
              </label>
              <input
                id="edit-emp-phone"
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-emp-agreed" className="block font-label text-label-md mb-1">
                Agreed Salary (PKR)
              </label>
              <input
                id="edit-emp-agreed"
                type="number"
                min={0}
                value={editAgreed}
                onChange={(e) => setEditAgreed(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-emp-status" className="block font-label text-label-md mb-1">
                Status
              </label>
              <select
                id="edit-emp-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="edit-emp-branch" className="block font-label text-label-md mb-1">
              Assigned Branch / Location
            </label>
            <select
              id="edit-emp-branch"
              value={editBranchCode}
              onChange={(e) => setEditBranchCode(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
            >
              <option value="">Head Office (Main Store / Aarat)</option>
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-emp-open-type" className="block font-label text-label-md mb-1">
                Opening Balance Type
              </label>
              <select
                id="edit-emp-open-type"
                value={editOpenType}
                onChange={(e) => setEditOpenType(e.target.value as 'payable' | 'advance')}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              >
                <option value="payable">Payable Owed to Employee</option>
                <option value="advance">Excess Advance Owed by Employee</option>
              </select>
            </div>
            <div>
              <label htmlFor="edit-emp-open-amt" className="block font-label text-label-md mb-1">
                Opening Balance (PKR)
              </label>
              <input
                id="edit-emp-open-amt"
                type="number"
                min={0}
                value={editOpenAmt}
                onChange={(e) => setEditOpenAmt(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline tabular-nums"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditEmpOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Entry Modal */}
      <Modal
        open={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        title={`Edit Payroll Entry — ${editingEntry?.entryNo ?? ''}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveEntryEdit} className="flex flex-col gap-4" noValidate>
          {entryErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {entryErr}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-entry-amt" className="block font-label text-label-md mb-1">
                Amount / Value (PKR)
              </label>
              <input
                id="edit-entry-amt"
                type="number"
                min={0}
                value={entryAmt}
                onChange={(e) => setEntryAmt(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="edit-entry-date" className="block font-label text-label-md mb-1">
                Date
              </label>
              <input
                id="edit-entry-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-entry-month" className="block font-label text-label-md mb-1">
                Salary Month
              </label>
              <input
                id="edit-entry-month"
                type="month"
                value={entryMonth}
                onChange={(e) => setEntryMonth(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
              />
            </div>
            {editingEntry?.type === 'Cash Payout' && (
              <div>
                <label htmlFor="edit-entry-method" className="block font-label text-label-md mb-1">
                  Method
                </label>
                <select
                  id="edit-entry-method"
                  value={entryMethod}
                  onChange={(e) => setEntryMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Easypaisa">Easypaisa</option>
                  <option value="JazzCash">JazzCash</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            )}
          </div>
          <div>
            <label htmlFor="edit-entry-desc" className="block font-label text-label-md mb-1">
              Description
            </label>
            <input
              id="edit-entry-desc"
              type="text"
              value={entryDesc}
              onChange={(e) => setEntryDesc(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
            />
          </div>
          <div>
            <label htmlFor="edit-entry-notes" className="block font-label text-label-md mb-1">
              Notes
            </label>
            <input
              id="edit-entry-notes"
              type="text"
              value={entryNotes}
              onChange={(e) => setEntryNotes(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingEntry(null)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEntry}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {savingEntry ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteEntryTarget)}
        onClose={() => {
          setDeleteEntryTarget(null);
          setDeleteEntryErr(null);
        }}
        onConfirm={handleConfirmDeleteEntry}
        loading={deletingEntry}
        error={deleteEntryErr}
        title={`Delete Payroll Entry ${deleteEntryTarget?.entryNo ?? ''}`}
        description={
          deleteEntryTarget ? (
            <>
              Delete <strong>{deleteEntryTarget.entryNo}</strong> ({deleteEntryTarget.description})?
              {deleteEntryTarget.type === 'In-Kind Goods' &&
              (deleteEntryTarget.inKindSource === 'aarat' ||
                deleteEntryTarget.inKindSource === 'store')
                ? ' Issued stock quantity will automatically be restored.'
                : ' Employee Khata balance will be recalculated automatically.'}
            </>
          ) : null
        }
      />

      <ConfirmDeleteModal
        open={deleteEmpOpen}
        onClose={() => {
          setDeleteEmpOpen(false);
          setDeleteEmpErr(null);
        }}
        onConfirm={handleDeleteEmployee}
        loading={deletingEmp}
        error={deleteEmpErr}
        title={`Delete Employee ${employee.code}`}
        description={
          <>
            Permanently delete <strong>{employee.name}</strong> ({employee.code})? Employees with
            salary or payout entries cannot be deleted until those entries are removed.
          </>
        }
      />

      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title={`Salary Statement — ${employee.name}`}
        pageFormat="a4"
      >
        <A4PayrollStatement
          employee={employee}
          entries={filteredEntries}
          monthLabel={ledgerMonthScope === 'all' ? 'All Months' : selectedMonth}
          generatedBy={user?.name || 'Owner'}
        />
      </PrintPreviewModal>
    </>
  );
};
