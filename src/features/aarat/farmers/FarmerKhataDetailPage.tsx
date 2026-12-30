import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { khataService } from '@/services/khataService';
import { FarmerAdvance, KhataLedgerEntry, PageSizeOption, PaymentMethod } from '@/types/domain';
import { formatPKR, parseDisplayDateToIso, roundPKR, todayIsoDate } from '@/lib/formatters';
import { paymentSchema } from '@/lib/validators';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { EditPaymentModal, EditablePayment } from '@/components/ui/EditPaymentModal';
import { Pagination } from '@/components/ui/Pagination';
import { PrintPreviewModal } from '@/components/print/PrintPreviewModal';
import { A4FarmerKhataStatement } from '@/components/print/A4FarmerKhataStatement';
import { FarmerAdvanceModal } from './FarmerAdvanceModal';

const MONTH_MAP: Record<string, string> = {
  Jan: '01',
  Feb: '02',
  Mar: '03',
  Apr: '04',
  May: '05',
  Jun: '06',
  Jul: '07',
  Aug: '08',
  Sep: '09',
  Oct: '10',
  Nov: '11',
  Dec: '12',
};

function toIsoDate(d: string): string {
  const parts = d.trim().split(/\s+/);
  if (parts.length !== 3) return '';
  const m = MONTH_MAP[parts[1].slice(0, 3)];
  if (!m) return '';
  return `${parts[2]}-${m}-${parts[0].padStart(2, '0')}`;
}

export const FarmerKhataDetailPage: React.FC = () => {
  const { code = 'FRM-001' } = useParams<{ code: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();

  const openPayOnMount = Boolean((location.state as { openPay?: boolean } | null)?.openPay);

  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const [fromDate, setFromDate] = useState('2025-01-01');
  const [toDate, setToDate] = useState(() => todayIsoDate());
  const [typeFilter, setTypeFilter] = useState('all');
  const [refSearch, setRefSearch] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({
    from: '2025-01-01',
    to: todayIsoDate(),
    type: 'all',
    ref: '',
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [editingAdvance, setEditingAdvance] = useState<FarmerAdvance | null>(null);
  const [deleteAdvanceNo, setDeleteAdvanceNo] = useState<string | null>(null);
  const [deletingAdvance, setDeletingAdvance] = useState(false);
  const [deleteAdvanceErr, setDeleteAdvanceErr] = useState<string | null>(null);

  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recAmt, setRecAmt] = useState('');
  const [recDate, setRecDate] = useState(() => todayIsoDate());
  const [recMethod, setRecMethod] = useState<PaymentMethod>('Cash');
  const [recRef, setRecRef] = useState('');
  const [recNotes, setRecNotes] = useState('');
  const [recErr, setRecErr] = useState<string | null>(null);

  const [payOpen, setPayOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<KhataLedgerEntry | null>(null);
  const [deleteFarmerOpen, setDeleteFarmerOpen] = useState(false);
  const [deletingFarmer, setDeletingFarmer] = useState(false);
  const [deleteFarmerErr, setDeleteFarmerErr] = useState<string | null>(null);
  const [editingPayment, setEditingPayment] = useState<EditablePayment | null>(null);
  const [deletePaymentRef, setDeletePaymentRef] = useState<string | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [deletePaymentErr, setDeletePaymentErr] = useState<string | null>(null);

  const [payAmt, setPayAmt] = useState('');
  const [payDate, setPayDate] = useState(() => todayIsoDate());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  const { data: farmer } = useQuery({
    queryKey: ['farmer', code],
    queryFn: () => aaratService.getFarmer(code),
  });

  useEffect(() => {
    setPage(1);
  }, [code, refSearch, appliedFilters]);

  const { data: ledgerPage } = useQuery({
    queryKey: [
      'khata-entries',
      'farmer',
      'paginated',
      code,
      page,
      pageSize,
      refSearch,
      appliedFilters,
    ],
    queryFn: () =>
      aaratService.listFarmerLedgerPaginated(code, {
        page,
        limit: pageSize,
        from: appliedFilters.from,
        to: appliedFilters.to,
        type: appliedFilters.type,
        search: refSearch || appliedFilters.ref,
      }),
    placeholderData: keepPreviousData,
  });

  const { data: entries = [] } = useQuery({
    queryKey: ['khata-entries', 'farmer', code],
    queryFn: () => khataService.listLedgerEntries('farmer', code),
    enabled: printOpen,
  });

  const { data: advances = [] } = useQuery({
    queryKey: ['farmer-advances', code],
    queryFn: () => aaratService.listFarmerAdvances(code),
  });

  const { data: allAaratPurchases = [] } = useQuery({
    queryKey: ['aarat-purchases'],
    queryFn: () => aaratService.listPurchases(),
  });

  const advancesByNo = useMemo(() => {
    const map = new Map<string, FarmerAdvance>();
    for (const a of advances) {
      map.set(a.advanceNo, a);
    }
    return map;
  }, [advances]);

  const unpaidPurchases = useMemo(() => {
    if (!farmer) return [];
    return allAaratPurchases
      .filter((p) => {
        if (p.farmerCode !== farmer.code || p.status !== 'Posted') return false;
        const dedTotal = p.deductions.reduce((s, d) => s + roundPKR(d.amount), 0);
        const net = Math.max(0, roundPKR(p.grossAmount) - dedTotal);
        const advAdj = roundPKR(p.advanceAdjusted ?? 0);
        return Math.max(0, net - advAdj - roundPKR(p.paidAmount)) > 0;
      })
      .map((p) => {
        const dedTotal = p.deductions.reduce((s, d) => s + roundPKR(d.amount), 0);
        const net = Math.max(0, roundPKR(p.grossAmount) - dedTotal);
        const advAdj = roundPKR(p.advanceAdjusted ?? 0);
        return {
          ...p,
          netPayable: net,
          advanceAdjusted: advAdj,
          remaining: Math.max(0, net - advAdj - roundPKR(p.paidAmount)),
        };
      });
  }, [allAaratPurchases, farmer]);

  const totalUnpaidPurchaseBills = useMemo(
    () => unpaidPurchases.reduce((s, p) => s + p.remaining, 0),
    [unpaidPurchases],
  );
  const unbilledOpening = farmer
    ? Math.max(0, farmer.currentPayable - totalUnpaidPurchaseBills)
    : 0;

  useEffect(() => {
    if (openPayOnMount && farmer && farmer.currentPayable > 0) {
      setPayAmt(String(unbilledOpening > 0 ? unbilledOpening : 0));
      setPayOpen(true);
    }
  }, [openPayOnMount, farmer, unbilledOpening]);

  useEffect(() => {
    if (!moreOpen) return;
    const onOut = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('click', onOut);
    return () => document.removeEventListener('click', onOut);
  }, [moreOpen]);

  const filteredEntries = useMemo(() => {
    const q = (refSearch || appliedFilters.ref).trim().toLowerCase();
    const f = appliedFilters.from;
    const t = appliedFilters.to;
    const ty = appliedFilters.type;
    return entries.filter((e) => {
      const iso = toIsoDate(e.date);
      const okFrom = !f || !iso || iso >= f;
      const okTo = !t || !iso || iso <= t;
      const okType =
        ty === 'all' ||
        (ty === 'Aarat Purchase' && e.reference.startsWith('ARP')) ||
        (ty === 'Cash Advance' && e.type === 'Cash Advance') ||
        (ty === 'Items Advance' && e.type === 'Items Advance') ||
        (ty === 'Cash Recovery' && e.type === 'Cash Recovery') ||
        (ty === 'Payment' && (e.type === 'Payment' || e.reference.startsWith('PAY-'))) ||
        (ty === 'Opening' && e.type === 'Opening');
      const okQ =
        !q ||
        e.reference.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q);
      return okFrom && okTo && okType && okQ;
    });
  }, [entries, refSearch, appliedFilters]);

  const pagedEntries = ledgerPage?.items ?? [];
  const totalLedgerEntries = ledgerPage?.total ?? 0;

  if (!farmer) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center">
        <p className="font-headline text-headline-md">Farmer not found.</p>
        <Link to="/aarat/farmers" className="mt-3 inline-block text-light-primary hover:underline">
          Back to Farmers
        </Link>
      </div>
    );
  }

  const cashAdvanced = farmer.totalCashAdvanced ?? 0;
  const itemsAdvanced = farmer.totalItemsAdvanced ?? 0;
  const cropProceeds = ledgerPage?.summary?.cropProceeds ?? 0;
  const sumDebit = ledgerPage?.summary?.sumDebit ?? 0;
  const sumCredit = ledgerPage?.summary?.sumCredit ?? 0;
  const closingBalance = ledgerPage?.summary?.closingBalance ?? farmer.currentPayable;

  const parsedPayNum = Math.max(0, Number(payAmt) || 0);
  const remAfterPay = Math.max(0, unbilledOpening - parsedPayNum);
  const advanceReceivable = farmer.currentPayable < 0 ? Math.abs(farmer.currentPayable) : 0;

  const handleMakePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayErr(null);
    if (unbilledOpening <= 0) {
      setPayErr('All farmer crop bills must be paid directly in Crop Arrivals (Aarat Purchases).');
      return;
    }
    const parsed = paymentSchema(unbilledOpening).safeParse({
      amount: payAmt,
      date: payDate,
      method: payMethod,
      reference: payRef,
    });
    if (!parsed.success) {
      setPayErr(parsed.error.issues[0]?.message || 'Invalid payment');
      return;
    }
    try {
      await aaratService.makeFarmerPayment(farmer.code, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        reference: parsed.data.reference,
      });
      await queryClient.invalidateQueries();
      setPayOpen(false);
      setPayAmt('');
      setPayRef('');
      showToast(
        `Settled ${formatPKR(parsed.data.amount)} of ${farmer.name}'s opening balance!`,
        'success',
      );
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to record opening balance settlement');
    }
  };

  const handleCashRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecErr(null);
    const parsed = paymentSchema(advanceReceivable).safeParse({
      amount: recAmt,
      date: recDate,
      method: recMethod,
      reference: recRef,
      notes: recNotes,
    });
    if (!parsed.success) {
      setRecErr(parsed.error.issues[0]?.message || 'Invalid recovery amount');
      return;
    }
    try {
      await aaratService.recordFarmerRecovery(farmer.code, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        reference: parsed.data.reference,
        notes: parsed.data.notes,
      });
      await queryClient.invalidateQueries();
      setRecoveryOpen(false);
      setRecAmt('');
      setRecRef('');
      setRecNotes('');
      showToast(`Recovered ${formatPKR(parsed.data.amount)} advance from ${farmer.name}`, 'success');
    } catch (err) {
      setRecErr(err instanceof Error ? err.message : 'Unable to record advance recovery');
    }
  };

  const selectedAdvanceDetail = selectedTx?.reference.startsWith('FAV-')
    ? advancesByNo.get(selectedTx.reference)
    : undefined;

  return (
    <>
      {/* Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link
          to="/aarat/farmers"
          className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Back to Farmers</span>
        </Link>
        <span className="font-body text-body-sm text-light-on-surface-variant">
          Aarat Trading · Farmer Cash, Agri-Input Advances &amp; Crop Ledger
        </span>
      </div>

      {/* Standing Comparison Alert Banner */}
      {farmer.currentPayable < 0 ? (
        <div className="px-4 py-3.5 rounded-md bg-tertiary-95 border border-harvest-amber/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[22px] text-tertiary-40">
              warning_amber
            </span>
            <div className="flex flex-col">
              <span className="font-headline text-headline-sm text-tertiary-40">
                Farmer Has Taken {formatPKR(advanceReceivable)} More Than Crop Value
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                {farmer.name} currently owes <strong>{formatPKR(advanceReceivable)}</strong> in
                combined cash + agri-input advances. This will automatically deduct when they bring
                their next harvest crop, or you can record a Cash Recovery.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setRecAmt(String(advanceReceivable));
              setRecErr(null);
              setRecoveryOpen(true);
            }}
            className="px-3.5 py-2 rounded bg-light-surface border border-harvest-amber text-tertiary-40 hover:bg-tertiary-90/40 font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            Record Cash Recovery
          </button>
        </div>
      ) : farmer.currentPayable > 0 ? (
        <div className="px-4 py-3.5 rounded-md bg-secondary-95 border border-agriculture-green/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[22px] text-agriculture-green">
              check_circle
            </span>
            <div className="flex flex-col">
              <span className="font-headline text-headline-sm text-light-on-secondary-container">
                Crop Exceeded Advances — Net Payable to Farmer: {formatPKR(farmer.currentPayable)}
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                {farmer.name}&apos;s delivered crop value exceeds all cash and input advances taken.
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Farmer Account Header Card */}
      <section
        aria-label="Farmer Account Header"
        className="bg-light-surface border border-light-outline rounded-md p-4 sm:p-6 flex flex-col gap-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3 sm:gap-4 min-w-0">
            <div className="w-12 h-12 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-headline-md flex items-center justify-center shrink-0">
              {farmer.initials}
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 id="frm-name" className="font-headline text-headline-lg text-light-on-surface">
                  {farmer.name}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
                  <span>{farmer.status}</span>
                </span>
              </div>
              <p className="font-label text-label-md text-light-on-surface flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px] text-light-primary">
                  location_on
                </span>
                <span>
                  {[farmer.village, farmer.tehsil].filter(Boolean).join(', ') || 'No village specified'}
                </span>
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Arhat Farmer Khata — Cash Advances, Store Agri-Inputs &amp; Harvest Crop Settlements
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 relative no-print">
            <button
              type="button"
              onClick={() => {
                setEditingAdvance(null);
                setAdvanceModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">outbound</span>
              <span className="font-label text-label-lg">Give Advance (Cash / Items)</span>
            </button>

            <Link
              to={`/aarat/purchases/new?farmer=${farmer.code}`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-secondary-95 border border-agriculture-green/40 text-light-on-secondary-container hover:bg-secondary-90 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">scale</span>
              <span className="font-label text-label-lg">Receive Crop</span>
            </Link>

            {farmer.currentPayable > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPayAmt(String(unbilledOpening));
                  setPayErr(null);
                  setPayOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-light-primary">
                  payments
                </span>
                <span className="font-label text-label-lg">Pay Balance</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                print
              </span>
              <span className="font-label text-label-lg">Print Statement</span>
            </button>

            <div ref={moreRef} className="relative">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant whitespace-nowrap cursor-pointer"
              >
                <span className="font-label text-label-lg">More Actions</span>
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                  expand_more
                </span>
              </button>
              {moreOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-light-surface border border-light-outline rounded-md shadow-md z-30 py-1">
                  <Link
                    to={`/aarat/farmers/${farmer.code}/edit`}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px]">edit</span>
                    <span>Edit Farmer Profile</span>
                  </Link>
                  <Link
                    to="/aarat/purchases"
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px]">scale</span>
                    <span>View Crop Arrivals</span>
                  </Link>
                  <div className="my-1 border-t border-light-outline" />
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setDeleteFarmerErr(null);
                      setDeleteFarmerOpen(true);
                    }}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-error-30 hover:bg-error-95 flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                    <span>Delete Farmer</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-light-outline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Farmer Code
            </span>
            <span className="font-label text-label-lg text-light-on-surface tabular-nums">
              {farmer.code}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Father / Guardian
            </span>
            <span className="font-body text-body-md text-light-on-surface">
              {farmer.fatherName || '—'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Phone Number
            </span>
            <span className="font-body text-body-md text-light-on-surface tabular-nums">
              {farmer.phone}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">CNIC</span>
            <span className="font-body text-body-md text-light-on-surface tabular-nums">
              {farmer.cnic || '—'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Village / Chak
            </span>
            <span className="font-body text-body-md text-light-on-surface">{farmer.village}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Tehsil / District
            </span>
            <span className="font-body text-body-md text-light-on-surface">
              {farmer.tehsil || '—'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Last Activity
            </span>
            <span className="font-body text-body-md text-light-on-surface tabular-nums">
              {farmer.lastPurchase}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">Notes</span>
            <span className="font-body text-body-md text-light-on-surface">
              {farmer.notes || '—'}
            </span>
          </div>
        </div>
      </section>

      {/* 4 Financial Summary Cards */}
      <section
        aria-label="Account Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Cash Given (Advances)
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">payments</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(cashAdvanced)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Money given pre-harvest
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Seed / Fert / Pest Items
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">inventory_2</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(itemsAdvanced)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Store Sales &amp; agri-inputs taken
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Crop Delivered (Proceeds)
            </span>
            <div className="w-8 h-8 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">scale</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(cropProceeds)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Net harvested crop value (after deductions)
            </span>
          </div>
        </article>

        <article
          className={`h-full bg-light-surface border rounded-md p-4 flex flex-col justify-between gap-2 ${
            farmer.currentPayable < 0
              ? 'border-agriculture-green/60'
              : farmer.currentPayable > 0
                ? 'border-error/50'
                : 'border-light-outline'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface">
              {farmer.currentPayable < 0 ? 'Advance Receivable' : 'Net Payable to Farmer'}
            </span>
            <div
              className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${
                farmer.currentPayable < 0
                  ? 'bg-secondary-95 text-agriculture-green'
                  : farmer.currentPayable > 0
                    ? 'bg-error-95 text-error-30'
                    : 'bg-light-surface-variant text-light-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span
              className={`font-metric text-metric-lg tabular-nums ${
                farmer.currentPayable < 0
                  ? 'text-agriculture-green'
                  : farmer.currentPayable > 0
                    ? 'text-error-30'
                    : 'text-light-on-surface'
              }`}
            >
              {farmer.currentPayable < 0
                ? formatPKR(Math.abs(farmer.currentPayable))
                : formatPKR(farmer.currentPayable)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {farmer.currentPayable < 0
                ? 'Farmer took MORE (owes you)'
                : farmer.currentPayable > 0
                  ? 'Farmer took LESS (you owe)'
                  : 'Account completely settled'}
            </span>
          </div>
        </article>
      </section>

      {/* Ledger Filters */}
      <section
        aria-label="Ledger Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col gap-3 no-print"
      >
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-from"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                From
              </label>
              <input
                id="filter-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-to"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                To
              </label>
              <input
                id="filter-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>

            <select
              aria-label="Transaction Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            >
              <option value="all">All Transactions</option>
              <option value="Cash Advance">Cash Advances</option>
              <option value="Items Advance">Sales &amp; Input Items Taken</option>
              <option value="Aarat Purchase">Crop Arrivals (Harvest)</option>
              <option value="Payment">Counter Payouts</option>
              <option value="Cash Recovery">Cash Recoveries</option>
              <option value="Opening">Opening Balance</option>
            </select>

            <div className="relative min-w-0 w-full sm:w-auto sm:min-w-[200px]">
              <label htmlFor="filter-ref" className="sr-only">
                Search by reference
              </label>
              <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                search
              </span>
              <input
                id="filter-ref"
                type="search"
                value={refSearch}
                onChange={(e) => {
                  setRefSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search FAV-, ARP-, PAY- ref..."
                className="w-full pl-8 pr-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAppliedFilters({
                  from: fromDate,
                  to: toDate,
                  type: typeFilter,
                  ref: refSearch,
                });
                setPage(1);
              }}
              className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              Apply Filters
            </button>
            <button
              type="button"
              onClick={() => {
                setFromDate('2025-01-01');
                setToDate(todayIsoDate());
                setTypeFilter('all');
                setRefSearch('');
                setAppliedFilters({
                  from: '2025-01-01',
                  to: todayIsoDate(),
                  type: 'all',
                  ref: '',
                });
                setPage(1);
              }}
              className="px-3.5 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface-variant font-label text-label-md cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Statement Period: {fromDate || 'All'} – {toDate || 'Present'}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Debit (−) = Cash &amp; Items taken by farmer · Credit (+) = Crop value delivered (− Adv. balance = farmer owes)
          </span>
        </div>
      </section>

      {/* Farmer Ledger Table */}
      <section
        aria-label="Farmer Ledger"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-6 pr-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Date
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Reference
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Type
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Description
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Debit (−)
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Credit (+)
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Running Standing
                </th>
                <th className="pl-3 pr-6 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap no-print">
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
                    No ledger entries match the selected filters.
                  </td>
                </tr>
              ) : (
                pagedEntries.map((e) => (
                  <tr key={e.id} className="hover:bg-light-surface-variant/60">
                    <td className="pl-6 pr-3 py-3.5 font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                      {e.date}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      {e.reference.startsWith('ARP-') ? (
                        <Link
                          to={`/aarat/purchases/${e.reference}`}
                          className="font-label text-label-lg text-light-primary hover:underline tabular-nums"
                        >
                          {e.reference}
                        </Link>
                      ) : e.reference.startsWith('INV-') || e.reference.startsWith('AAR-') ? (
                        <Link
                          to={`/sales/${e.reference}`}
                          className="font-label text-label-lg text-light-primary hover:underline tabular-nums"
                        >
                          {e.reference}
                        </Link>
                      ) : (
                        <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                          {e.reference}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                          e.type === 'Purchase'
                            ? 'bg-secondary-95 text-light-on-secondary-container'
                            : e.type === 'Cash Advance' || e.type === 'Items Advance'
                              ? 'bg-tertiary-95 text-light-on-tertiary-container'
                              : 'bg-primary-95 text-light-on-primary-container'
                        }`}
                      >
                        {e.type || 'Entry'}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 font-body text-body-md text-light-on-surface">
                      {e.description}
                    </td>
                    <td
                      className={`px-3 py-3.5 text-right font-body text-body-md tabular-nums whitespace-nowrap ${
                        e.debit > 0
                          ? 'text-error-30 font-medium'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {e.debit > 0 ? formatPKR(e.debit) : '—'}
                    </td>
                    <td
                      className={`px-3 py-3.5 text-right font-body text-body-md tabular-nums whitespace-nowrap ${
                        e.credit > 0
                          ? 'text-light-on-secondary-container font-medium'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {e.credit > 0 ? formatPKR(e.credit) : '—'}
                    </td>
                    <td
                      className={`px-3 py-3.5 text-right font-headline text-headline-sm tabular-nums whitespace-nowrap ${
                        e.runningBalance < 0
                          ? 'text-agriculture-green'
                          : e.runningBalance > 0
                            ? 'text-error-30'
                            : 'text-light-on-surface'
                      }`}
                    >
                      {e.runningBalance < 0
                        ? `${formatPKR(Math.abs(e.runningBalance))} Adv.`
                        : formatPKR(e.runningBalance)}
                    </td>
                    <td className="pl-3 pr-6 py-3.5 text-right whitespace-nowrap no-print">
                      {e.reference.startsWith('ARP-') ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/aarat/purchases/${e.reference}`)}
                          className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
                        >
                          View Crop Slip
                        </button>
                      ) : e.reference.startsWith('INV-') || e.reference.startsWith('AAR-') ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/sales/${e.reference}`)}
                          className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
                        >
                          View Sale
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedTx(e)}
                          className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-md cursor-pointer"
                        >
                          View Details
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-light-surface-variant border-t border-light-outline">
              <tr>
                <td
                  colSpan={4}
                  className="pl-6 pr-3 py-3.5 font-headline text-headline-sm text-light-on-surface"
                >
                  Statement Totals
                </td>
                <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-error-30 tabular-nums whitespace-nowrap">
                  {formatPKR(sumDebit)}
                </td>
                <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-light-on-secondary-container tabular-nums whitespace-nowrap">
                  {formatPKR(sumCredit)}
                </td>
                <td
                  className={`px-3 py-3.5 text-right font-headline text-headline-sm tabular-nums whitespace-nowrap ${
                    closingBalance < 0
                      ? 'text-agriculture-green'
                      : closingBalance > 0
                        ? 'text-error-30'
                        : 'text-light-on-surface'
                  }`}
                >
                  {closingBalance < 0
                    ? `${formatPKR(Math.abs(closingBalance))} Adv.`
                    : formatPKR(closingBalance)}
                </td>
                <td className="pl-3 pr-6 py-3.5 text-right no-print">
                  <button
                    type="button"
                    onClick={() => setPrintOpen(true)}
                    className="px-3 py-1.5 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary hover:bg-primary-99 cursor-pointer whitespace-nowrap"
                  >
                    Print Statement
                  </button>
                </td>
              </tr>
            </tfoot>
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

      {/* Farmer Advance Modal (Cash + Seed/Fert/Pest Store Items) */}
      <FarmerAdvanceModal
        open={advanceModalOpen}
        onClose={() => {
          setAdvanceModalOpen(false);
          setEditingAdvance(null);
        }}
        farmer={farmer}
        editingAdvance={editingAdvance}
      />

      {/* Cash Recovery Modal */}
      <Modal
        open={recoveryOpen}
        onClose={() => setRecoveryOpen(false)}
        title={`Record Advance Cash Recovery — ${farmer.name}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCashRecovery} className="flex flex-col gap-4">
          <div className="px-3.5 py-2.5 rounded bg-tertiary-95 border border-harvest-amber/40 font-body text-body-sm text-light-on-surface">
            Farmer currently owes <strong>{formatPKR(advanceReceivable)}</strong> in advance balance.
          </div>

          {recErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {recErr}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rec-date"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Date
              </label>
              <input
                id="rec-date"
                type="date"
                value={recDate}
                onChange={(e) => setRecDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>
            <div>
              <label
                htmlFor="rec-amt"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Amount Recovered (PKR)
              </label>
              <input
                id="rec-amt"
                type="number"
                min={1}
                max={advanceReceivable}
                value={recAmt}
                onChange={(e) => setRecAmt(e.target.value)}
                required
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rec-method"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Method
              </label>
              <select
                id="rec-method"
                value={recMethod}
                onChange={(e) => setRecMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="rec-ref"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Reference (Optional)
              </label>
              <input
                id="rec-ref"
                type="text"
                value={recRef}
                onChange={(e) => setRecRef(e.target.value)}
                placeholder="Receipt ref..."
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rec-notes"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Notes (Optional)
            </label>
            <input
              id="rec-notes"
              type="text"
              value={recNotes}
              onChange={(e) => setRecNotes(e.target.value)}
              placeholder="Reason or note..."
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRecoveryOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Confirm Recovery
            </button>
          </div>
        </form>
      </Modal>

      {/* Farmer Bills & Opening Balance Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`Pay Farmer — ${farmer.name}`}
        maxWidthClass="max-w-xl"
      >
        <div className="flex flex-col gap-5">
          <div className="px-4 py-3 rounded bg-primary-99 border border-light-primary/25 text-light-on-primary-container font-body text-body-sm">
            Crop arrival bills must be paid in <strong>Crop Arrivals (Aarat Purchases)</strong> so
            each crop slip updates automatically.
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="font-label text-label-lg text-light-on-surface">
                Unpaid Crop Arrivals ({unpaidPurchases.length})
              </h3>
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Total Bills Due: {formatPKR(totalUnpaidPurchaseBills)}
              </span>
            </div>
            {unpaidPurchases.length === 0 ? (
              <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm text-light-on-surface-variant">
                No unpaid crop arrival bills found for {farmer.name}.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-light-outline border border-light-outline rounded">
                {unpaidPurchases.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 flex items-center justify-between gap-3 bg-light-surface hover:bg-light-surface-variant/60"
                  >
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                        {p.id} · {p.commodityName}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {p.date} · Net {formatPKR(p.netPayable)}
                        {p.advanceAdjusted > 0
                          ? ` · Adv. Settled ${formatPKR(p.advanceAdjusted)}`
                          : ''}{' '}
                        · Paid {formatPKR(p.paidAmount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                        {formatPKR(p.remaining)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPayOpen(false);
                          navigate(`/aarat/purchases/${p.id}`, { state: { openPay: true } });
                        }}
                        className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer whitespace-nowrap"
                      >
                        Pay Crop Slip →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {unbilledOpening > 0 ? (
            <form
              onSubmit={handleMakePayment}
              className="pt-4 border-t border-light-outline flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-label text-label-lg text-light-on-surface">
                  Settle Brought-Forward Opening Balance
                </h3>
                <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                  {formatPKR(unbilledOpening)}
                </span>
              </div>

              {payErr && (
                <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
                  {payErr}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pay-date"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Payment Date
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pay-amount"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Amount (PKR)
                  </label>
                  <input
                    id="pay-amount"
                    type="number"
                    min={1}
                    max={unbilledOpening}
                    value={payAmt}
                    onChange={(e) => setPayAmt(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pay-method"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Method
                  </label>
                  <select
                    id="pay-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Easypaisa">Easypaisa</option>
                    <option value="JazzCash">JazzCash</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="pay-ref"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Reference (Optional)
                  </label>
                  <input
                    id="pay-ref"
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Receipt or bank ref..."
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="block font-label text-label-sm text-light-on-surface-variant">
                    Opening Remaining
                  </span>
                  <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                    {formatPKR(unbilledOpening)}
                  </span>
                </div>
                <div>
                  <span className="block font-label text-label-sm text-light-on-surface-variant">
                    Settlement
                  </span>
                  <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                    {formatPKR(parsedPayNum)}
                  </span>
                </div>
                <div>
                  <span className="block font-label text-label-sm text-light-on-surface-variant">
                    Opening After
                  </span>
                  <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                    {formatPKR(remAfterPay)}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPayOpen(false)}
                  className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
                >
                  Settle Opening Balance
                </button>
              </div>
            </form>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPayOpen(false)}
                className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Transaction Details Modal (Supports FAV- Advances with item lists + PAY- Payments) */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Ledger Entry Details"
        maxWidthClass="max-w-lg"
      >
        {selectedTx && (
          <div className="flex flex-col gap-3.5">
            <div className="flex justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Reference
              </span>
              <span className="font-headline text-headline-sm">{selectedTx.reference}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">Date</span>
              <span className="font-body text-body-md">{selectedTx.date}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Description
              </span>
              <span className="font-body text-body-md text-right">{selectedTx.description}</span>
            </div>

            {selectedAdvanceDetail && selectedAdvanceDetail.items.length > 0 && (
              <div className="p-3 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-2">
                <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                  Issued Agri-Input Items ({selectedAdvanceDetail.items.length})
                </span>
                <div className="divide-y divide-light-outline">
                  {selectedAdvanceDetail.items.map((it) => (
                    <div key={it.id} className="py-1.5 flex items-center justify-between gap-2 text-body-sm">
                      <div>
                        <span className="font-label text-light-on-surface">{it.itemName}</span>
                        <span className="block text-[11px] text-light-on-surface-variant">
                          {it.qty} {it.unit} × {formatPKR(it.unitRate)}
                          {it.source === 'store' ? ` · Store (${it.productCode})` : ' · Custom'}
                        </span>
                      </div>
                      <span className="font-headline text-label-md tabular-nums">
                        {formatPKR(it.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-between pt-2 border-t border-light-outline">
              <span className="font-label text-label-md text-light-on-surface-variant">Amount</span>
              <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {formatPKR(selectedTx.debit || selectedTx.credit)}
              </span>
            </div>

            <div className="pt-3 flex flex-wrap items-center justify-end gap-2">
              {selectedAdvanceDetail && (
                <>
                  {selectedAdvanceDetail.advanceType !== 'Cash Recovery' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTx(null);
                        setEditingAdvance(selectedAdvanceDetail);
                        setAdvanceModalOpen(true);
                      }}
                      className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg hover:bg-light-surface-variant cursor-pointer"
                    >
                      Edit Advance
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const advNo = selectedAdvanceDetail.advanceNo;
                      setSelectedTx(null);
                      setDeleteAdvanceErr(null);
                      setDeleteAdvanceNo(advNo);
                    }}
                    className="px-4 py-2 rounded bg-light-surface border border-light-outline text-error-30 font-label text-label-lg hover:bg-error-95 cursor-pointer"
                  >
                    Delete Entry
                  </button>
                </>
              )}

              {(selectedTx.type === 'Payment' || selectedTx.reference.startsWith('PAY-')) && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const tx = selectedTx;
                      setSelectedTx(null);
                      setEditingPayment({
                        id: tx.reference,
                        date: parseDisplayDateToIso(tx.date) || todayIsoDate(),
                        amount: tx.debit || tx.credit,
                        method: (tx.method as PaymentMethod) || 'Cash',
                        reference: tx.reference,
                      });
                    }}
                    className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg hover:bg-light-surface-variant cursor-pointer"
                  >
                    Edit Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ref = selectedTx.reference;
                      setSelectedTx(null);
                      setDeletePaymentErr(null);
                      setDeletePaymentRef(ref);
                    }}
                    className="px-4 py-2 rounded bg-light-surface border border-light-outline text-error-30 font-label text-label-lg hover:bg-error-95 cursor-pointer"
                  >
                    Delete Payment
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable A4 Farmer Khata Statement */}
      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title="Farmer Khata Statement (A4)"
        subtitle={`${farmer.name} (${farmer.code}) · ${appliedFilters.from} to ${appliedFilters.to}`}
        pageFormat="a4"
      >
        <A4FarmerKhataStatement
          farmer={farmer}
          entries={filteredEntries}
          fromDate={appliedFilters.from}
          toDate={appliedFilters.to}
          generatedBy={user?.name}
        />
      </PrintPreviewModal>

      <ConfirmDeleteModal
        open={Boolean(deleteAdvanceNo)}
        onClose={() => {
          setDeleteAdvanceNo(null);
          setDeleteAdvanceErr(null);
        }}
        onConfirm={async () => {
          if (!deleteAdvanceNo) return;
          setDeletingAdvance(true);
          setDeleteAdvanceErr(null);
          try {
            await aaratService.deleteFarmerAdvance(deleteAdvanceNo);
            await queryClient.invalidateQueries();
            setDeleteAdvanceNo(null);
            showToast('Deleted farmer advance & restored any Store stock issued', 'success');
          } catch (err) {
            setDeleteAdvanceErr(err instanceof Error ? err.message : 'Unable to delete entry');
          } finally {
            setDeletingAdvance(false);
          }
        }}
        loading={deletingAdvance}
        error={deleteAdvanceErr}
        title={`Delete Advance Entry ${deleteAdvanceNo ?? ''}`}
        description="Deleting this entry reverses its amount from the farmer Khata and automatically restores any Store Seed/Fertilizer/Pesticide stock that was issued."
      />

      <ConfirmDeleteModal
        open={deleteFarmerOpen}
        onClose={() => {
          setDeleteFarmerOpen(false);
          setDeleteFarmerErr(null);
        }}
        onConfirm={async () => {
          setDeletingFarmer(true);
          setDeleteFarmerErr(null);
          try {
            await aaratService.deleteFarmer(farmer.code);
            await queryClient.invalidateQueries();
            setDeleteFarmerOpen(false);
            showToast(`Deleted farmer ${farmer.name}`, 'success');
            navigate('/aarat/farmers');
          } catch (err) {
            setDeleteFarmerErr(err instanceof Error ? err.message : 'Unable to delete farmer');
          } finally {
            setDeletingFarmer(false);
          }
        }}
        loading={deletingFarmer}
        error={deleteFarmerErr}
        title={`Delete Farmer ${farmer.code}`}
        description={
          <>
            Permanently delete <strong>{farmer.name}</strong> ({farmer.code})? Farmers with existing
            crop purchases, advances, or payment records cannot be deleted until those transactions
            are removed.
          </>
        }
      />

      <EditPaymentModal
        open={Boolean(editingPayment)}
        onClose={() => setEditingPayment(null)}
        title={`Edit Farmer Payment ${editingPayment?.id ?? ''}`}
        payment={editingPayment}
        onSave={async (payload) => {
          if (!editingPayment) return;
          await aaratService.updateFarmerPayment(farmer.code, editingPayment.id, payload);
          await queryClient.invalidateQueries();
          showToast('Farmer payment updated and Khata recalculated', 'success');
        }}
      />

      <ConfirmDeleteModal
        open={Boolean(deletePaymentRef)}
        onClose={() => {
          setDeletePaymentRef(null);
          setDeletePaymentErr(null);
        }}
        onConfirm={async () => {
          if (!deletePaymentRef) return;
          setDeletingPayment(true);
          setDeletePaymentErr(null);
          try {
            await aaratService.deleteFarmerPayment(farmer.code, deletePaymentRef);
            await queryClient.invalidateQueries();
            setDeletePaymentRef(null);
            showToast('Farmer payment deleted and balances recalculated', 'success');
          } catch (err) {
            setDeletePaymentErr(err instanceof Error ? err.message : 'Unable to delete payment');
          } finally {
            setDeletingPayment(false);
          }
        }}
        loading={deletingPayment}
        error={deletePaymentErr}
        title={`Delete Farmer Payment ${deletePaymentRef ?? ''}`}
        description="Deleting this payment will reverse its deduction from the farmer Khata balance and any linked crop arrival."
      />
    </>
  );
};
