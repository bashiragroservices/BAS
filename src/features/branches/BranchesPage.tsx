import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { branchService } from '@/services/branchService';
import { Branch, BranchTransfer, PageSizeOption } from '@/types/domain';
import { formatNumber, formatPKR } from '@/lib/formatters';
import { branchPartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { BranchPaymentModal } from './BranchPaymentModal';
import { BranchTransferModal } from './BranchTransferModal';

export const BranchesPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [viewTab, setViewTab] = useState<'branches' | 'transfers'>('branches');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [dueOnly, setDueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  // Transfers tab filters
  const [dirFilter, setDirFilter] = useState<'all' | 'dispatch' | 'request'>('all');
  const [trStatusFilter, setTrStatusFilter] = useState<'all' | 'Pending' | 'Fulfilled' | 'Cancelled'>(
    'all',
  );

  // Add / Edit Branch Modal
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [bName, setBName] = useState('');
  const [bManager, setBManager] = useState('');
  const [bPhone, setBPhone] = useState('');
  const [bAddress, setBAddress] = useState('');
  const [bBalType, setBBalType] = useState<'receivable' | 'advance'>('receivable');
  const [bOpeningBal, setBOpeningBal] = useState('0');
  const [bStatus, setBStatus] = useState<'Active' | 'Inactive'>('Active');
  const [bNotes, setBNotes] = useState('');
  const [branchErr, setBranchErr] = useState<string | null>(null);
  const [savingBranch, setSavingBranch] = useState(false);

  // Modals
  const [transferModalMode, setTransferModalMode] = useState<'dispatch' | 'request' | null>(null);
  const [transferTargetBranch, setTransferTargetBranch] = useState<string | undefined>(undefined);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentTargetBranch, setPaymentTargetBranch] = useState<string | undefined>(undefined);
  const [deleteBranchTarget, setDeleteBranchTarget] = useState<Branch | null>(null);
  const [deletingBranch, setDeletingBranch] = useState(false);
  const [deleteBranchErr, setDeleteBranchErr] = useState<string | null>(null);
  const [deleteTransferTarget, setDeleteTransferTarget] = useState<BranchTransfer | null>(null);
  const [deletingTransfer, setDeletingTransfer] = useState(false);
  const [deleteTransferErr, setDeleteTransferErr] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, dueOnly]);

  const { data: branchPage } = useQuery({
    queryKey: ['branches', 'paginated', page, pageSize, search, statusFilter, dueOnly],
    queryFn: () =>
      branchService.listPaginated({
        page,
        limit: pageSize,
        search,
        status: statusFilter,
        dueOnly,
      }),
    placeholderData: keepPreviousData,
  });

  const { data: transfers = [] } = useQuery({
    queryKey: ['branch-transfers'],
    queryFn: () => branchService.listTransfers(),
  });

  const pagedBranches = branchPage?.items ?? [];
  const totalBranchesCount = branchPage?.total ?? 0;
  const pendingRequests = transfers.filter(
    (t) => t.direction === 'request' && t.status === 'Pending',
  ).length;
  const kpis = {
    totalBranches: branchPage?.summary?.totalBranches ?? 0,
    activeCount: branchPage?.summary?.activeCount ?? 0,
    stockValue: branchPage?.summary?.stockValue ?? 0,
    totalReceivable: branchPage?.summary?.totalReceivable ?? 0,
    pendingRequests,
    totalMonthlyPayroll: branchPage?.summary?.totalMonthlyPayroll ?? 0,
    dueBranchesCount: branchPage?.summary?.dueBranchesCount ?? 0,
  };

  const filteredTransfers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => {
      const okDir = dirFilter === 'all' || t.direction === dirFilter;
      const okStatus = trStatusFilter === 'all' || t.status === trStatusFilter;
      const okQ =
        !q ||
        t.transferNo.toLowerCase().includes(q) ||
        t.branchName.toLowerCase().includes(q) ||
        t.branchCode.toLowerCase().includes(q) ||
        t.items.some((i) => i.productName.toLowerCase().includes(q));
      return okDir && okStatus && okQ;
    });
  }, [transfers, dirFilter, trStatusFilter, search]);

  const openAddBranch = () => {
    setEditingBranch(null);
    setBName('');
    setBManager('');
    setBPhone('');
    setBAddress('');
    setBBalType('receivable');
    setBOpeningBal('0');
    setBStatus('Active');
    setBNotes('');
    setBranchErr(null);
    setBranchModalOpen(true);
  };

  const openEditBranch = (b: Branch) => {
    setEditingBranch(b);
    setBName(b.name);
    setBManager(b.managerName);
    setBPhone(b.phone);
    setBAddress(b.address);
    setBBalType(b.openingBalance < 0 ? 'advance' : 'receivable');
    setBOpeningBal(String(Math.abs(b.openingBalance)));
    setBStatus(b.status);
    setBNotes(b.notes || '');
    setBranchErr(null);
    setBranchModalOpen(true);
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingBranch) return;
    setBranchErr(null);
    const parsed = branchPartySchema.safeParse({
      name: bName,
      managerName: bManager,
      phone: bPhone,
      address: bAddress,
      openingBalanceType: bBalType,
      openingBalance: bOpeningBal,
      status: bStatus,
      notes: bNotes,
    });
    if (!parsed.success) {
      setBranchErr(parsed.error.issues[0]?.message || 'Invalid branch details');
      return;
    }

    setSavingBranch(true);
    try {
      if (editingBranch) {
        await branchService.update(editingBranch.code, parsed.data);
        showToast(`Updated branch ${parsed.data.name}`, 'success');
      } else {
        const created = await branchService.create(parsed.data);
        showToast(`Created branch ${created.name} (${created.code})`, 'success');
      }
      await queryClient.invalidateQueries();
      setBranchModalOpen(false);
    } catch (err) {
      setBranchErr(err instanceof Error ? err.message : 'Unable to save branch');
    } finally {
      setSavingBranch(false);
    }
  };

  const handleFulfillTransfer = async (transferNo: string) => {
    try {
      await branchService.fulfillTransfer(transferNo);
      await queryClient.invalidateQueries();
      showToast(`Fulfilled ${transferNo} and updated stock + Khata!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to fulfill transfer', 'error');
    }
  };

  const handleCancelTransfer = async (transferNo: string) => {
    try {
      await branchService.cancelTransfer(transferNo);
      await queryClient.invalidateQueries();
      showToast(`Cancelled request ${transferNo}`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel request', 'error');
    }
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Page Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-display-md text-light-on-surface">Branch Management</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Supply stock to branches, collect cash remittances, manage branch staff salaries, and pull back stock on customer demand.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTransferTargetBranch(undefined);
              setTransferModalMode('request');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-tertiary-95 border border-harvest-amber/50 text-light-on-tertiary-container hover:bg-tertiary-90/60 font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">swap_horiz</span>
            <span>Request Stock from Branch</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTransferTargetBranch(undefined);
              setTransferModalMode('dispatch');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-light-surface border border-light-primary text-light-primary hover:bg-primary-99 font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">local_shipping</span>
            <span>Supply Stock</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPaymentTargetBranch(undefined);
              setPaymentModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-secondary-95 border border-agriculture-green/40 text-light-on-secondary-container hover:bg-secondary-90/60 font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">payments</span>
            <span>Receive Amount</span>
          </button>
          <button
            type="button"
            onClick={openAddBranch}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add_business</span>
            <span>Add Branch</span>
          </button>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section aria-label="Branch KPIs" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Active Branches
            </span>
            <span className="material-symbols-outlined text-[20px] text-light-primary">store</span>
          </div>
          <div>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {kpis.activeCount}
            </span>
            <span className="ml-1.5 font-body text-body-sm text-light-on-surface-variant">
              / {kpis.totalBranches} total
            </span>
          </div>
        </article>

        <article className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Stock Held at Branches
            </span>
            <span className="material-symbols-outlined text-[20px] text-light-primary">inventory_2</span>
          </div>
          <div>
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatPKR(kpis.stockValue)}
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Est. value across all branches
            </p>
          </div>
        </article>

        <article className="bg-light-surface border border-agriculture-green/50 rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Receivable from Branches
            </span>
            <span className="material-symbols-outlined text-[20px] text-agriculture-green">
              account_balance_wallet
            </span>
          </div>
          <div>
            <span className="font-metric text-metric-lg text-agriculture-green tabular-nums">
              {formatPKR(kpis.totalReceivable)}
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Net amount due for supplied stock
            </p>
          </div>
        </article>

        <article
          onClick={() => {
            setViewTab('transfers');
            setDirFilter('request');
            setTrStatusFilter('Pending');
          }}
          className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2 cursor-pointer hover:border-light-primary transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Pending Stock Requests
            </span>
            <span className="material-symbols-outlined text-[20px] text-harvest-amber">
              pending_actions
            </span>
          </div>
          <div>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {kpis.pendingRequests}
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Branch payroll this month: {formatPKR(kpis.totalMonthlyPayroll)}
            </p>
          </div>
        </article>
      </section>

      {kpis.dueBranchesCount > 0 && (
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
                Branch Due Payment Alert:
              </strong>{' '}
              {kpis.dueBranchesCount} branch{kpis.dueBranchesCount === 1 ? ' has' : 'es have'} pending
              stock remittances totaling{' '}
              <strong className="tabular-nums">{formatPKR(kpis.totalReceivable)}</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setViewTab('branches');
              setDueOnly((v) => !v);
              setPage(1);
            }}
            className="px-3 py-1 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary hover:bg-primary-99 cursor-pointer"
          >
            {dueOnly ? 'Show All Branches' : 'View Due Only'}
          </button>
        </div>
      )}

      {/* Tabs + Search Filter */}
      <section className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div
          role="tablist"
          className="inline-flex bg-light-surface-variant border border-light-outline rounded p-1 gap-1 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'branches'}
            onClick={() => setViewTab('branches')}
            className={`px-3.5 py-1.5 rounded-sm font-label text-label-md cursor-pointer ${
              viewTab === 'branches'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Branches ({kpis.totalBranches})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'transfers'}
            onClick={() => setViewTab('transfers')}
            className={`px-3.5 py-1.5 rounded-sm font-label text-label-md cursor-pointer ${
              viewTab === 'transfers'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Dispatches &amp; Stock Requests ({transfers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[210px] flex-1 sm:flex-initial">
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
              placeholder={
                viewTab === 'branches'
                  ? 'Search branch, manager, phone...'
                  : 'Search BTR-, BREQ-, product...'
              }
              className="w-full pl-9 pr-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>

          {viewTab === 'branches' ? (
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'Active' | 'Inactive');
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          ) : (
            <>
              <select
                aria-label="Filter direction"
                value={dirFilter}
                onChange={(e) => setDirFilter(e.target.value as 'all' | 'dispatch' | 'request')}
                className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm"
              >
                <option value="all">All Directions</option>
                <option value="dispatch">Supply to Branch (Dispatch)</option>
                <option value="request">Requested from Branch (Pull)</option>
              </select>
              <select
                aria-label="Filter transfer status"
                value={trStatusFilter}
                onChange={(e) =>
                  setTrStatusFilter(
                    e.target.value as 'all' | 'Pending' | 'Fulfilled' | 'Cancelled',
                  )
                }
                className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm"
              >
                <option value="all">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Fulfilled">Fulfilled</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </>
          )}
        </div>
      </section>

      {viewTab === 'branches' ? (
        <section
          aria-label="Branches Table"
          className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Branch
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Manager / Contact
                  </th>
                  <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Branch Stock
                  </th>
                  <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Staff / Payroll (Mo)
                  </th>
                  <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Receivable / Balance
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Status
                  </th>
                  <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {pagedBranches.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      No branches yet. Click &ldquo;Add Branch&rdquo; to create your first branch outlet.
                    </td>
                  </tr>
                ) : (
                  pagedBranches.map((b) => (
                    <tr
                      key={b.code}
                      onClick={() => navigate(`/branches/${b.code}`)}
                      className="hover:bg-light-surface-variant/70 cursor-pointer"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-label-lg flex items-center justify-center shrink-0">
                            {b.initials}
                          </span>
                          <div className="flex flex-col">
                            <span className="font-label text-label-lg text-light-on-surface">
                              {b.name}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant flex items-center gap-1">
                              <span className="material-symbols-outlined text-[13px] shrink-0">
                                location_on
                              </span>
                              <span>{b.address || 'No location'}</span>
                              <span className="tabular-nums">· {b.code}</span>
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-md text-light-on-surface">
                            {b.managerName || '—'}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {b.phone || '—'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-md text-light-primary tabular-nums">
                            {formatPKR(b.stockTotalValue)}
                          </span>
                          <span className="font-body text-[11px] text-light-on-surface-variant tabular-nums">
                            {b.stockItemsCount} items ({formatNumber(b.stockTotalQty)} qty)
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-md text-light-on-surface tabular-nums">
                            {formatPKR(b.monthlyPayrollTotal)}
                          </span>
                          <span className="font-body text-[11px] text-light-on-surface-variant">
                            {b.staffCount} assigned staff
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <span
                          className={`font-headline text-headline-sm tabular-nums ${
                            b.currentBalance < 0
                              ? 'text-error-30'
                              : b.currentBalance > 0
                                ? 'text-agriculture-green'
                                : 'text-light-on-surface-variant'
                          }`}
                        >
                          {b.currentBalance < 0
                            ? `${formatPKR(Math.abs(b.currentBalance))} Adv.`
                            : formatPKR(b.currentBalance)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            b.status === 'Active'
                              ? 'bg-secondary-95 text-light-on-secondary-container'
                              : 'bg-light-surface-variant text-light-on-surface-variant'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowContextMenu
                          ariaLabel={`Actions for ${b.name}`}
                          items={[
                            {
                              label: 'Open Branch Ledger & Staff',
                              icon: 'open_in_new',
                              onClick: () => navigate(`/branches/${b.code}`),
                            },
                            {
                              label: 'Supply Stock to Branch',
                              icon: 'local_shipping',
                              onClick: () => {
                                setTransferTargetBranch(b.code);
                                setTransferModalMode('dispatch');
                              },
                            },
                            {
                              label: 'Request Stock Back',
                              icon: 'swap_horiz',
                              onClick: () => {
                                setTransferTargetBranch(b.code);
                                setTransferModalMode('request');
                              },
                            },
                            {
                              label: 'Receive Amount',
                              icon: 'payments',
                              onClick: () => {
                                setPaymentTargetBranch(b.code);
                                setPaymentModalOpen(true);
                              },
                            },
                            {
                              label: 'Edit Branch Profile',
                              icon: 'edit',
                              onClick: () => openEditBranch(b),
                            },
                            {
                              label: 'Delete Branch',
                              icon: 'delete',
                              danger: true,
                              onClick: () => {
                                setDeleteBranchErr(null);
                                setDeleteBranchTarget(b);
                              },
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalBranchesCount > 0 && (
            <Pagination
              totalItems={totalBranchesCount}
              currentPage={page}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPage(1);
              }}
              itemLabel="branches"
            />
          )}
        </section>
      ) : (
        <section
          aria-label="Transfers and Stock Requests Table"
          className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Ref #
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Date
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Branch
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Direction
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Items Summary
                  </th>
                  <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Total Value
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant">
                    Status
                  </th>
                  <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {filteredTransfers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                    >
                      No branch stock dispatches or requests found.
                    </td>
                  </tr>
                ) : (
                  filteredTransfers.map((tr) => (
                    <tr key={tr.transferNo} className="hover:bg-light-surface-variant/50">
                      <td className="px-4 py-3.5 font-headline text-label-lg text-light-primary whitespace-nowrap">
                        {tr.transferNo}
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {tr.date}
                      </td>
                      <td
                        onClick={() => navigate(`/branches/${tr.branchCode}`)}
                        className="px-4 py-3.5 font-label text-label-md text-light-on-surface hover:underline cursor-pointer whitespace-nowrap"
                      >
                        {tr.branchName} ({tr.branchCode})
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            tr.direction === 'dispatch'
                              ? 'bg-primary-95 text-light-on-primary-container'
                              : 'bg-tertiary-95 text-light-on-tertiary-container'
                          }`}
                        >
                          {tr.direction === 'dispatch' ? 'HO → Branch' : 'Branch → Main Store'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-light-on-surface">
                        {tr.items.map((i) => `${i.qty} ${i.unit} ${i.productName}`).join(', ')}
                        {tr.reason && (
                          <p className="font-body text-[11px] text-light-on-surface-variant">
                            {tr.reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-label text-label-lg tabular-nums whitespace-nowrap">
                        {formatPKR(tr.totalAmount)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            tr.status === 'Fulfilled'
                              ? 'bg-secondary-95 text-light-on-secondary-container'
                              : tr.status === 'Pending'
                                ? 'bg-tertiary-95 text-light-on-tertiary-container'
                                : 'bg-error-95 text-error-30'
                          }`}
                        >
                          {tr.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {tr.status === 'Pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleFulfillTransfer(tr.transferNo)}
                                className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                              >
                                Fulfill
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelTransfer(tr.transferNo)}
                                className="px-2.5 py-1 rounded bg-light-surface border border-light-outline font-label text-label-sm cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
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

      {/* Add / Edit Branch Modal */}
      <Modal
        open={branchModalOpen}
        onClose={() => setBranchModalOpen(false)}
        title={editingBranch ? `Edit Branch ${editingBranch.code}` : 'Add New Branch'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveBranch} className="flex flex-col gap-4" noValidate>
          {branchErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {branchErr}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Branch Name <span className="text-error-30">*</span>
              </label>
              <input
                type="text"
                required
                value={bName}
                onChange={(e) => setBName(e.target.value)}
                placeholder="e.g. Chak 18 Tehsil Branch"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Branch Manager Name
              </label>
              <input
                type="text"
                value={bManager}
                onChange={(e) => setBManager(e.target.value)}
                placeholder="e.g. Muhammad Zubair"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                City / Address <span className="text-error-30">*</span>
              </label>
              <input
                type="text"
                required
                value={bAddress}
                onChange={(e) => setBAddress(e.target.value)}
                placeholder="e.g. Bhalwal Road, Sargodha"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Phone Number (Optional)
              </label>
              <input
                type="tel"
                value={bPhone}
                onChange={(e) => setBPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Opening Balance Type
              </label>
              <select
                value={bBalType}
                onChange={(e) => setBBalType(e.target.value as 'receivable' | 'advance')}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm"
              >
                <option value="receivable">Receivable (Branch Owes)</option>
                <option value="advance">Advance Credit</option>
              </select>
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Opening Amount (PKR)
              </label>
              <input
                type="number"
                min={0}
                value={bOpeningBal}
                onChange={(e) => setBOpeningBal(e.target.value)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Status
              </label>
              <select
                value={bStatus}
                onChange={(e) => setBStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-label text-label-lg text-light-on-surface mb-1">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={bNotes}
              onChange={(e) => setBNotes(e.target.value)}
              placeholder="Godown capacity, outlet timings..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-md"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBranchModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingBranch}
              className="px-5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              {savingBranch ? 'Saving...' : editingBranch ? 'Save Changes' : 'Create Branch'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer & Payment Modals */}
      {transferModalMode && (
        <BranchTransferModal
          open={Boolean(transferModalMode)}
          onClose={() => setTransferModalMode(null)}
          mode={transferModalMode}
          initialBranchCode={transferTargetBranch}
        />
      )}

      <BranchPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        initialBranchCode={paymentTargetBranch}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteBranchTarget)}
        onClose={() => {
          setDeleteBranchTarget(null);
          setDeleteBranchErr(null);
        }}
        onConfirm={async () => {
          if (!deleteBranchTarget) return;
          setDeletingBranch(true);
          setDeleteBranchErr(null);
          try {
            await branchService.remove(deleteBranchTarget.code);
            await queryClient.invalidateQueries();
            setDeleteBranchTarget(null);
            showToast(`Deleted branch ${deleteBranchTarget.name}`, 'success');
          } catch (err) {
            setDeleteBranchErr(err instanceof Error ? err.message : 'Unable to delete branch');
          } finally {
            setDeletingBranch(false);
          }
        }}
        loading={deletingBranch}
        error={deleteBranchErr}
        title={`Delete Branch ${deleteBranchTarget?.name ?? ''}`}
        description="This permanently removes the branch profile. Branches with transfers or payments cannot be deleted."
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
            showToast(`Deleted ${deleteTransferTarget.transferNo} and reconciled stock`, 'success');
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
        title={`Delete Transfer ${deleteTransferTarget?.transferNo ?? ''}`}
        description={
          deleteTransferTarget?.status === 'Fulfilled'
            ? 'Deleting a fulfilled transfer rolls back Main Store stock, Branch inventory, and Branch Khata entries.'
            : 'Remove this transfer slip permanently.'
        }
      />
    </>
  );
};
