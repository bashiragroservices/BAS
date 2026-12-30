import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { formatPKR } from '@/lib/formatters';
import { Farmer, PageSizeOption } from '@/types/domain';
import { useToast } from '@/contexts/ToastContext';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { Pagination } from '@/components/ui/Pagination';
import { FarmerAdvanceModal } from './FarmerAdvanceModal';

export const FarmersKhataPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'advance' | 'due' | 'zero'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [advanceFarmer, setAdvanceFarmer] = useState<Farmer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Farmer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteErr(null);
    try {
      await aaratService.deleteFarmer(deleteTarget.code);
      await queryClient.invalidateQueries();
      showToast(`Deleted farmer ${deleteTarget.name}`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      setDeleteErr(err instanceof Error ? err.message : 'Unable to delete farmer');
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search, balanceFilter, statusFilter, dateFilter]);

  const { data: farmerPage } = useQuery({
    queryKey: [
      'farmers',
      'paginated',
      page,
      pageSize,
      search,
      balanceFilter,
      statusFilter,
      dateFilter,
    ],
    queryFn: () =>
      aaratService.listFarmersPaginated({
        page,
        limit: pageSize,
        search,
        balance: balanceFilter,
        status: statusFilter,
        date: dateFilter,
      }),
    placeholderData: keepPreviousData,
  });

  const paged = farmerPage?.items ?? [];
  const totalFarmersCount = farmerPage?.total ?? 0;
  const summary = farmerPage?.summary ?? {
    count: 0,
    totalAdvanceReceivable: 0,
    totalPayable: 0,
    totalAdvancedAllTime: 0,
    advanceCount: 0,
    dueCount: 0,
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Farmers Khata Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Farmers
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage farmer cash advances, Seed/Fertilizer/Pesticide issues from store, and harvest
            crop settlements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <Link
            to="/aarat/purchases/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px] text-light-primary">scale</span>
            <span className="font-label text-label-lg">Receive Crop Arrival</span>
          </Link>
          <Link
            to="/aarat/farmers/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span className="font-label text-label-lg">Add Farmer</span>
          </Link>
        </div>
      </section>

      {/* 4 Summary KPI Cards */}
      <section
        aria-label="Farmers Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Registered Farmers
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">agriculture</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.count}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {summary.advanceCount} holding advances · {summary.dueCount} payable
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-agriculture-green/50 rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface">
              Advances Receivable (Took More)
            </span>
            <div className="w-8 h-8 rounded bg-secondary-95 text-agriculture-green flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">outbound</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-agriculture-green tabular-nums">
              {formatPKR(summary.totalAdvanceReceivable)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Farmers owe cash/items against crop
            </span>
          </div>
        </article>

        <article
          className={`h-full bg-light-surface border rounded-md p-4 flex flex-col justify-between gap-2 ${
            summary.totalPayable > 0 ? 'border-error/50' : 'border-light-outline'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Crop Payables Due (Took Less)
            </span>
            <div className="w-8 h-8 rounded bg-error-95 text-error-30 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span
              className={`font-metric text-metric-lg tabular-nums ${
                summary.totalPayable > 0 ? 'text-error-30' : 'text-light-on-surface'
              }`}
            >
              {formatPKR(summary.totalPayable)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Net amount owed to farmers
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Advances Issued
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">inventory_2</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(summary.totalAdvancedAllTime)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Cumulative cash + agri-input bags
            </span>
          </div>
        </article>
      </section>

      {(summary.dueCount > 0 || summary.advanceCount > 0) && (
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
                Farmer Due Alerts:
              </strong>{' '}
              {summary.advanceCount} advance receivable ({formatPKR(summary.totalAdvanceReceivable)}) ·{' '}
              {summary.dueCount} crop payout{summary.dueCount === 1 ? '' : 's'} due (
              <strong className="tabular-nums">{formatPKR(summary.totalPayable)}</strong>).
            </span>
          </div>
          <div className="flex items-center gap-2">
            {summary.advanceCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBalanceFilter(balanceFilter === 'advance' ? 'all' : 'advance');
                  setPage(1);
                }}
                className="px-3 py-1 rounded bg-light-surface border border-light-outline font-label text-label-md text-tertiary-40 cursor-pointer"
              >
                {balanceFilter === 'advance' ? 'Show All' : 'Advance Due'}
              </button>
            )}
            {summary.dueCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBalanceFilter(balanceFilter === 'due' ? 'all' : 'due');
                  setPage(1);
                }}
                className="px-3 py-1 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary cursor-pointer"
              >
                {balanceFilter === 'due' ? 'Show All' : 'Payouts Due'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <section
        aria-label="Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3"
      >
        <div className="relative flex-1 min-w-0 w-full xl:max-w-sm">
          <label htmlFor="farmer-search" className="sr-only">
            Search farmer name, phone or village
          </label>
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            id="farmer-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search farmer name, phone, or village..."
            className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by balance"
            value={balanceFilter}
            onChange={(e) => {
              setBalanceFilter(e.target.value as 'all' | 'advance' | 'due' | 'zero');
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          >
            <option value="all">All Balances</option>
            <option value="advance">Advance Receivable (Farmer Owes)</option>
            <option value="due">Payable Due (We Owe Farmer)</option>
            <option value="zero">Settled (PKR 0)</option>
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

          <input
            type="date"
            aria-label="Filter by last activity date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          />

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setBalanceFilter('all');
              setStatusFilter('all');
              setDateFilter('');
              setPage(1);
            }}
            className="px-3.5 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-variant font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      </section>

      {/* Farmers Table */}
      <section
        aria-label="Farmers Khata Directory"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-6 pr-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Farmer
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Phone &amp; Village
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Cash + Items Taken
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Net Khata Standing
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Last Activity
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="pl-3 pr-6 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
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
                    No farmers match the current filters.
                  </td>
                </tr>
              ) : (
                paged.map((f) => {
                  const cashAdv = f.totalCashAdvanced ?? 0;
                  const itemsAdv = f.totalItemsAdvanced ?? 0;
                  const totalAdv = cashAdv + itemsAdv;
                  return (
                    <tr
                      key={f.code}
                      onClick={() => navigate(`/aarat/farmers/${f.code}`)}
                      className="hover:bg-light-surface-variant/60 transition-colors duration-state-change cursor-pointer"
                    >
                      <td className="pl-6 pr-3 py-4 whitespace-nowrap">
                        <Link
                          to={`/aarat/farmers/${f.code}`}
                          className="flex items-center gap-3 group"
                        >
                          <div className="w-9 h-9 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-headline-sm flex items-center justify-center shrink-0">
                            {f.initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-label text-label-lg text-light-on-surface group-hover:text-light-primary">
                              {f.name}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant flex items-center gap-1">
                              <span className="material-symbols-outlined text-[13px] shrink-0">
                                location_on
                              </span>
                              <span>
                                {[f.village, f.tehsil].filter(Boolean).join(', ') || 'No village'}
                              </span>
                              <span className="tabular-nums">· {f.code}</span>
                            </span>
                          </div>
                        </Link>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-body text-body-md text-light-on-surface tabular-nums">
                            {f.phone}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {f.village}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-4 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end">
                          <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                            {formatPKR(totalAdv)}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            Cash {formatPKR(cashAdv)} · Items {formatPKR(itemsAdv)}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-4 text-right whitespace-nowrap">
                        {f.currentPayable < 0 ? (
                          <div className="flex flex-col items-end">
                            <span className="font-headline text-headline-sm text-agriculture-green tabular-nums">
                              {formatPKR(Math.abs(f.currentPayable))}
                            </span>
                            <span className="font-label text-[11px] text-agriculture-green">
                              Advance Receivable (Farmer Owes)
                            </span>
                          </div>
                        ) : f.currentPayable > 0 ? (
                          <div className="flex flex-col items-end">
                            <span className="font-headline text-headline-sm text-error-30 tabular-nums">
                              {formatPKR(f.currentPayable)}
                            </span>
                            <span className="font-label text-[11px] text-error-30">
                              Payable to Farmer
                            </span>
                          </div>
                        ) : (
                          <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                            PKR 0 (Settled)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-4 font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                        {f.lastPurchase}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        {f.status === 'Active' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                            <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
                            <span>Active</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-md">
                            <span className="w-1.5 h-1.5 rounded-full bg-error" />
                            <span>Inactive</span>
                          </span>
                        )}
                      </td>
                      <td
                        className="pl-3 pr-6 py-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowContextMenu
                          ariaLabel={`More actions for ${f.name}`}
                          items={[
                            {
                              icon: 'outbound',
                              label: 'Give Cash / Input Advance',
                              onClick: () => setAdvanceFarmer(f),
                            },
                            {
                              icon: 'scale',
                              label: 'Receive Crop Arrival',
                              onClick: () => navigate(`/aarat/purchases/new?farmer=${f.code}`),
                            },
                            {
                              icon: 'menu_book',
                              label: 'Open Farmer Khata',
                              onClick: () => navigate(`/aarat/farmers/${f.code}`),
                            },
                            {
                              icon: 'edit',
                              label: 'Edit Farmer Profile',
                              onClick: () => navigate(`/aarat/farmers/${f.code}/edit`),
                            },
                            ...(f.currentPayable > 0
                              ? [
                                  {
                                    icon: 'payments',
                                    label: 'Make Payment',
                                    onClick: () =>
                                      navigate(`/aarat/farmers/${f.code}`, {
                                        state: { openPay: true },
                                      }),
                                  },
                                ]
                              : []),
                            {
                              icon: 'delete',
                              label: 'Delete Farmer',
                              danger: true,
                              onClick: () => {
                                setDeleteErr(null);
                                setDeleteTarget(f);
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
          totalItems={totalFarmersCount}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="farmers"
        />
      </section>

      <FarmerAdvanceModal
        open={Boolean(advanceFarmer)}
        onClose={() => setAdvanceFarmer(null)}
        farmer={advanceFarmer}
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
        title={`Delete Farmer ${deleteTarget?.code ?? ''}`}
        description={
          deleteTarget ? (
            <>
              Permanently delete <strong>{deleteTarget.name}</strong> ({deleteTarget.code})? Farmers
              with existing crop purchases, advances, or payment records cannot be deleted until
              those transactions are removed.
            </>
          ) : null
        }
      />
    </>
  );
};
