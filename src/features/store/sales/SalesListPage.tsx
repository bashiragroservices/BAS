import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { salesService } from '@/services/salesService';
import { formatPKR } from '@/lib/formatters';
import { PageSizeOption, SaleRecord } from '@/types/domain';
import { useToast } from '@/contexts/ToastContext';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { Pagination } from '@/components/ui/Pagination';
import { FarmerAdvanceModal } from '@/features/aarat/farmers/FarmerAdvanceModal';
import { SaleDetailsDrawer } from './SaleDetailsDrawer';

export const SalesListPage: React.FC = () => {
  const { id: drawerSaleId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const openPayOnMount = Boolean((location.state as { openPay?: boolean } | null)?.openPay);
  const openPrintOnMount = Boolean((location.state as { openPrint?: boolean } | null)?.openPrint);

  const [search, setSearch] = useState('');
  const [divisionFilter, setDivisionFilter] = useState<'all' | 'store' | 'aarat' | 'mixed'>(() => {
    const d = searchParams.get('division');
    return d === 'aarat' || d === 'store' || d === 'mixed' ? d : 'all';
  });
  const [dateFilter, setDateFilter] = useState('month');
  const [customerFilter, setCustomerFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SaleRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteErr(null);
    try {
      await salesService.remove(deleteTarget.id);
      await queryClient.invalidateQueries();
      showToast(`Deleted sale ${deleteTarget.id}`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      setDeleteErr(err instanceof Error ? err.message : 'Failed to delete sale');
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search, divisionFilter, customerFilter, paymentFilter, statusFilter, sortBy]);

  const { data: salesPage } = useQuery({
    queryKey: [
      'sales',
      'paginated',
      page,
      pageSize,
      search,
      divisionFilter,
      customerFilter,
      paymentFilter,
      statusFilter,
      sortBy,
    ],
    queryFn: () =>
      salesService.listPaginated({
        page,
        limit: pageSize,
        search,
        division: divisionFilter,
        customer: customerFilter,
        paymentStatus: paymentFilter,
        status: statusFilter,
        sortBy,
      }),
    placeholderData: keepPreviousData,
  });

  const paged = salesPage?.items ?? [];
  const totalSalesCount = salesPage?.total ?? 0;
  const summary = salesPage?.summary ?? {
    totalSales: 0,
    totalReceived: 0,
    outstanding: 0,
    count: 0,
    customers: [] as string[],
  };
  const uniqueCustomers = summary.customers;

  const getPaymentStatus = (s: SaleRecord) => {
    const rem = Math.max(0, s.totalAmount - s.receivedAmount);
    if (s.receivedAmount === 0) return 'Unpaid';
    if (rem === 0) return 'Paid';
    return 'Partially Paid';
  };

  const clearFilters = () => {
    setSearch('');
    setDivisionFilter('all');
    setDateFilter('month');
    setCustomerFilter('all');
    setPaymentFilter('all');
    setStatusFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  return (
    <>
      {/* Page Header */}
      <section aria-label="Sales Header" className="flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Sales (Store &amp; Aarat Crops)
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Sell Agriculture Store products, harvested Aarat crops, or mixed orders from one
              unified workflow.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setAdvanceModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-tertiary-95 border border-harvest-amber/50 text-light-on-tertiary-container hover:bg-tertiary-90/70 whitespace-nowrap transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">outbound</span>
              <span className="font-label text-label-lg">Give Advance (Cash / Items)</span>
            </button>

            <Link
              to="/customers-khata"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                groups
              </span>
              <span className="font-label text-label-lg">Customers</span>
            </Link>

            <Link
              to="/sales/new"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span className="font-label text-label-lg">New Sale</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Sales Summary (4 Compact Cards) */}
      <section
        aria-label="Sales Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Sales
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(summary.totalSales)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Total sales in selected period
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">point_of_sale</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Amount Received
            </span>
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(summary.totalReceived)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Payments received
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/50 rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Outstanding Receivables
            </span>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(summary.outstanding)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Remaining customer balances
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Invoices
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.count}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Sales transactions
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">receipt_long</span>
          </div>
        </article>
      </section>

      {/* Search and Filters */}
      <section
        aria-label="Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3"
      >
        <div className="relative flex-1 min-w-0 w-full xl:max-w-sm">
          <label htmlFor="sale-search" className="sr-only">
            Search invoice number, customer name or phone
          </label>
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            id="sale-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoice number, customer name or phone..."
            className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Division"
            value={divisionFilter}
            onChange={(e) => {
              setDivisionFilter(e.target.value as 'all' | 'store' | 'aarat' | 'mixed');
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">All Types (Store + Aarat)</option>
            <option value="store">Store Items Only</option>
            <option value="aarat">Aarat Crops Only</option>
            <option value="mixed">Mixed (Store + Crop)</option>
          </select>

          <select
            aria-label="Date range"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="month">This Month</option>
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="custom">Custom Range</option>
          </select>

          <select
            aria-label="Customer"
            value={customerFilter}
            onChange={(e) => {
              setCustomerFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">All Customers</option>
            {uniqueCustomers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Payment Status"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">Payment Status</option>
            <option value="Paid">Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Unpaid">Unpaid</option>
          </select>

          <select
            aria-label="Sale Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">Sale Status</option>
            <option value="Draft">Draft</option>
            <option value="Posted">Posted</option>
            <option value="Reversed">Reversed</option>
          </select>

          <select
            aria-label="Sort sales"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="highest">Highest Amount</option>
            <option value="lowest">Lowest Amount</option>
          </select>

          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-light-primary hover:bg-primary-99 transition-colors duration-state-change whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">restart_alt</span>
            <span className="font-label text-label-md">Clear Filters</span>
          </button>
        </div>
      </section>

      {/* Sales Table */}
      <section
        aria-label="Sales Transactions Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Sales Transactions
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Click any invoice number to open Sale Details.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            Showing {paged.length} of {totalSalesCount} transactions
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Invoice Number
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Date
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Customer
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Items
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Total Amount
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Received
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Remaining
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Payment Status
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Sale Status
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.map((sale) => {
                const rem = Math.max(0, sale.totalAmount - sale.receivedAmount);
                const pStatus = getPaymentStatus(sale);
                return (
                  <tr
                    key={sale.id}
                    onClick={() => navigate(`/sales/${sale.id}`)}
                    className="hover:bg-light-surface-variant/70 transition-colors duration-state-change cursor-pointer"
                  >
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-headline text-headline-sm text-light-primary">
                          {sale.id}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-[10px] ${
                            sale.saleDivision === 'aarat'
                              ? 'bg-tertiary-95 text-light-on-tertiary-container'
                              : sale.saleDivision === 'mixed'
                                ? 'bg-secondary-95 text-light-on-secondary-container'
                                : 'bg-primary-95 text-light-on-primary-container'
                          }`}
                        >
                          {sale.saleDivision === 'aarat'
                            ? 'Aarat Crop'
                            : sale.saleDivision === 'mixed'
                              ? 'Mixed'
                              : 'Store'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {sale.date}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1.5">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {sale.customerName}
                          </span>
                        {(sale.buyerType === 'farmer' || sale.customerCode.startsWith('FRM-')) && (
                          <span className="px-1.5 py-0.5 rounded bg-tertiary-95 border border-harvest-amber/40 font-label text-[10px] text-tertiary-40">
                            Farmer
                          </span>
                        )}
                        {(sale.buyerType === 'walkin' || sale.isWalkIn || sale.customerCode === 'WALK-IN') && (
                          <span className="px-1.5 py-0.5 rounded bg-light-surface-variant border border-light-outline font-label text-[10px] text-light-on-surface-variant">
                            Walk-in
                          </span>
                        )}
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {sale.customerPhone || '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-body text-body-md text-light-on-surface whitespace-nowrap">
                      {sale.itemsCount === 0 && (sale.cashGiven ?? 0) > 0
                        ? 'Cash Only'
                        : (sale.cashGiven ?? 0) > 0
                          ? `${sale.itemsCount} Items + Cash`
                          : `${sale.itemsCount} Items`}
                    </td>
                    <td className="px-4 py-4 text-right font-label text-label-lg text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatPKR(sale.totalAmount)}
                    </td>
                    <td className="px-4 py-4 text-right font-label text-label-lg text-light-on-secondary-container tabular-nums whitespace-nowrap">
                      {formatPKR(sale.receivedAmount)}
                    </td>
                    <td
                      className={`px-4 py-4 text-right tabular-nums whitespace-nowrap ${
                        rem === 0
                          ? 'font-body text-body-md text-light-on-surface-variant'
                          : 'font-headline text-headline-sm text-agriculture-green'
                      }`}
                    >
                      {formatPKR(rem)}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {pStatus === 'Paid' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green shrink-0" />
                          <span className="font-label text-label-md">Paid</span>
                        </span>
                      ) : pStatus === 'Partially Paid' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-95 text-light-on-tertiary-container whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-harvest-amber shrink-0" />
                          <span className="font-label text-label-md">Partially Paid</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-95 text-error-30 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-error shrink-0" />
                          <span className="font-label text-label-md">Unpaid</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {sale.status === 'Posted' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
                          Posted
                        </span>
                      ) : sale.status === 'Draft' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-label text-label-md">
                          Draft
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-md">
                          Reversed
                        </span>
                      )}
                    </td>
                    <td
                      className="px-4 py-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <RowContextMenu
                        ariaLabel={`More actions for ${sale.id}`}
                        items={[
                          {
                            icon: 'visibility',
                            label: 'View Sale Details',
                            onClick: () => navigate(`/sales/${sale.id}`),
                          },
                          ...(sale.status !== 'Reversed'
                            ? [
                                {
                                  icon: 'edit',
                                  label: 'Edit Sale',
                                  onClick: () => navigate(`/sales/${sale.id}/edit`),
                                },
                              ]
                            : []),
                          ...(rem > 0 && sale.status !== 'Reversed'
                            ? [
                                {
                                  icon: 'payments',
                                  label: 'Receive Payment',
                                  onClick: () =>
                                    navigate(`/sales/${sale.id}`, { state: { openPay: true } }),
                                },
                              ]
                            : []),
                          {
                            icon: 'print',
                            label: 'Print Invoice',
                            onClick: () =>
                              navigate(`/sales/${sale.id}`, { state: { openPrint: true } }),
                          },
                          {
                            icon: 'delete',
                            label: 'Delete Sale',
                            danger: true,
                            onClick: () => {
                              setDeleteErr(null);
                              setDeleteTarget(sale);
                            },
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {paged.length === 0 && (
          <div className="p-10 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-[32px] text-light-on-surface-variant">
              receipt_long
            </span>
            <p className="font-headline text-headline-sm text-light-on-surface">
              No sales match your filters
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Try clearing your search or selecting a different date range or status.
            </p>
          </div>
        )}

        <Pagination
          totalItems={totalSalesCount}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="transactions"
        />
      </section>

      <SaleDetailsDrawer
        saleId={drawerSaleId ?? null}
        openReceiveInitially={openPayOnMount}
        openPrintInitially={openPrintOnMount}
        onClose={() => navigate('/sales')}
      />

      <FarmerAdvanceModal
        open={advanceModalOpen}
        onClose={() => setAdvanceModalOpen(false)}
        farmer={null}
        allowSelectFarmer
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
        title={`Delete Sale ${deleteTarget?.id ?? ''}`}
        description={
          deleteTarget ? (
            <>
              Permanently delete sale <strong>{deleteTarget.id}</strong> ({deleteTarget.customerName})?
              {deleteTarget.status === 'Posted'
                ? ' Sold stock quantities, customer Khata balance, and linked payments will be rolled back.'
                : ' This record will be permanently removed.'}
            </>
          ) : null
        }
      />
    </>
  );
};
