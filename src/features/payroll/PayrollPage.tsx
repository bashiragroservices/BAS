import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { payrollService } from '@/services/payrollService';
import { branchService } from '@/services/branchService';
import { Employee, PageSizeOption } from '@/types/domain';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { employeePartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { PayrollCashPayoutModal, PayrollInKindModal } from './PayrollActionModals';

interface BulkRowDraft {
  employeeCode: string;
  name: string;
  designation: string;
  agreedSalary: number;
  drawnThisMonth: number;
  selected: boolean;
  amount: string;
  bonus: string;
  deduction: string;
}

export const PayrollPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [selectedMonth, setSelectedMonth] = useState(() => todayIsoDate().slice(0, 7));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'payable' | 'overdrawn' | 'exceeded'>(
    'all',
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  // Add Employee Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesignation, setNewDesignation] = useState('Salesman');
  const [newBranchCode, setNewBranchCode] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCnic, setNewCnic] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newJoiningDate, setNewJoiningDate] = useState(() => todayIsoDate());
  const [newAgreedSalary, setNewAgreedSalary] = useState('');
  const [newBalanceType, setNewBalanceType] = useState<'payable' | 'advance'>('payable');
  const [newOpeningBal, setNewOpeningBal] = useState('0');
  const [newStatus, setNewStatus] = useState<'Active' | 'Inactive'>('Active');
  const [newNotes, setNewNotes] = useState('');
  const [addErr, setAddErr] = useState<string | null>(null);
  const [savingEmp, setSavingEmp] = useState(false);

  // Action Modals
  const [payoutTarget, setPayoutTarget] = useState<Employee | null>(null);
  const [inKindTarget, setInKindTarget] = useState<Employee | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  // Bulk Post Monthly Salaries Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkDate, setBulkDate] = useState(() => todayIsoDate());
  const [bulkRows, setBulkRows] = useState<BulkRowDraft[]>([]);
  const [bulkErr, setBulkErr] = useState<string | null>(null);
  const [postingBulk, setPostingBulk] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [selectedMonth, search, statusFilter, balanceFilter]);

  const { data: payrollPage } = useQuery({
    queryKey: [
      'payroll-employees',
      'paginated',
      selectedMonth,
      page,
      pageSize,
      search,
      statusFilter,
      balanceFilter,
    ],
    queryFn: () =>
      payrollService.listEmployeesPaginated({
        page,
        limit: pageSize,
        month: selectedMonth,
        search,
        status: statusFilter,
        balance: balanceFilter,
      }),
    placeholderData: keepPreviousData,
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['payroll-employees', selectedMonth],
    queryFn: () => payrollService.listEmployees({ month: selectedMonth }),
    enabled: bulkOpen,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.list(),
  });

  const paged = payrollPage?.items ?? [];
  const totalEmployeesCount = payrollPage?.total ?? 0;
  const kpis = payrollPage?.summary ?? {
    totalEmployees: 0,
    activeCount: 0,
    agreedPayroll: 0,
    monthDrawn: 0,
    monthCash: 0,
    monthGoods: 0,
    totalPayable: 0,
    totalOverdrawn: 0,
    payableCount: 0,
    exceededCount: 0,
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddErr(null);
    const parsed = employeePartySchema.safeParse({
      name: newName,
      designation: newDesignation,
      branchCode: newBranchCode,
      phone: newPhone,
      cnic: newCnic,
      address: newAddress,
      agreedSalary: newAgreedSalary,
      openingBalanceType: newBalanceType,
      openingBalance: newOpeningBal,
      status: newStatus,
      notes: newNotes,
    });
    if (!parsed.success) {
      setAddErr(parsed.error.issues[0]?.message || 'Invalid employee details');
      return;
    }
    setSavingEmp(true);
    try {
      await payrollService.createEmployee({
        name: parsed.data.name,
        designation: parsed.data.designation,
        branchCode: parsed.data.branchCode || null,
        phone: parsed.data.phone,
        ...(parsed.data.cnic ? { cnic: parsed.data.cnic } : {}),
        address: parsed.data.address,
        joiningDate: newJoiningDate,
        agreedSalary: parsed.data.agreedSalary,
        openingBalanceType: parsed.data.openingBalanceType,
        openingBalance: parsed.data.openingBalance,
        status: parsed.data.status,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      });
      await queryClient.invalidateQueries();
      setAddOpen(false);
      setNewName('');
      setNewDesignation('Salesman');
      setNewBranchCode('');
      setNewPhone('');
      setNewCnic('');
      setNewAddress('');
      setNewAgreedSalary('');
      setNewBalanceType('payable');
      setNewOpeningBal('0');
      setNewStatus('Active');
      setNewNotes('');
      showToast('Employee added to Payroll!', 'success');
    } catch (err) {
      setAddErr(err instanceof Error ? err.message : 'Unable to save employee');
    } finally {
      setSavingEmp(false);
    }
  };

  const openBulkSalaryModal = () => {
    const unposted = employees.filter((e) => e.status === 'Active' && !e.hasPostedMonthSalary);
    setBulkRows(
      unposted.map((e) => ({
        employeeCode: e.code,
        name: e.name,
        designation: e.designation,
        agreedSalary: e.agreedSalary,
        drawnThisMonth: e.monthTotalDrawn,
        selected: true,
        amount: String(e.agreedSalary),
        bonus: '0',
        deduction: '0',
      })),
    );
    setBulkErr(null);
    setBulkOpen(true);
  };

  const handleBulkPostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkErr(null);
    const chosen = bulkRows.filter((r) => r.selected);
    if (chosen.length === 0) {
      setBulkErr('Select at least one employee to post salary.');
      return;
    }
    setPostingBulk(true);
    try {
      const res = await payrollService.postMonthlySalaries({
        salaryMonth: selectedMonth,
        date: bulkDate,
        items: chosen.map((r) => ({
          employeeCode: r.employeeCode,
          amount: Math.max(0, Number(r.amount) || 0),
          bonus: Math.max(0, Number(r.bonus) || 0),
          deduction: Math.max(0, Number(r.deduction) || 0),
        })),
      });
      await queryClient.invalidateQueries();
      setBulkOpen(false);
      showToast(
        `Posted ${selectedMonth} salary for ${res.postedCount} employees!`,
        'success',
      );
    } catch (err) {
      setBulkErr(err instanceof Error ? err.message : 'Unable to post monthly salaries');
    } finally {
      setPostingBulk(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteErr(null);
    try {
      await payrollService.deleteEmployee(deleteTarget.code);
      await queryClient.invalidateQueries();
      showToast(`Deleted employee ${deleteTarget.name}`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      setDeleteErr(err instanceof Error ? err.message : 'Unable to delete employee');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Payroll Header"
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Staff Payroll &amp; Salary Khata
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage custom-basis employee cash advances, Wheat/Rice in-kind salary issues, and
            monthly salaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <label
              htmlFor="payroll-month-picker"
              className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              Month:
            </label>
            <input
              id="payroll-month-picker"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
              className="px-3 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md"
            />
          </div>

          <button
            type="button"
            onClick={openBulkSalaryModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-light-surface border border-light-primary text-light-primary hover:bg-primary-99 whitespace-nowrap font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">event_available</span>
            <span>Post Monthly Salaries</span>
          </button>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span>Add Employee</span>
          </button>
        </div>
      </section>

      {/* Summary KPIs */}
      <section
        aria-label="Payroll Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Active Staff
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">badge</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {kpis.activeCount} / {kpis.totalEmployees}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Agreed Monthly: {formatPKR(kpis.agreedPayroll)}
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Drawn ({selectedMonth})
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">payments</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(kpis.monthDrawn)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Cash {formatPKR(kpis.monthCash)} · Goods {formatPKR(kpis.monthGoods)}
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Net Salary Payable
            </span>
            <div className="w-8 h-8 rounded bg-error-95 text-error-30 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-error-30 tabular-nums">
              {formatPKR(kpis.totalPayable)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Accrued payable balance owed to staff
            </span>
          </div>
        </article>

        <article
          className={`h-full bg-light-surface border rounded-md p-4 flex flex-col justify-between gap-2 ${
            kpis.exceededCount > 0 || kpis.totalOverdrawn > 0
              ? 'border-agriculture-green/50'
              : 'border-light-outline'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Overdrawn / Exceeded
            </span>
            <div className="w-8 h-8 rounded bg-secondary-95 text-agriculture-green flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">trending_up</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-agriculture-green tabular-nums">
              {formatPKR(kpis.totalOverdrawn)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {kpis.exceededCount} staff exceeded agreed salary in {selectedMonth}
            </span>
          </div>
        </article>
      </section>

      {(kpis.payableCount > 0 || kpis.totalOverdrawn > 0) && (
        <div
          role="alert"
          className="px-4 py-3 rounded-md bg-tertiary-95 border border-harvest-amber/50 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-tertiary-40">
              notifications_active
            </span>
            <span className="font-body text-body-sm text-light-on-surface">
              <strong className="font-label text-label-lg text-tertiary-40">
                Payroll Due Alerts:
              </strong>{' '}
              {kpis.payableCount} staff salary payable ({formatPKR(kpis.totalPayable)})
              {kpis.totalOverdrawn > 0
                ? ` · Overdrawn advances: ${formatPKR(kpis.totalOverdrawn)}`
                : ''}
              .
            </span>
          </div>
          <div className="flex items-center gap-2">
            {kpis.payableCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBalanceFilter(balanceFilter === 'payable' ? 'all' : 'payable');
                  setPage(1);
                }}
                className="px-3 py-1 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary cursor-pointer"
              >
                {balanceFilter === 'payable' ? 'Show All' : 'Payable Due'}
              </button>
            )}
            {kpis.totalOverdrawn > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBalanceFilter(balanceFilter === 'overdrawn' ? 'all' : 'overdrawn');
                  setPage(1);
                }}
                className="px-3 py-1 rounded bg-light-surface border border-light-outline font-label text-label-md text-error-30 cursor-pointer"
              >
                {balanceFilter === 'overdrawn' ? 'Show All' : 'Overdrawn'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <section
        aria-label="Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3"
      >
        <div className="relative flex-1 min-w-0 w-full xl:max-w-sm">
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search employee name, role, phone, or code..."
            className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by balance status"
            value={balanceFilter}
            onChange={(e) => {
              setBalanceFilter(
                e.target.value as 'all' | 'payable' | 'overdrawn' | 'exceeded',
              );
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          >
            <option value="all">All Balances</option>
            <option value="payable">Payable to Staff</option>
            <option value="overdrawn">Overdrawn Advance</option>
            <option value="exceeded">Exceeded Agreed ({selectedMonth})</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'Active' | 'Inactive');
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          {(search || balanceFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setBalanceFilter('all');
                setStatusFilter('all');
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </section>

      {/* Employees Table */}
      <section
        aria-label="Employees Payroll Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-5 pr-2 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Employee
                </th>
                <th className="px-2 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Agreed Salary
                </th>
                <th className="px-2 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Drawn ({selectedMonth})
                </th>
                <th className="px-2 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Month Limit Status
                </th>
                <th className="px-2 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Net Khata Balance
                </th>
                <th className="px-2 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="pl-2 pr-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No employees found. Click &ldquo;Add Employee&rdquo; to set up staff payroll.
                  </td>
                </tr>
              ) : (
                paged.map((emp) => {
                  const monthRemaining = Math.max(0, emp.agreedSalary - emp.monthTotalDrawn);
                  return (
                    <tr
                      key={emp.code}
                      onClick={() => navigate(`/payroll/${emp.code}`)}
                      className="hover:bg-light-surface-variant/60 transition-colors duration-state-change cursor-pointer"
                    >
                      <td className="pl-5 pr-2 py-3.5 whitespace-nowrap">
                        <Link
                          to={`/payroll/${emp.code}`}
                          className="flex items-center gap-2.5 group"
                        >
                          <div className="w-9 h-9 rounded-full bg-primary-95 text-light-on-primary-container flex items-center justify-center font-headline text-headline-sm shrink-0">
                            {emp.initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-label text-label-lg text-light-on-surface group-hover:text-light-primary">
                              {emp.name}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant flex items-center gap-1">
                              <span className="material-symbols-outlined text-[13px] shrink-0">
                                location_on
                              </span>
                              <span>{emp.address || 'No location'}</span>
                              <span>
                                · {emp.designation} · {emp.branchName || 'Head Office'} · {emp.phone || emp.code}
                              </span>
                            </span>
                          </div>
                        </Link>
                      </td>
                      <td className="px-2 py-3.5 text-right font-body text-body-md text-light-on-surface tabular-nums whitespace-nowrap">
                        {formatPKR(emp.agreedSalary)}
                      </td>
                      <td className="px-2 py-3.5 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end">
                          <span className="font-label text-label-lg text-tertiary-40 tabular-nums">
                            {formatPKR(emp.monthTotalDrawn)}
                          </span>
                          <span className="font-body text-[11px] text-light-on-surface-variant tabular-nums">
                            Cash {formatPKR(emp.monthCashDrawn)} · Goods{' '}
                            {formatPKR(emp.monthGoodsDrawn)}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-3.5 whitespace-nowrap">
                        {emp.monthExceededBy > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-sm tabular-nums">
                            Exceeded by {formatPKR(emp.monthExceededBy)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-sm tabular-nums">
                            Left: {formatPKR(monthRemaining)}
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-2 py-3.5 text-right font-headline text-headline-sm tabular-nums whitespace-nowrap ${
                          emp.currentBalance < 0
                            ? 'text-agriculture-green'
                            : emp.currentBalance > 0
                              ? 'text-error-30'
                              : 'text-light-on-surface-variant'
                        }`}
                      >
                        {emp.currentBalance < 0
                          ? `${formatPKR(Math.abs(emp.currentBalance))} Adv.`
                          : formatPKR(emp.currentBalance)}
                      </td>
                      <td className="px-2 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                              emp.status === 'Active'
                                ? 'bg-secondary-95 text-light-on-secondary-container'
                                : 'bg-light-surface-variant border border-light-outline text-light-on-surface-variant'
                            }`}
                          >
                            {emp.status}
                          </span>
                          {emp.hasPostedMonthSalary && (
                            <span className="px-2 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-[11px]">
                              Posted
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className="pl-2 pr-5 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowContextMenu
                          ariaLabel={`More actions for ${emp.name}`}
                          items={[
                            {
                              icon: 'menu_book',
                              label: 'Open Salary Khata',
                              onClick: () => navigate(`/payroll/${emp.code}`),
                            },
                            ...(emp.status === 'Active'
                              ? [
                                  {
                                    icon: 'payments',
                                    label: 'Pay Cash / Advance',
                                    onClick: () => setPayoutTarget(emp),
                                  },
                                  {
                                    icon: 'grain',
                                    label: 'Give Wheat / Rice / Goods',
                                    onClick: () => setInKindTarget(emp),
                                  },
                                ]
                              : []),
                            {
                              icon: 'delete',
                              label: 'Delete Employee',
                              danger: true,
                              onClick: () => {
                                setDeleteErr(null);
                                setDeleteTarget(emp);
                              },
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          totalItems={totalEmployeesCount}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="employees"
        />
      </section>

      {/* Add Employee Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Employee"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddEmployee} className="flex flex-col gap-4" noValidate>
          {addErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {addErr}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="emp-name"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Employee Name <span className="text-error-30">*</span>
              </label>
              <input
                id="emp-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Muhammad Iqbal"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="emp-designation"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Role / Designation <span className="text-error-30">*</span>
              </label>
              <input
                id="emp-designation"
                type="text"
                list="emp-role-suggestions"
                required
                value={newDesignation}
                onChange={(e) => setNewDesignation(e.target.value)}
                placeholder="e.g. Salesman / Munshi"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
              <datalist id="emp-role-suggestions">
                <option value="Salesman" />
                <option value="Munshi / Clerk" />
                <option value="Storekeeper" />
                <option value="Driver" />
                <option value="Loader / Palledar" />
                <option value="Guard" />
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="emp-phone"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Phone Number (Optional)
              </label>
              <input
                id="emp-phone"
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0300-0000000"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="emp-agreed"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Agreed Monthly Salary (PKR) <span className="text-error-30">*</span>
              </label>
              <input
                id="emp-agreed"
                type="number"
                min={0}
                required
                value={newAgreedSalary}
                onChange={(e) => setNewAgreedSalary(e.target.value)}
                placeholder="e.g. 35000"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="emp-branch"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Assigned Branch / Location
            </label>
            <select
              id="emp-branch"
              value={newBranchCode}
              onChange={(e) => setNewBranchCode(e.target.value)}
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            >
              <option value="">Head Office (Main Store / Aarat)</option>
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="emp-cnic"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                CNIC (Optional)
              </label>
              <input
                id="emp-cnic"
                type="text"
                value={newCnic}
                onChange={(e) => setNewCnic(e.target.value)}
                placeholder="34601-..."
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="emp-joining"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Joining Date
              </label>
              <input
                id="emp-joining"
                type="date"
                value={newJoiningDate}
                onChange={(e) => setNewJoiningDate(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="emp-status"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Status
              </label>
              <select
                id="emp-status"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="emp-address"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Village / Address (Optional)
            </label>
            <input
              id="emp-address"
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="e.g. Chowk Dharam Kot, Daska"
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>

          <div className="p-3 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-3">
            <span className="font-label text-label-md text-light-on-surface">
              Brought-Forward Opening Balance (Optional)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label
                className={`flex items-start gap-2.5 p-2.5 rounded border cursor-pointer ${
                  newBalanceType === 'payable'
                    ? 'bg-secondary-95/70 border-agriculture-green'
                    : 'bg-light-surface border-light-outline'
                }`}
              >
                <input
                  type="radio"
                  name="emp-bal-type"
                  checked={newBalanceType === 'payable'}
                  onChange={() => setNewBalanceType('payable')}
                  className="mt-0.5 accent-agriculture-green"
                />
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-light-on-surface">
                    Unpaid Salary Owed
                  </span>
                  <span className="font-body text-[11px] text-light-on-surface-variant">
                    Business owes employee
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 p-2.5 rounded border cursor-pointer ${
                  newBalanceType === 'advance'
                    ? 'bg-error-95/70 border-error/50'
                    : 'bg-light-surface border-light-outline'
                }`}
              >
                <input
                  type="radio"
                  name="emp-bal-type"
                  checked={newBalanceType === 'advance'}
                  onChange={() => setNewBalanceType('advance')}
                  className="mt-0.5 accent-error"
                />
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-light-on-surface">
                    Previous Excess Advance
                  </span>
                  <span className="font-body text-[11px] text-light-on-surface-variant">
                    Employee took advance in prior period
                  </span>
                </div>
              </label>
            </div>
            <div>
              <label
                htmlFor="emp-open-amt"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Opening Amount (PKR)
              </label>
              <input
                id="emp-open-amt"
                type="number"
                min={0}
                value={newOpeningBal}
                onChange={(e) => setNewOpeningBal(e.target.value)}
                className="w-full px-3.5 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="emp-notes"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Notes (Optional)
            </label>
            <textarea
              id="emp-notes"
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Salary terms or duty schedule..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEmp}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer disabled:opacity-60"
            >
              {savingEmp ? 'Saving...' : 'Save Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Post Monthly Salaries Modal */}
      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title={`Post Monthly Salaries — ${selectedMonth}`}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleBulkPostSubmit} className="flex flex-col gap-4" noValidate>
          {bulkErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {bulkErr}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Accruing monthly salary credits each selected employee&apos;s Khata and settles any
              cash/goods advances they drew during {selectedMonth}.
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="bulk-post-date" className="font-label text-label-md">
                Posting Date:
              </label>
              <input
                id="bulk-post-date"
                type="date"
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
                className="px-3 py-1.5 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm"
              />
            </div>
          </div>

          {bulkRows.length === 0 ? (
            <div className="p-6 text-center rounded bg-light-surface-variant border border-light-outline font-body text-body-md text-light-on-surface-variant">
              All active employees already have their {selectedMonth} salary posted.
            </div>
          ) : (
            <div className="overflow-x-auto border border-light-outline rounded max-h-80">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-variant border-b border-light-outline sticky top-0">
                  <tr>
                    <th className="px-3 py-2.5 font-label text-label-sm">Post</th>
                    <th className="px-3 py-2.5 font-label text-label-sm">Employee</th>
                    <th className="px-3 py-2.5 text-right font-label text-label-sm">
                      Drawn ({selectedMonth})
                    </th>
                    <th className="px-3 py-2.5 text-right font-label text-label-sm">Base Salary</th>
                    <th className="px-3 py-2.5 text-right font-label text-label-sm">Bonus (+)</th>
                    <th className="px-3 py-2.5 text-right font-label text-label-sm">
                      Deduction (−)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline">
                  {bulkRows.map((row, idx) => (
                    <tr key={row.employeeCode}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) =>
                            setBulkRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, selected: e.target.checked } : r,
                              ),
                            )
                          }
                          className="w-4 h-4 accent-light-primary"
                        />
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="font-label text-label-md text-light-on-surface">
                          {row.name}
                        </span>
                        <span className="block font-body text-[11px] text-light-on-surface-variant">
                          {row.designation}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-body text-body-sm text-tertiary-40 tabular-nums whitespace-nowrap">
                        {formatPKR(row.drawnThisMonth)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.amount}
                          onChange={(e) =>
                            setBulkRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, amount: e.target.value } : r,
                              ),
                            )
                          }
                          className="w-28 px-2 py-1 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.bonus}
                          onChange={(e) =>
                            setBulkRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, bonus: e.target.value } : r)),
                            )
                          }
                          className="w-24 px-2 py-1 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.deduction}
                          onChange={(e) =>
                            setBulkRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, deduction: e.target.value } : r,
                              ),
                            )
                          }
                          className="w-24 px-2 py-1 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            {bulkRows.length > 0 && (
              <button
                type="submit"
                disabled={postingBulk}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer disabled:opacity-60"
              >
                {postingBulk ? 'Posting...' : `Post ${selectedMonth} Salaries`}
              </button>
            )}
          </div>
        </form>
      </Modal>

      <PayrollCashPayoutModal
        employee={payoutTarget}
        defaultMonth={selectedMonth}
        onClose={() => setPayoutTarget(null)}
      />

      <PayrollInKindModal
        employee={inKindTarget}
        defaultMonth={selectedMonth}
        onClose={() => setInKindTarget(null)}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteErr(null);
        }}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        error={deleteErr}
        title={`Delete Employee ${deleteTarget?.code ?? ''}`}
        description={
          deleteTarget ? (
            <>
              Permanently delete <strong>{deleteTarget.name}</strong> ({deleteTarget.code})?
              Employees with salary or payout entries cannot be deleted until those entries are
              removed.
            </>
          ) : null
        }
      />
    </>
  );
};
