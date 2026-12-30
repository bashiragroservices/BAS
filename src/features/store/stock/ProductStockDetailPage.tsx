import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { stockService } from '@/services/stockService';
import { PageSizeOption, StockMovement } from '@/types/domain';
import { formatPKR, parseDisplayDateToIso, todayIsoDate } from '@/lib/formatters';
import { openingStockSchema, stockAdjustmentSchema } from '@/lib/validators';
import { downloadCsv } from '@/lib/csvExport';
import { triggerBrowserPrint } from '@/lib/printUtils';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { Pagination } from '@/components/ui/Pagination';

export const ProductStockDetailPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const openAdjOnMount = Boolean(
    (location.state as { openAdjustment?: boolean } | null)?.openAdjustment,
  );
  const [moreOpen, setMoreOpen] = useState(false);
  const [adjOpen, setAdjOpen] = useState(false);
  const [editingAdj, setEditingAdj] = useState<StockMovement | null>(null);
  const [deleteAdjTarget, setDeleteAdjTarget] = useState<StockMovement | null>(null);
  const [deletingAdj, setDeletingAdj] = useState(false);
  const [deleteAdjErr, setDeleteAdjErr] = useState<string | null>(null);
  const [deleteProductOpen, setDeleteProductOpen] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [deleteProductErr, setDeleteProductErr] = useState<string | null>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  // Filters & Pagination for Movements
  const [periodFilter, setPeriodFilter] = useState('all');
  const [refSearch, setRefSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  // Adjustment modal fields
  const [adjQty, setAdjQty] = useState('1');
  const [adjReason, setAdjReason] = useState('Damaged / Spoilage');
  const [adjDate, setAdjDate] = useState(() => todayIsoDate());
  const [adjErr, setAdjErr] = useState<string | null>(null);

  // Opening Stock modal fields
  const [openingOpen, setOpeningOpen] = useState(false);
  const [openQty, setOpenQty] = useState('1');
  const [openCost, setOpenCost] = useState('');
  const [openDate, setOpenDate] = useState(() => todayIsoDate());
  const [openNotes, setOpenNotes] = useState('Opening product inventory balance');
  const [openErr, setOpenErr] = useState<string | null>(null);
  const [savingOpening, setSavingOpening] = useState(false);

  const { data: product } = useQuery({
    queryKey: ['product', code],
    queryFn: () => (code ? stockService.getProductByCode(code) : Promise.resolve(undefined)),
    enabled: Boolean(code),
  });

  useEffect(() => {
    setPage(1);
  }, [code, refSearch, typeFilter, dateFilter, periodFilter]);

  const { data: movementsPage } = useQuery({
    queryKey: [
      'stock-movements',
      'paginated',
      code,
      page,
      pageSize,
      refSearch,
      typeFilter,
      dateFilter,
      periodFilter,
    ],
    queryFn: () =>
      stockService.listMovementsPaginated(code!, {
        page,
        limit: pageSize,
        search: refSearch,
        type: typeFilter,
        date: dateFilter,
        period: periodFilter,
      }),
    enabled: Boolean(code),
    placeholderData: keepPreviousData,
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['stock-movements', code],
    queryFn: () => stockService.listMovements(code),
    enabled: Boolean(code),
  });

  useEffect(() => {
    if (openAdjOnMount) setAdjOpen(true);
  }, [openAdjOnMount]);

  useEffect(() => {
    if (!moreOpen) return;
    const onOut = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('click', onOut);
    return () => document.removeEventListener('click', onOut);
  }, [moreOpen]);

  const pagedMovements = movementsPage?.items ?? [];
  const totalMovementsCount = movementsPage?.total ?? 0;
  const availableMonths = movementsPage?.summary?.months ?? [];
  const currentMonthLabel = new Date().toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
  });

  if (!product) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center">
        <p className="font-headline text-headline-md">Product not found.</p>
        <Link to="/stock" className="mt-3 inline-block text-light-primary hover:underline">
          Back to Stock Management
        </Link>
      </div>
    );
  }

  const totalIn = movementsPage?.summary?.totalIn ?? 0;
  const totalOut = movementsPage?.summary?.totalOut ?? 0;
  const netChange = movementsPage?.summary?.netChange ?? 0;
  const stockValue = product.availableQty * product.purchasePrice;
  const stockLabel =
    product.availableQty <= 0
      ? 'Out of Stock'
      : product.availableQty <= product.minStock
        ? 'Low Stock'
        : 'In Stock';

  const scaleMax = Math.max(product.availableQty, product.minStock * 2, 100);
  const stockBarPct = Math.min(100, Math.round((product.availableQty / scaleMax) * 100));
  const minMarkerPct = Math.min(95, Math.max(5, Math.round((product.minStock / scaleMax) * 100)));

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjErr(null);
    if (editingAdj?.type === 'Opening') {
      const q = Number(adjQty);
      if (!Number.isFinite(q) || q <= 0) {
        setAdjErr('Opening stock quantity must be greater than zero');
        return;
      }
      if (!adjReason.trim()) {
        setAdjErr('Description is required');
        return;
      }
      try {
        await stockService.updateAdjustment(product.code, editingAdj.id, {
          qty: q,
          reason: adjReason.trim(),
        });
        await queryClient.invalidateQueries();
        setEditingAdj(null);
        setAdjOpen(false);
        showToast('Opening stock entry updated and balances recalculated', 'success');
      } catch (err) {
        setAdjErr(err instanceof Error ? err.message : 'Unable to update opening stock');
      }
      return;
    }

    const parsed = stockAdjustmentSchema.safeParse({
      type: 'Reduce Stock (−)',
      quantity: adjQty,
      reason: adjReason,
    });
    if (!parsed.success) {
      setAdjErr(parsed.error.issues[0]?.message || 'Invalid adjustment');
      return;
    }
    try {
      if (editingAdj) {
        await stockService.updateAdjustment(product.code, editingAdj.id, {
          qty: parsed.data.quantity,
          reason: parsed.data.reason,
        });
        await queryClient.invalidateQueries();
        setEditingAdj(null);
        setAdjOpen(false);
        showToast('Stock adjustment updated and balances recalculated', 'success');
      } else {
        await stockService.adjustStock(
          product.code,
          'Reduce Stock (−)',
          parsed.data.quantity,
          parsed.data.reason,
        );
        await queryClient.invalidateQueries();
        setAdjOpen(false);
        showToast('Stock loss / shrinkage write-off applied to ledger!', 'success');
      }
    } catch (err) {
      setAdjErr(err instanceof Error ? err.message : 'Unable to save stock adjustment');
    }
  };

  const handleOpeningSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpenErr(null);
    const parsed = openingStockSchema.safeParse({
      qty: openQty,
      unitCost: openCost.trim() === '' ? undefined : openCost,
      date: openDate,
      notes: openNotes,
    });
    if (!parsed.success) {
      setOpenErr(parsed.error.issues[0]?.message || 'Invalid opening stock values');
      return;
    }
    setSavingOpening(true);
    try {
      await stockService.addOpeningStock(product.code, {
        qty: parsed.data.qty,
        ...(parsed.data.unitCost !== undefined ? { unitCost: parsed.data.unitCost } : {}),
        date: parsed.data.date,
        notes: parsed.data.notes,
      });
      await queryClient.invalidateQueries();
      setOpeningOpen(false);
      showToast(`Added ${parsed.data.qty} ${product.unit} opening stock to ${product.name}`, 'success');
    } catch (err) {
      setOpenErr(err instanceof Error ? err.message : 'Unable to add opening stock');
    } finally {
      setSavingOpening(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `stock_movements_${product.code}.csv`,
      ['Date', 'Reference', 'Movement Type', 'Party / Description', 'Stock In', 'Stock Out', 'Balance'],
      movements.map((m) => [
        m.date,
        m.reference,
        m.type,
        m.partyOrDescription,
        m.qtyIn,
        m.qtyOut,
        m.balanceAfter,
      ]),
    );
    showToast(`Exported stock_movements_${product.code}.csv`, 'success');
  };

  const handleToggleStatus = async () => {
    const updated = await stockService.toggleStatus(product.code);
    await queryClient.invalidateQueries();
    setMoreOpen(false);
    showToast(`Product status changed to ${updated?.status ?? 'toggled'}`, 'info');
  };

  return (
    <>
      {/* Product Identity Header */}
      <section aria-label="Product Identity Header" className="flex flex-col gap-3">
        <div className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-md bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">eco</span>
            </div>
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-headline text-headline-lg text-light-on-surface">
                  {product.name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full whitespace-nowrap font-label text-label-md ${
                    stockLabel === 'In Stock'
                      ? 'bg-secondary-95 text-light-on-secondary-container'
                      : stockLabel === 'Low Stock'
                        ? 'bg-tertiary-95 text-light-on-tertiary-container'
                        : 'bg-error-95 text-error-30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      stockLabel === 'In Stock'
                        ? 'bg-agriculture-green'
                        : stockLabel === 'Low Stock'
                          ? 'bg-harvest-amber'
                          : 'bg-error'
                    }`}
                  />
                  <span>{stockLabel}</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-light-on-surface-variant">
                <span className="font-body text-body-sm">
                  Product Code: <strong className="font-label text-light-on-surface">{product.code}</strong>
                </span>
                <span className="text-light-outline-strong">•</span>
                <span className="font-body text-body-sm">
                  Brand: <strong className="font-label text-light-on-surface">{product.brand}</strong>
                </span>
                <span className="text-light-outline-strong">•</span>
                <span className="font-body text-body-sm">
                  Category: <strong className="font-label text-light-on-surface">{product.category}</strong>
                </span>
                <span className="text-light-outline-strong">•</span>
                <span className="font-body text-body-sm">
                  Packing: <strong className="font-label text-light-on-surface">{product.packing}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <Link
              to={`/stock/${product.code}/edit`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                edit
              </span>
              <span className="font-label text-label-lg">Edit Product</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setOpenQty('1');
                setOpenCost(product.purchasePrice > 0 ? String(product.purchasePrice) : '');
                setOpenDate(todayIsoDate());
                setOpenNotes('Opening product inventory balance');
                setOpenErr(null);
                setOpeningOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">inventory_2</span>
              <span className="font-label text-label-lg">Add Opening Stock</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingAdj(null);
                setAdjQty('1');
                setAdjReason('Damaged / Spoilage');
                setAdjDate(todayIsoDate());
                setAdjErr(null);
                setAdjOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                tune
              </span>
              <span className="font-label text-label-lg">Damage / Loss Write-Off</span>
            </button>

            <div ref={moreRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-label="More Actions"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">more_vert</span>
              </button>
              {moreOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-light-surface border border-light-outline rounded-md shadow-sm py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      triggerBrowserPrint();
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">print</span>
                    <span>Print Stock Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      handleExportCsv();
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    <span>Export History (CSV)</span>
                  </button>
                  <div className="my-1 border-t border-light-outline" />
                  <button
                    type="button"
                    onClick={handleToggleStatus}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-error-30 hover:bg-error-95 flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">block</span>
                    <span>{product.status === 'Active' ? 'Mark Inactive' : 'Mark Active'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setDeleteProductErr(null);
                      setDeleteProductOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-error-30 hover:bg-error-95 flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                    <span>Delete Product</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center no-print">
          <Link
            to="/stock"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span className="font-label text-label-md">Back to Stock Management</span>
          </Link>
        </div>
      </section>

      {/* Stock Overview Cards */}
      <section
        aria-label="Stock Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-primary/40 rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Available Stock
            </span>
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {product.availableQty} {product.unit}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Current available quantity
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">inventory_2</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Total Purchased
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {totalIn} {product.unit}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Total posted purchases
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">south_west</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Total Sold
            </span>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {totalOut} {product.unit}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Total posted sales
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">north_east</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Current Stock Value
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(stockValue)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              At configured valuation
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
        </article>
      </section>

      {/* Product Information & Stock Level */}
      <section
        aria-label="Product Information and Stock Level"
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch"
      >
        <article className="lg:col-span-2 bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5">
          <header className="flex items-center justify-between gap-4 border-b border-light-outline pb-4">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Product Information
            </h2>
            <Link
              to={`/stock/${product.code}/edit`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 no-print"
            >
              <span className="material-symbols-outlined text-[16px]">edit</span>
              <span className="font-label text-label-md">Edit Product</span>
            </Link>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <dl className="flex flex-col gap-3">
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Product Name
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {product.name}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Product Code
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {product.code}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">Category</dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {product.category}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="font-body text-body-sm text-light-on-surface-variant">Brand</dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {product.brand}
                </dd>
              </div>
            </dl>

            <dl className="flex flex-col gap-3">
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">Packing</dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {product.packing}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Stock Unit
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {product.unit}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Minimum Stock Level
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface tabular-nums text-right">
                  {product.minStock} {product.unit}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Product Status
                </dt>
                <dd className="text-right">
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                    {product.status}
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          {/* Default Pricing Block */}
          <div className="bg-light-surface-variant border border-light-outline rounded p-4 flex flex-col gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center justify-between sm:justify-start sm:gap-3">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Default Purchase Price:
                </span>
                <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {formatPKR(product.purchasePrice)} / {product.unit}
                </span>
              </div>
              <div className="flex items-center justify-between sm:justify-start sm:gap-3">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Default Sale Price:
                </span>
                <span className="font-headline text-headline-sm text-light-on-primary-container tabular-nums">
                  {formatPKR(product.salePrice)} / {product.unit}
                </span>
              </div>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Default rates apply to new entries; historical transactions retain their posted
              invoice rates.
            </p>
          </div>
        </article>

        {/* Right 1/3: Stock Status & Reorder Information */}
        <article className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2 border-b border-light-outline pb-4">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Stock Status
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full whitespace-nowrap font-label text-label-md ${
                  stockLabel === 'In Stock'
                    ? 'bg-secondary-95 text-light-on-secondary-container'
                    : stockLabel === 'Low Stock'
                      ? 'bg-tertiary-95 text-light-on-tertiary-container'
                      : 'bg-error-95 text-error-30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    stockLabel === 'In Stock'
                      ? 'bg-agriculture-green'
                      : stockLabel === 'Low Stock'
                        ? 'bg-harvest-amber'
                        : 'bg-error'
                  }`}
                />
                <span>{stockLabel}</span>
              </span>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-0.5">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Current Stock
                </span>
                <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                  {product.availableQty} {product.unit}
                </span>
              </div>
              <div className="p-3 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-0.5">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Minimum Level
                </span>
                <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                  {product.minStock} {product.unit}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="relative h-3 w-full rounded-full bg-light-surface-variant border border-light-outline overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    stockLabel === 'Out of Stock'
                      ? 'bg-error'
                      : stockLabel === 'Low Stock'
                        ? 'bg-harvest-amber'
                        : 'bg-agriculture-green'
                  }`}
                  style={{ width: `${stockBarPct}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-deep-forest-navy"
                  style={{ left: `${minMarkerPct}%` }}
                  title={`Minimum Stock Level: ${product.minStock} ${product.unit}`}
                />
              </div>
              <div className="flex items-center justify-between text-light-on-surface-variant">
                <span className="font-label text-label-sm">0 {product.unit}</span>
                <span className="font-label text-label-sm text-light-on-surface">
                  Min Marker: {product.minStock} {product.unit}
                </span>
              </div>
            </div>
          </div>

          <div
            className={`p-3.5 rounded border flex items-start gap-2.5 ${
              stockLabel === 'In Stock'
                ? 'bg-secondary-95/50 border-agriculture-green/30 text-light-on-secondary-container'
                : stockLabel === 'Low Stock'
                  ? 'bg-tertiary-95 border-harvest-amber/40 text-light-on-tertiary-container'
                  : 'bg-error-95 border-error/30 text-error-30'
            }`}
          >
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
              {stockLabel === 'In Stock'
                ? 'check_circle'
                : stockLabel === 'Low Stock'
                  ? 'warning'
                  : 'error'}
            </span>
            <p className="font-body text-body-sm text-pretty">
              {stockLabel === 'In Stock'
                ? 'Stock is currently above the minimum required level.'
                : stockLabel === 'Low Stock'
                  ? 'Stock is below or near minimum threshold. Consider reordering.'
                  : 'Product is completely out of stock. Create a purchase to replenish.'}
            </p>
          </div>
        </article>
      </section>

      {/* Stock Movement History + Recent Activity */}
      <section
        aria-label="Stock Movement History and Recent Activity"
        className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start"
      >
        {/* Left 3/4 */}
        <div className="xl:col-span-3 flex flex-col gap-4">
          {/* Stock Movement Summary */}
          <div className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 flex-1">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Total Stock In
                </span>
                <span className="font-headline text-headline-md text-light-on-secondary-container tabular-nums">
                  +{totalIn} {product.unit}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 border-t pt-3 sm:border-t-0 sm:pt-0 sm:border-l border-light-outline sm:pl-4">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Total Stock Out
                </span>
                <span className="font-headline text-headline-md text-error-30 tabular-nums">
                  -{totalOut} {product.unit}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 border-t pt-3 sm:border-t-0 sm:pt-0 sm:border-l border-light-outline sm:pl-4">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Net Stock Change
                </span>
                <span className="font-headline text-headline-md text-light-primary tabular-nums">
                  {netChange >= 0 ? `+${netChange}` : netChange} {product.unit}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="summary-range"
                className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
              >
                Period:
              </label>
              <select
                id="summary-range"
                value={periodFilter}
                onChange={(e) => {
                  setPeriodFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
              >
                <option value="all">All Posted History</option>
                <option value="30d">Last 30 Days</option>
                <option value="month">This Month ({currentMonthLabel})</option>
              </select>
            </div>
          </div>

          {/* Stock Movement History Card */}
          <article className="bg-light-surface border border-light-outline rounded-md overflow-hidden">
            <header className="p-5 border-b border-light-outline flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Stock Movement History
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Track every purchase, sale and adjustment affecting this product.
                  </p>
                </div>
                <span className="font-label text-label-md text-light-on-surface-variant">
                  {totalMovementsCount} posted movements
                </span>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                <div className="relative flex-1 min-w-0 w-full sm:min-w-[200px]">
                  <label htmlFor="ref-search" className="sr-only">
                    Search by reference number
                  </label>
                  <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    search
                  </span>
                  <input
                    id="ref-search"
                    type="search"
                    value={refSearch}
                    onChange={(e) => {
                      setRefSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by reference number or party..."
                    className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
                  />
                </div>

                <select
                  aria-label="Movement Type"
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
                >
                  <option value="all">All Movements</option>
                  <option value="Opening Stock">Opening Stock</option>
                  <option value="Purchase">Purchase</option>
                  <option value="Sale">Sale</option>
                  <option value="Aarat Advance">Farmer Advance (Seed/Fert/Pest)</option>
                  <option value="Payroll">Payroll Issue</option>
                  <option value="Stock Adjustment">Stock Adjustment</option>
                  <option value="Reversal">Reversal</option>
                </select>

                <select
                  aria-label="Date range"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
                >
                  <option value="all">All Dates</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-variant border-b border-light-outline">
                  <tr>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Date
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Reference Number
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Movement Type
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Party / Description
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Stock In
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Stock Out
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Available Balance
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap no-print">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline">
                  {pagedMovements.map((m) => (
                    <tr
                      key={m.id}
                      className="hover:bg-light-surface-variant/60 transition-colors duration-state-change"
                    >
                      <td className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {m.date}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-label text-label-lg text-light-primary">
                          {m.reference}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${
                            m.type === 'Purchase'
                              ? 'bg-secondary-95 text-light-on-secondary-container'
                              : m.type === 'Sale'
                                ? 'bg-tertiary-95 text-light-on-tertiary-container'
                                : 'bg-primary-95 text-light-on-primary-container'
                          }`}
                        >
                          {m.type === 'Opening' ? 'Opening Stock' : m.type}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-md text-light-on-surface whitespace-nowrap">
                        {m.partyOrDescription}
                      </td>
                      <td className="px-4 py-3.5 text-right font-label text-label-lg text-light-on-secondary-container tabular-nums whitespace-nowrap">
                        {m.qtyIn > 0 ? `+${m.qtyIn} ${product.unit}` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-label text-label-lg text-error-30 tabular-nums whitespace-nowrap">
                        {m.qtyOut > 0 ? `-${m.qtyOut} ${product.unit}` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                        {m.balanceAfter} {product.unit}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap no-print">
                        {m.type === 'Adjustment' || m.type === 'Opening' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAdj(m);
                                setAdjQty(
                                  String(
                                    m.type === 'Opening'
                                      ? m.qtyIn || 1
                                      : m.qtyOut || m.qtyIn || 1,
                                  ),
                                );
                                setAdjReason(m.partyOrDescription);
                                setAdjDate(parseDisplayDateToIso(m.date) || todayIsoDate());
                                setAdjErr(null);
                                setAdjOpen(true);
                              }}
                              className="px-2 py-1 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-md cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteAdjErr(null);
                                setDeleteAdjTarget(m);
                              }}
                              className="px-2 py-1 rounded bg-light-surface border border-light-outline text-error-30 hover:bg-error-95 font-label text-label-md cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (m.type === 'Purchase') navigate(`/purchases/${m.reference}`);
                              else if (m.type === 'Sale') navigate(`/sales/${m.reference}`);
                              else if (m.type === 'Aarat Advance') navigate('/aarat/farmers');
                              else if (m.type === 'Payroll') navigate('/payroll');
                              else showToast('Opening stock balance entry', 'info');
                            }}
                            className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
                          >
                            View
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              totalItems={totalMovementsCount}
              pageSize={pageSize}
              currentPage={page}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              itemLabel="posted movements"
            />
          </article>
        </div>

        {/* Right 1/4: Recent Activity */}
        <aside
          aria-label="Recent Activity"
          className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col gap-4"
        >
          <header className="border-b border-light-outline pb-3.5 flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Recent Activity
            </h2>
            <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
              history
            </span>
          </header>

          <ul className="flex flex-col gap-4">
            {movements.slice(0, 4).map((m) => (
              <li key={m.id} className="flex items-start gap-3">
                <span
                  className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                    m.qtyIn > 0
                      ? 'bg-agriculture-green'
                      : m.qtyOut > 0
                        ? 'bg-harvest-amber'
                        : 'bg-light-primary'
                  }`}
                />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-body text-body-sm text-light-on-surface">
                    {m.type} recorded —{' '}
                    {m.qtyIn > 0 ? `${m.qtyIn} ${product.unit} added` : `${m.qtyOut} ${product.unit} sold`}
                    .
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {m.date} • {m.reference}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      {/* Stock Adjustment Modal */}
      <Modal
        open={openingOpen}
        onClose={() => setOpeningOpen(false)}
        title={`Add Opening Stock — ${product.name}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleOpeningSubmit} className="flex flex-col gap-4" noValidate>
          {openErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {openErr}
            </div>
          )}

          <div className="px-3.5 py-2.5 rounded bg-primary-99 border border-light-primary/25 font-body text-body-sm text-light-on-primary-container">
            Brought-forward opening inventory adds stock immediately without updating any Supplier payable or Cash in Hand.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="open-qty"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Opening Quantity ({product.unit})
              </label>
              <input
                id="open-qty"
                type="number"
                min={0.01}
                step="any"
                value={openQty}
                onChange={(e) => setOpenQty(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="open-cost"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Unit Cost (PKR, Optional)
              </label>
              <input
                id="open-cost"
                type="number"
                min={0}
                step="any"
                value={openCost}
                onChange={(e) => setOpenCost(e.target.value)}
                placeholder={String(product.purchasePrice)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="open-date"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                As-of Date
              </label>
              <input
                id="open-date"
                type="date"
                value={openDate}
                onChange={(e) => setOpenDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="open-notes"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Notes
              </label>
              <input
                id="open-notes"
                type="text"
                value={openNotes}
                onChange={(e) => setOpenNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>

          <footer className="pt-3 border-t border-light-outline flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setOpeningOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingOpening}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer disabled:opacity-60"
            >
              {savingOpening ? 'Saving...' : 'Save Opening Stock'}
            </button>
          </footer>
        </form>
      </Modal>

      <Modal
        open={adjOpen}
        onClose={() => {
          setEditingAdj(null);
          setAdjOpen(false);
        }}
        title={
          editingAdj
            ? editingAdj.type === 'Opening'
              ? `Edit Opening Stock — ${product.name}`
              : `Edit Adjustment ${editingAdj.reference}`
            : 'Stock Adjustment'
        }
        subtitle="Creates a recorded stock movement and audit entry."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAdjustSubmit} className="flex flex-col gap-4">
          {adjErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {adjErr}
            </div>
          )}
          <div>
            <label
              htmlFor="adj-product"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Product
            </label>
            <input
              id="adj-product"
              type="text"
              readOnly
              value={`${product.name} (${product.code})`}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-body text-body-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="adj-direction"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Adjustment Type
              </label>
              <input
                id="adj-direction"
                type="text"
                readOnly
                value={editingAdj?.type === 'Opening' ? 'Opening Stock (+)' : 'Reduce Stock (−)'}
                className="w-full px-3.5 py-2.5 rounded bg-light-background border border-light-outline text-light-on-surface-variant font-body text-body-md cursor-not-allowed"
              />
            </div>
            <div>
              <label
                htmlFor="adj-qty"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Quantity ({product.unit})
              </label>
              <input
                id="adj-qty"
                type="number"
                min={1}
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="adj-reason"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Reason
              </label>
              <select
                id="adj-reason"
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Opening product inventory balance">
                  Opening product inventory balance
                </option>
                <option value="Physical Count Correction">Physical Count Correction</option>
                <option value="Damaged / Spoilage">Damaged / Spoilage</option>
                <option value="Expired Stock">Expired Stock</option>
                <option value="Sample / Promo">Sample / Promo</option>
                {![
                  'Opening product inventory balance',
                  'Physical Count Correction',
                  'Damaged / Spoilage',
                  'Expired Stock',
                  'Sample / Promo',
                ].includes(adjReason) && <option value={adjReason}>{adjReason}</option>}
              </select>
            </div>
            <div>
              <label
                htmlFor="adj-date"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Date
              </label>
              <input
                id="adj-date"
                type="date"
                value={adjDate}
                onChange={(e) => setAdjDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>

          <footer className="pt-3 border-t border-light-outline flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEditingAdj(null);
                setAdjOpen(false);
              }}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
            >
              {editingAdj ? 'Update Adjustment' : 'Save Adjustment'}
            </button>
          </footer>
        </form>
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteAdjTarget)}
        onClose={() => {
          setDeleteAdjTarget(null);
          setDeleteAdjErr(null);
        }}
        onConfirm={async () => {
          if (!deleteAdjTarget) return;
          setDeletingAdj(true);
          setDeleteAdjErr(null);
          try {
            await stockService.deleteAdjustment(product.code, deleteAdjTarget.id);
            await queryClient.invalidateQueries();
            setDeleteAdjTarget(null);
            showToast('Stock adjustment deleted and stock restored', 'success');
          } catch (err) {
            setDeleteAdjErr(err instanceof Error ? err.message : 'Unable to delete adjustment');
          } finally {
            setDeletingAdj(false);
          }
        }}
        loading={deletingAdj}
        error={deleteAdjErr}
        title={`Delete Stock Adjustment ${deleteAdjTarget?.reference ?? ''}`}
        description="Deleting this write-off will restore the reduced quantity back into available product stock."
      />

      <ConfirmDeleteModal
        open={deleteProductOpen}
        onClose={() => {
          setDeleteProductOpen(false);
          setDeleteProductErr(null);
        }}
        onConfirm={async () => {
          setDeletingProduct(true);
          setDeleteProductErr(null);
          try {
            await stockService.deleteProduct(product.code);
            await queryClient.invalidateQueries();
            setDeleteProductOpen(false);
            showToast(`Deleted product ${product.name}`, 'success');
            navigate('/stock');
          } catch (err) {
            setDeleteProductErr(err instanceof Error ? err.message : 'Unable to delete product');
          } finally {
            setDeletingProduct(false);
          }
        }}
        loading={deletingProduct}
        error={deleteProductErr}
        title={`Delete Product ${product.code}`}
        description={
          <>
            Permanently delete <strong>{product.name}</strong> ({product.code})? Products referenced
            by purchases or sales cannot be deleted until those transactions are removed.
          </>
        }
      />
    </>
  );
};
