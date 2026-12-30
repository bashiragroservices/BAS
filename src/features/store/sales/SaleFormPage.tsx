import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { salesService } from '@/services/salesService';
import { stockService } from '@/services/stockService';
import { aaratService } from '@/services/aaratService';
import { khataService } from '@/services/khataService';
import { branchService } from '@/services/branchService';
import { BranchTransferModal } from '@/features/branches/BranchTransferModal';
import { PaymentMethod, SaleBuyerType, SaleItem, SaleItemSource } from '@/types/domain';
import { formatIsoToDisplayDate, formatNumber, formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { customerPartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';

interface DraftSaleRow {
  rowId: string;
  itemSource: SaleItemSource;
  productCode: string;
  qty: number;
  unit: string;
  rate: number;
  discount: number;
}

export const SaleFormPage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const initialSource: SaleItemSource =
    searchParams.get('source') === 'aarat' ? 'aarat' : 'store';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const isEdit = Boolean(editId);

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => khataService.listCustomers(),
  });

  const { data: farmers = [] } = useQuery({
    queryKey: ['farmers'],
    queryFn: () => aaratService.listFarmers(),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => stockService.listProducts(),
  });

  const { data: commodities = [] } = useQuery({
    queryKey: ['commodities'],
    queryFn: () => aaratService.listCommodities(),
  });

  const { data: branchAvailability = [] } = useQuery({
    queryKey: ['branch-stock-availability'],
    queryFn: () => branchService.getStockAvailability(),
  });

  const branchQtyByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of branchAvailability) {
      map.set(item.productCode, (map.get(item.productCode) || 0) + item.availableQty);
    }
    return map;
  }, [branchAvailability]);

  const [branchRequestTarget, setBranchRequestTarget] = useState<{
    productCode: string;
    qty: number;
  } | null>(null);

  const { data: existingSale } = useQuery({
    queryKey: ['sale', editId],
    queryFn: () => (editId ? salesService.getById(editId) : Promise.resolve(undefined)),
    enabled: Boolean(editId),
  });

  const [buyerType, setBuyerType] = useState<SaleBuyerType>('customer');
  const isWalkIn = buyerType === 'walkin';
  const isFarmerSale = buyerType === 'farmer';
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [selectedCustomerCode, setSelectedCustomerCode] = useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [selectedFarmerCode, setSelectedFarmerCode] = useState('');
  const [farmerDropdownOpen, setFarmerDropdownOpen] = useState(false);
  const [farmerQuery, setFarmerQuery] = useState('');
  const [saleDate, setSaleDate] = useState(() => todayIsoDate());
  const [dispatchRef, setDispatchRef] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<DraftSaleRow[]>([
    {
      rowId: 'r1',
      itemSource: initialSource,
      productCode: '',
      qty: initialSource === 'aarat' ? 40 : 1,
      unit: initialSource === 'aarat' ? 'Mann' : 'Bag',
      rate: 0,
      discount: 0,
    },
  ]);
  const [overallDiscount, setOverallDiscount] = useState(0);
  const [shippingFee, setShippingFee] = useState(0);
  const [cashGiven, setCashGiven] = useState(0);
  const [cashGivenNotes, setCashGivenNotes] = useState('');
  const [receivedNow, setReceivedNow] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustStatus, setNewCustStatus] = useState<'Active' | 'Inactive'>('Active');
  const [newCustNotes, setNewCustNotes] = useState('');
  const [newCustError, setNewCustError] = useState<string | null>(null);

  useEffect(() => {
    if (existingSale) {
      const walkIn = Boolean(
        existingSale.buyerType === 'walkin' ||
          existingSale.isWalkIn ||
          existingSale.customerCode === 'WALK-IN',
      );
      const isFarmer = Boolean(
        !walkIn &&
          (existingSale.buyerType === 'farmer' || existingSale.customerCode.startsWith('FRM-')),
      );
      setBuyerType(walkIn ? 'walkin' : isFarmer ? 'farmer' : 'customer');
      if (walkIn) {
        setWalkInName(
          existingSale.customerName === 'Walk-in Customer' ? '' : existingSale.customerName,
        );
        setWalkInPhone(existingSale.customerPhone || '');
        setSelectedCustomerCode('');
        setCustomerQuery('');
        setSelectedFarmerCode('');
        setFarmerQuery('');
      } else if (isFarmer) {
        setSelectedFarmerCode(existingSale.farmerCode || existingSale.customerCode);
        setFarmerQuery(
          existingSale.customerPhone
            ? `${existingSale.customerName} — ${existingSale.customerPhone}`
            : existingSale.customerName,
        );
        setSelectedCustomerCode('');
        setCustomerQuery('');
      } else {
        setSelectedCustomerCode(existingSale.customerCode);
        setCustomerQuery(
          existingSale.customerPhone
            ? `${existingSale.customerName} — ${existingSale.customerPhone}`
            : existingSale.customerName,
        );
        setSelectedFarmerCode('');
        setFarmerQuery('');
      }
      setSaleDate(existingSale.isoDate || todayIsoDate());
      setDispatchRef(existingSale.dispatchRef || '');
      setNotes(existingSale.notes || '');
      setShippingFee(existingSale.shippingFee ?? 0);
      setCashGiven(existingSale.cashGiven ?? 0);
      setCashGivenNotes(existingSale.cashGivenNotes || '');
      setReceivedNow(existingSale.receivedAmount);
      setRows(
        existingSale.items.map((item, idx) => ({
          rowId: `edit-${idx}`,
          itemSource: item.itemSource === 'aarat' ? 'aarat' : 'store',
          productCode: item.itemSource === 'aarat' ? (item.commodityCode || item.productCode) : item.productCode,
          qty: item.qty,
          unit: item.unit || (item.itemSource === 'aarat' ? 'Mann' : 'Bag'),
          rate: item.rate,
          discount: item.discount,
        })),
      );
      const itemDiscSum = existingSale.items.reduce((acc, i) => acc + (i.discount || 0), 0);
      setOverallDiscount(Math.max(0, (existingSale.discount || 0) - itemDiscSum));
    }
  }, [existingSale]);

  useEffect(() => {
    if (
      !isEdit &&
      buyerType === 'customer' &&
      customers.length > 0 &&
      !customers.some((c) => c.code === selectedCustomerCode)
    ) {
      const first = customers.find((c) => c.status === 'Active') ?? customers[0]!;
      setSelectedCustomerCode(first.code);
      setCustomerQuery(first.phone ? `${first.name} — ${first.phone}` : first.name);
    }
  }, [isEdit, buyerType, customers, selectedCustomerCode]);

  const selectedCustomer = useMemo(
    () =>
      buyerType === 'customer' ? customers.find((c) => c.code === selectedCustomerCode) : undefined,
    [buyerType, customers, selectedCustomerCode],
  );

  const filteredCustomers = useMemo(() => {
    const selectedLabel = selectedCustomer
      ? selectedCustomer.phone
        ? `${selectedCustomer.name} — ${selectedCustomer.phone}`
        : selectedCustomer.name
      : '';
    const isExactSelection = Boolean(selectedLabel && customerQuery === selectedLabel);
    const q = isExactSelection ? '' : customerQuery.trim().toLowerCase();
    return customers.filter(
      (c) =>
        (c.status === 'Active' || c.code === selectedCustomerCode) &&
        (!q ||
          c.name.toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q)),
    );
  }, [customers, customerQuery, selectedCustomerCode, selectedCustomer]);

  const selectedFarmer = useMemo(
    () => (buyerType === 'farmer' ? farmers.find((f) => f.code === selectedFarmerCode) : undefined),
    [buyerType, farmers, selectedFarmerCode],
  );

  const filteredFarmers = useMemo(() => {
    const selectedLabel = selectedFarmer
      ? selectedFarmer.phone
        ? `${selectedFarmer.name} — ${selectedFarmer.phone}`
        : selectedFarmer.name
      : '';
    const isExactSelection = Boolean(selectedLabel && farmerQuery === selectedLabel);
    const q = isExactSelection ? '' : farmerQuery.trim().toLowerCase();
    return farmers.filter(
      (f) =>
        !q ||
        f.name.toLowerCase().includes(q) ||
        (f.phone || '').toLowerCase().includes(q) ||
        (f.village || '').toLowerCase().includes(q) ||
        f.code.toLowerCase().includes(q),
    );
  }, [farmers, farmerQuery, selectedFarmer]);

  const isPostedEdit = Boolean(isEdit && existingSale?.status === 'Posted');
  const isReversed = Boolean(isEdit && existingSale?.status === 'Reversed');
  const hasLinkedPayments = isPostedEdit && (existingSale?.receivedAmount ?? 0) > 0;

  const existingStoreQtyByCode = useMemo(() => {
    const map: Record<string, number> = {};
    if (isPostedEdit && existingSale) {
      for (const item of existingSale.items) {
        if (item.itemSource !== 'aarat') {
          map[item.productCode] = (map[item.productCode] || 0) + item.qty;
        }
      }
    }
    return map;
  }, [isPostedEdit, existingSale]);

  const existingAaratMannByCode = useMemo(() => {
    const map: Record<string, number> = {};
    if (isPostedEdit && existingSale) {
      for (const item of existingSale.items) {
        if (item.itemSource === 'aarat') {
          const cCode = item.commodityCode || item.productCode;
          map[cCode] = (map[cCode] || 0) + (item.qtyInMann ?? item.qty);
        }
      }
    }
    return map;
  }, [isPostedEdit, existingSale]);

  const enrichedRows = useMemo(() => {
    const reqStoreByCode: Record<string, number> = {};
    const reqAaratMannByCode: Record<string, number> = {};

    rows.forEach((r) => {
      if (!r.productCode) return;
      if (r.itemSource === 'aarat') {
        const cmd = commodities.find((c) => c.code === r.productCode);
        const kgPerMann = cmd?.kgPerMann || 40;
        const mann = r.unit === 'kg' ? r.qty / kgPerMann : r.qty;
        reqAaratMannByCode[r.productCode] = (reqAaratMannByCode[r.productCode] || 0) + mann;
      } else {
        reqStoreByCode[r.productCode] = (reqStoreByCode[r.productCode] || 0) + r.qty;
      }
    });

    return rows.map((row) => {
      const gross = roundPKR(row.qty * row.rate);
      const lineTotal = Math.max(0, gross - roundPKR(row.discount));

      if (row.itemSource === 'aarat') {
        const cmd = commodities.find((c) => c.code === row.productCode);
        const kgPerMann = cmd?.kgPerMann || 40;
        const qtyInMann = row.unit === 'kg' ? row.qty / kgPerMann : row.qty;
        const effectiveAvailMann = cmd
          ? cmd.availMann + (existingAaratMannByCode[cmd.code] || 0)
          : 0;
        const exceedsStock = cmd ? (reqAaratMannByCode[cmd.code] || 0) > effectiveAvailMann : false;
        return {
          ...row,
          prod: undefined,
          cmd,
          qtyInMann,
          effectiveAvailMann,
          gross,
          lineTotal,
          exceedsStock,
        };
      }

      const prod = products.find((p) => p.code === row.productCode);
      const effectiveAvail = prod
        ? prod.availableQty + (existingStoreQtyByCode[prod.code] || 0)
        : 0;
      const exceedsStock = prod ? (reqStoreByCode[prod.code] || 0) > effectiveAvail : false;
      return {
        ...row,
        prod,
        cmd: undefined,
        qtyInMann: undefined,
        effectiveAvailMann: 0,
        gross,
        lineTotal,
        exceedsStock,
      };
    });
  }, [rows, products, commodities, existingStoreQtyByCode, existingAaratMannByCode]);

  const hasAaratLine = enrichedRows.some((r) => Boolean(r.productCode) && r.itemSource === 'aarat');
  const hasStoreLine = enrichedRows.some((r) => Boolean(r.productCode) && r.itemSource === 'store');
  const subtotal = enrichedRows.reduce((s, r) => s + r.gross, 0);
  const totalDiscounts = enrichedRows.reduce((s, r) => s + roundPKR(r.discount), 0);
  const effectiveCashGiven = isWalkIn ? 0 : roundPKR(cashGiven);
  const grandTotal =
    Math.max(0, subtotal - totalDiscounts - roundPKR(overallDiscount)) +
    roundPKR(shippingFee) +
    effectiveCashGiven;

  const availableAdvance = useMemo(() => {
    if (buyerType !== 'customer' || isPostedEdit || !selectedCustomer) return 0;
    const storeHasObligation = hasStoreLine || roundPKR(shippingFee) > 0 || effectiveCashGiven > 0;
    const storeAdv =
      storeHasObligation && selectedCustomer.storeBalance < 0
        ? roundPKR(Math.abs(selectedCustomer.storeBalance))
        : 0;
    const aaratAdv =
      hasAaratLine && selectedCustomer.aaratBalance < 0
        ? roundPKR(Math.abs(selectedCustomer.aaratBalance))
        : 0;
    return storeAdv + aaratAdv;
  }, [buyerType, isPostedEdit, selectedCustomer, hasStoreLine, hasAaratLine, shippingFee, effectiveCashGiven]);

  const effectiveAdvanceApplied = isPostedEdit && existingSale
    ? existingSale.advanceApplied ?? 0
    : Math.min(availableAdvance, grandTotal);
  const maxCashAllowed = Math.max(0, grandTotal - effectiveAdvanceApplied);
  const effectiveReceivedNow =
    isPostedEdit && existingSale
      ? existingSale.receivedAmount
      : effectiveAdvanceApplied + roundPKR(receivedNow);
  const remaining = Math.max(0, grandTotal - effectiveReceivedNow);
  const hasStockViolation = enrichedRows.some((r) => r.exceedsStock);

  const addRow = (source: SaleItemSource = 'store') => {
    setRows((prev) => [
      ...prev,
      {
        rowId: `r-${Date.now()}-${prev.length}`,
        itemSource: source,
        productCode: '',
        qty: source === 'aarat' ? 40 : 1,
        unit: source === 'aarat' ? 'Mann' : 'Bag',
        rate: 0,
        discount: 0,
      },
    ]);
  };

  const updateRow = (rowId: string, patch: Partial<DraftSaleRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const next = { ...r, ...patch };
        if (patch.itemSource && patch.itemSource !== r.itemSource) {
          next.productCode = '';
          next.qty = patch.itemSource === 'aarat' ? 40 : 1;
          next.unit = patch.itemSource === 'aarat' ? 'Mann' : 'Bag';
          next.rate = 0;
        } else if (patch.productCode) {
          if (next.itemSource === 'aarat') {
            const cmd = commodities.find((c) => c.code === patch.productCode);
            if (cmd) {
              next.rate =
                next.unit === 'kg'
                  ? Math.round(cmd.refSaleRatePerMann / (cmd.kgPerMann || 40))
                  : cmd.refSaleRatePerMann;
            }
          } else {
            const prod = products.find((p) => p.code === patch.productCode);
            if (prod) {
              next.rate = prod.salePrice;
              next.unit = prod.unit || 'Bag';
            }
          }
        } else if (patch.unit && next.itemSource === 'aarat' && next.productCode) {
          const cmd = commodities.find((c) => c.code === next.productCode);
          if (cmd) {
            next.rate =
              patch.unit === 'kg'
                ? Math.round(cmd.refSaleRatePerMann / (cmd.kgPerMann || 40))
                : cmd.refSaleRatePerMann;
          }
        }
        return next;
      }),
    );
  };

  const removeRow = (rowId: string) => {
    if (rows.length <= 1 && (isWalkIn || roundPKR(cashGiven) <= 0)) return;
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const buildPayload = (status: 'Posted' | 'Draft') => {
    const selectedEnriched = enrichedRows.filter((r) => Boolean(r.productCode));
    const items: SaleItem[] = selectedEnriched.map((r, idx) => {
      if (r.itemSource === 'aarat') {
        return {
          id: `SI-${Date.now()}-${idx}`,
          itemSource: 'aarat',
          productCode: r.productCode,
          commodityCode: r.productCode,
          productName: r.cmd ? `${r.cmd.name} — ${r.cmd.variety}` : 'Commodity',
          category: r.cmd?.category || 'Grains',
          packing: 'Grain / Crop',
          unit: r.unit === 'kg' ? 'kg' : 'Mann',
          qty: r.qty,
          qtyInMann: r.qtyInMann,
          rate: r.rate,
          discount: r.discount,
          lineTotal: r.lineTotal,
        };
      }
      return {
        id: `SI-${Date.now()}-${idx}`,
        itemSource: 'store',
        productCode: r.productCode,
        productName: r.prod?.name || 'Product',
        category: r.prod?.category || 'Seeds',
        packing: r.prod?.packing || '50 KG Bag',
        unit: r.unit || r.prod?.unit || 'Bag',
        qty: r.qty,
        rate: r.rate,
        discount: r.discount,
        lineTotal: r.lineTotal,
      };
    });

    return {
      id: editId,
      date: formatIsoToDisplayDate(saleDate),
      isoDate: saleDate,
      buyerType,
      isWalkIn,
      customerCode: isWalkIn
        ? 'WALK-IN'
        : isFarmerSale
          ? selectedFarmer?.code || ''
          : selectedCustomer?.code || '',
      farmerCode: isFarmerSale ? selectedFarmer?.code || '' : undefined,
      customerName: isWalkIn
        ? walkInName.trim() || 'Walk-in Customer'
        : isFarmerSale
          ? selectedFarmer?.name || ''
          : selectedCustomer?.name || '',
      customerPhone: isWalkIn
        ? walkInPhone.trim()
        : isFarmerSale
          ? selectedFarmer?.phone || ''
          : selectedCustomer?.phone || '',
      itemsCount: items.length,
      items,
      subtotal,
      discount: totalDiscounts + roundPKR(overallDiscount),
      shippingFee: roundPKR(shippingFee),
      cashGiven: effectiveCashGiven,
      cashGivenNotes: !isWalkIn ? cashGivenNotes.trim() || undefined : undefined,
      totalAmount: grandTotal,
      advanceApplied: buyerType === 'customer' && status === 'Posted' ? effectiveAdvanceApplied : 0,
      receivedAmount:
        status === 'Posted'
          ? Math.min(maxCashAllowed, roundPKR(receivedNow))
          : 0,
      status,
      dispatchRef: dispatchRef.trim() || undefined,
      notes: notes || reference,
    };
  };

  const validateBeforePost = (): boolean => {
    setFormError(null);
    if (buyerType === 'customer' && !selectedCustomer) {
      setFormError('Please select a customer, choose a farmer, or enable Walk-in Customer.');
      return false;
    }
    if (buyerType === 'farmer' && !selectedFarmer) {
      setFormError('Please select a farmer from the Aarat Farmers list.');
      return false;
    }
    const selectedEnriched = enrichedRows.filter((r) => Boolean(r.productCode));
    const hasEmptyRow = rows.some((r) => !r.productCode);
    if (selectedEnriched.length === 0 && effectiveCashGiven <= 0) {
      setFormError('Please select at least one item or enter Cash / Money Given.');
      return false;
    }
    if (hasEmptyRow && (rows.length > 1 || effectiveCashGiven <= 0)) {
      setFormError('Please select a product for every line item (or remove empty lines).');
      return false;
    }
    if (selectedEnriched.some((r) => r.qty <= 0)) {
      setFormError('All line items must have quantity greater than zero.');
      return false;
    }
    if (effectiveReceivedNow > grandTotal) {
      setFormError(
        isPostedEdit
          ? `Sale total (${formatPKR(grandTotal)}) cannot be less than already received amount (${formatPKR(effectiveReceivedNow)}).`
          : 'Received amount cannot exceed the Grand Total.',
      );
      return false;
    }
    if (hasStockViolation) {
      setFormError(
        'Requested quantity exceeds available stock for one or more products. Record a Store Purchase or lower the sale quantity.',
      );
      return false;
    }
    return true;
  };

  const validateAndOpenConfirm = () => {
    if (!validateBeforePost()) return;
    setConfirmModalOpen(true);
  };

  const handleSaveDraft = async () => {
    if (submitting) return;
    setFormError(null);
    if (buyerType === 'customer' && !selectedCustomer) {
      setFormError('Please select a customer, choose a farmer, or enable Walk-in Customer.');
      return;
    }
    if (buyerType === 'farmer' && !selectedFarmer) {
      setFormError('Please select a farmer from the Aarat Farmers list.');
      return;
    }
    const selectedEnriched = enrichedRows.filter((r) => Boolean(r.productCode));
    const hasEmptyRow = rows.some((r) => !r.productCode);
    if (selectedEnriched.length === 0 && effectiveCashGiven <= 0) {
      setFormError('Please select at least one item or enter Cash / Money Given.');
      return;
    }
    if (hasEmptyRow && (rows.length > 1 || effectiveCashGiven <= 0)) {
      setFormError('Please select a product for every line item (or remove empty lines).');
      return;
    }
    setSubmitting(true);
    try {
      await salesService.save(buildPayload('Draft'));
      await queryClient.invalidateQueries();
      showToast('Sale saved as Draft', 'success');
      navigate('/sales');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save sale draft');
    } finally {
      setSubmitting(false);
    }
  };

  const submitPostedSale = async (andPrint: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const saved = await salesService.save(buildPayload('Posted'));
      await queryClient.invalidateQueries();
      setConfirmModalOpen(false);
      showToast(
        isPostedEdit
          ? isFarmerSale
            ? 'Sale updated! Inventory and Farmer Khata reconciled.'
            : 'Sale updated! Inventory and Customer Khata reconciled.'
          : isFarmerSale
            ? 'Sale posted! Inventory and Farmer Khata updated.'
            : 'Sale posted! Inventory and Customer Khata updated.',
        'success',
      );
      if (andPrint) {
        navigate(`/sales/${saved.id}`, { state: { openPrint: true } });
      } else {
        navigate('/sales');
      }
    } catch (err) {
      setConfirmModalOpen(false);
      setFormError(err instanceof Error ? err.message : 'Unable to post sale');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPost = () => submitPostedSale(false);

  const handleSavePostAndPrint = async () => {
    if (!validateBeforePost()) return;
    await submitPostedSale(true);
  };

  const handleAddCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewCustError(null);
    const parsed = customerPartySchema.safeParse({
      name: newCustName,
      phone: newCustPhone,
      address: newCustAddress,
      openingBalance: 0,
      openingAaratBalance: 0,
      status: newCustStatus,
      notes: newCustNotes,
    });
    if (!parsed.success) {
      setNewCustError(parsed.error.issues[0]?.message || 'Invalid customer details');
      return;
    }
    try {
      const created = await khataService.addCustomer({
        name: parsed.data.name,
        phone: parsed.data.phone,
        address: parsed.data.address,
        openingBalance: 0,
        status: parsed.data.status,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      setBuyerType('customer');
      setSelectedCustomerCode(created.code);
      setCustomerQuery(created.phone ? `${created.name} — ${created.phone}` : created.name);
      setNewCustomerOpen(false);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setNewCustStatus('Active');
      setNewCustNotes('');
      showToast('New customer saved and selected', 'success');
    } catch (err) {
      setNewCustError(err instanceof Error ? err.message : 'Unable to save customer');
    }
  };

  const payStatus =
    effectiveReceivedNow === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Page Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 id="page-heading" className="font-headline text-headline-lg text-light-on-surface">
              {isEdit ? `Edit Sale — ${editId}` : 'Create New Sale'}
            </h1>
            {isEdit && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-label text-label-md">
                {existingSale?.status || 'Draft'}
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Create a customer sale and generate an invoice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/sales"
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg whitespace-nowrap"
          >
            Cancel
          </Link>
          {!isPostedEdit && !isReversed && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSaveDraft}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              Save as Draft
            </button>
          )}
          {!isReversed && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={validateAndOpenConfirm}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface border border-light-primary text-light-primary hover:bg-primary-99 font-label text-label-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>{isPostedEdit ? 'Save & Update Sale' : 'Save & Post Sale'}</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSavePostAndPrint}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">print</span>
                <span>{isPostedEdit ? 'Save, Update & Print' : 'Save, Post & Print'}</span>
              </button>
            </>
          )}
        </div>
      </section>

      {isReversed && (
        <div
          role="alert"
          className="px-4 py-3 rounded-md bg-error-95 border border-error/30 text-error-30 font-body text-body-sm"
        >
          This sale invoice is Reversed and cannot be edited.
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-md bg-error-95 border border-error/30 text-error-30 font-body text-body-sm flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{formError}</span>
        </div>
      )}

      {/* Customer Information */}
      <section
        aria-label="Customer Information"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
      >
        <header className="border-b border-light-outline pb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            {isFarmerSale ? 'Farmer Information' : 'Customer Information'}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Buyer type"
              className="inline-flex rounded border border-light-outline overflow-hidden bg-light-surface-variant"
            >
              {(
                [
                  { id: 'customer', label: 'Customer', icon: 'storefront' },
                  { id: 'farmer', label: 'Farmer', icon: 'agriculture' },
                  { id: 'walkin', label: 'Walk-in', icon: 'person_outline' },
                ] as const
              ).map((opt) => {
                const active = buyerType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={hasLinkedPayments || isReversed}
                    onClick={() => {
                      setBuyerType(opt.id);
                      setFormError(null);
                      setCustomerDropdownOpen(false);
                      setFarmerDropdownOpen(false);
                      if (opt.id !== 'customer') {
                        // Advance auto-deduct applies to Customer sales only
                      } else if (!selectedCustomerCode) {
                        const first = customers.find((c) => c.status === 'Active') ?? customers[0];
                        if (first) {
                          setSelectedCustomerCode(first.code);
                          setCustomerQuery(first.phone ? `${first.name} — ${first.phone}` : first.name);
                        }
                      }
                      if (opt.id === 'walkin') {
                        setCashGiven(0);
                        setCashGivenNotes('');
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-label text-label-md transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface hover:bg-light-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">{opt.icon}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            {buyerType === 'customer' && (
              <button
                type="button"
                onClick={() => setNewCustomerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">person_add</span>
                <span>Add New Customer</span>
              </button>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {isWalkIn ? (
            <>
              <div>
                <label
                  htmlFor="walkin-name-input"
                  className="block font-label text-label-lg text-light-on-surface mb-1.5"
                >
                  Walk-in Name (Optional)
                </label>
                <input
                  id="walkin-name-input"
                  type="text"
                  disabled={isReversed}
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Walk-in Customer"
                  className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface disabled:opacity-60"
                />
              </div>
              <div>
                <label
                  htmlFor="walkin-phone-input"
                  className="block font-label text-label-lg text-light-on-surface mb-1.5"
                >
                  Phone Number (Optional)
                </label>
                <input
                  id="walkin-phone-input"
                  type="tel"
                  disabled={isReversed}
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder="e.g. 0300-1234567"
                  className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface disabled:opacity-60"
                />
              </div>
            </>
          ) : isFarmerSale ? (
            <div className="lg:col-span-2 relative">
              <label
                htmlFor="farmer-search-input"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Farmer (Aarat) <span className="text-error-30">*</span>
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  id="farmer-search-input"
                  type="text"
                  autoComplete="off"
                  value={farmerQuery}
                  disabled={hasLinkedPayments || isReversed}
                  onFocus={() => {
                    if (!hasLinkedPayments && !isReversed) setFarmerDropdownOpen(true);
                  }}
                  onChange={(e) => {
                    setFarmerQuery(e.target.value);
                    setFarmerDropdownOpen(true);
                  }}
                  placeholder="Search farmer by name, phone, or village..."
                  className="w-full pl-9 pr-9 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface disabled:opacity-60 disabled:cursor-not-allowed"
                />
                {!hasLinkedPayments && !isReversed && (
                  <button
                    type="button"
                    onClick={() => setFarmerDropdownOpen((v) => !v)}
                    aria-label="Toggle farmer list"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">expand_more</span>
                  </button>
                )}
              </div>
              {hasLinkedPayments && (
                <p className="mt-1 font-body text-[11px] text-light-on-surface-variant">
                  Farmer cannot be changed after payments are recorded.
                </p>
              )}
              {farmerDropdownOpen && (
                <div
                  role="listbox"
                  className="absolute z-30 left-0 right-0 mt-1 bg-light-surface border border-light-outline rounded-md shadow-sm max-h-60 overflow-y-auto divide-y divide-light-outline"
                >
                  {filteredFarmers.length === 0 ? (
                    <div className="px-3.5 py-3 font-body text-body-sm text-light-on-surface-variant">
                      No farmers found. Add a farmer in Aarat → Farmers first.
                    </div>
                  ) : (
                    filteredFarmers.map((f) => (
                      <button
                        key={f.code}
                        type="button"
                        onClick={() => {
                          setSelectedFarmerCode(f.code);
                          setFarmerQuery(f.phone ? `${f.name} — ${f.phone}` : f.name);
                          setFarmerDropdownOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-light-surface-variant flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div>
                          <p className="font-label text-label-md text-light-on-surface">{f.name}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {[f.phone, f.village].filter(Boolean).join(' • ') || f.code}
                          </p>
                        </div>
                        <span
                          className={`font-label text-label-sm tabular-nums ${
                            f.currentPayable < 0
                              ? 'text-agriculture-green'
                              : f.currentPayable > 0
                                ? 'text-error-30'
                                : 'text-light-on-surface-variant'
                          }`}
                        >
                          {f.currentPayable < 0
                            ? `${formatPKR(Math.abs(f.currentPayable))} Adv. Recv.`
                            : f.currentPayable > 0
                              ? `${formatPKR(f.currentPayable)} Payable`
                              : 'PKR 0'}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="lg:col-span-2 relative">
              <label
                htmlFor="customer-search-input"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Customer <span className="text-error-30">*</span>
              </label>
              <div className="relative">
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  id="customer-search-input"
                  type="text"
                  autoComplete="off"
                  value={customerQuery}
                  disabled={hasLinkedPayments || isReversed}
                  onFocus={() => {
                    if (!hasLinkedPayments && !isReversed) setCustomerDropdownOpen(true);
                  }}
                  onChange={(e) => {
                    setCustomerQuery(e.target.value);
                    setCustomerDropdownOpen(true);
                  }}
                  placeholder="Search customer by name or phone..."
                  className="w-full pl-9 pr-9 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface disabled:opacity-60 disabled:cursor-not-allowed"
                />
                {!hasLinkedPayments && !isReversed && (
                  <button
                    type="button"
                    onClick={() => setCustomerDropdownOpen((v) => !v)}
                    aria-label="Toggle customer list"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">expand_more</span>
                  </button>
                )}
              </div>
              {hasLinkedPayments && (
                <p className="mt-1 font-body text-[11px] text-light-on-surface-variant">
                  Customer cannot be changed after payments are recorded.
                </p>
              )}
              {customerDropdownOpen && (
                <div
                  role="listbox"
                  className="absolute z-30 left-0 right-0 mt-1 bg-light-surface border border-light-outline rounded-md shadow-sm max-h-60 overflow-y-auto divide-y divide-light-outline"
                >
                  {filteredCustomers.length === 0 ? (
                    <div className="px-3.5 py-3 font-body text-body-sm text-light-on-surface-variant">
                      No customers found. Enable Walk-in Customer or add a new customer.
                    </div>
                  ) : (
                    filteredCustomers.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => {
                          setSelectedCustomerCode(c.code);
                          setCustomerQuery(c.phone ? `${c.name} — ${c.phone}` : c.name);
                          setCustomerDropdownOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-light-surface-variant flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div>
                          <p className="font-label text-label-md text-light-on-surface">{c.name}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {[c.phone, c.address].filter(Boolean).join(' • ') || '—'}
                          </p>
                        </div>
                        <span
                          className={`font-label text-label-sm tabular-nums ${
                            c.storeBalance < 0 ? 'text-agriculture-green' : 'text-tertiary-40'
                          }`}
                        >
                          {c.storeBalance < 0
                            ? `${formatPKR(Math.abs(c.storeBalance))} Adv.`
                            : formatPKR(c.storeBalance + c.aaratBalance)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="sale-date"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Sale Date <span className="text-error-30">*</span>
            </label>
            <input
              id="sale-date"
              type="date"
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>

          <div>
            <label
              htmlFor="invoice-number"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Invoice Number
            </label>
            <input
              id="invoice-number"
              type="text"
              readOnly
              value={editId || 'Auto-generated'}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-headline text-headline-sm tabular-nums cursor-default"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="sale-reference"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Reference (Optional)
            </label>
            <input
              id="sale-reference"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. Rabi wheat order or gate pass no."
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="dispatch-ref"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Truck / Bilty No. {hasAaratLine ? '(Aarat Dispatch)' : '(Optional)'}
            </label>
            <input
              id="dispatch-ref"
              type="text"
              value={dispatchRef}
              onChange={(e) => setDispatchRef(e.target.value)}
              placeholder="e.g. Truck LHR-9921 / Bilty #402"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        {isWalkIn ? (
          <div className="px-4 py-3 rounded bg-primary-95/50 border border-light-outline flex items-center gap-2 text-light-on-surface-variant font-body text-body-sm">
            <span className="material-symbols-outlined text-[18px] text-light-primary">person_outline</span>
            <span>
              Walk-in counter sale ({walkInName.trim() || 'Walk-in Customer'}
              {walkInPhone.trim() ? ` — ${walkInPhone.trim()}` : ''}) — no Khata ledger account will be created.
            </span>
          </div>
        ) : isFarmerSale && selectedFarmer ? (
          <div className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Farmer Name
              </span>
              <span className="font-label text-label-lg text-light-on-surface">
                {selectedFarmer.name}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Phone Number
              </span>
              <span className="font-body text-body-md text-light-on-surface tabular-nums">
                {selectedFarmer.phone || '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Village / Chak
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                {selectedFarmer.village || '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {selectedFarmer.currentPayable < 0
                  ? 'Advance Receivable'
                  : selectedFarmer.currentPayable > 0
                    ? 'Farmer Payable'
                    : 'Farmer Khata Balance'}
              </span>
              <span
                className={`font-headline text-headline-sm tabular-nums ${
                  selectedFarmer.currentPayable < 0
                    ? 'text-tertiary-40'
                    : selectedFarmer.currentPayable > 0
                      ? 'text-agriculture-green'
                      : 'text-light-on-surface'
                }`}
              >
                {formatPKR(Math.abs(selectedFarmer.currentPayable))}
              </span>
            </div>
            <div className="flex sm:justify-end">
              <Link
                to={`/aarat/farmers/${selectedFarmer.code}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary hover:bg-primary-99 whitespace-nowrap"
              >
                <span>View Farmer Khata</span>
                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
              </Link>
            </div>
          </div>
        ) : selectedCustomer ? (
          <div className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Customer Name
              </span>
              <span className="font-label text-label-lg text-light-on-surface">
                {selectedCustomer.name}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Phone Number
              </span>
              <span className="font-body text-body-md text-light-on-surface tabular-nums">
                {selectedCustomer.phone || '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Address
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                {selectedCustomer.address || '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Current Outstanding Balance
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(selectedCustomer.storeBalance + selectedCustomer.aaratBalance)}
              </span>
            </div>
            <div className="flex sm:justify-end">
              <Link
                to={`/customers-khata/${selectedCustomer.code}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary hover:bg-primary-99 whitespace-nowrap"
              >
                <span>View Customer Khata</span>
                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
              </Link>
            </div>
          </div>
        ) : null}
      </section>

      {/* Sale Items (Store Products & Aarat Crops) */}
      <section
        aria-label="Sale Items"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-6 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Sale Items (Store Products &amp; Aarat Crops)
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Choose whether each item is a <strong>Store Product</strong> (Seed/Fertilizer/Pesticide)
              or an <strong>Aarat Crop</strong> (Wheat/Rice/Grain), verify stock, and enter rate.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {rows.length} items added
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-5 pr-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap min-w-[130px]">
                  Item Type
                </th>
                <th className="px-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap min-w-[200px]">
                  Store Product / Aarat Crop
                </th>
                <th className="px-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Category / Pack
                </th>
                <th className="px-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Available Stock
                </th>
                <th className="px-2.5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-24">
                  Quantity
                </th>
                <th className="px-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-24">
                  Unit
                </th>
                <th className="px-2.5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-24">
                  Sale Rate
                </th>
                <th className="px-2.5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-20">
                  Discount
                </th>
                <th className="px-2.5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-28">
                  Line Total
                </th>
                <th className="pl-2.5 pr-5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Remove
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {enrichedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-6 text-center font-body text-body-sm text-light-on-surface-variant"
                  >
                    No items selected — issuing cash/money only to {isFarmerSale ? 'Farmer' : 'Customer'}. Click &ldquo;Add Store Item&rdquo; or &ldquo;Add Aarat Crop&rdquo; below to include items.
                  </td>
                </tr>
              ) : enrichedRows.map((row) => (
                <tr key={row.rowId} className={row.exceedsStock ? 'bg-error-95/30' : ''}>
                  <td className="pl-5 pr-2.5 py-3">
                    <select
                      aria-label="Item Source"
                      value={row.itemSource}
                      onChange={(e) =>
                        updateRow(row.rowId, { itemSource: e.target.value as SaleItemSource })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
                    >
                      <option value="store">Store Item</option>
                      <option value="aarat">Aarat Crop</option>
                    </select>
                  </td>
                  <td className="px-2.5 py-3">
                    {row.itemSource === 'aarat' ? (
                      <select
                        aria-label="Commodity"
                        value={row.productCode}
                        onChange={(e) => updateRow(row.rowId, { productCode: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                      >
                        <option value="" disabled>
                          -- Select Aarat Crop --
                        </option>
                        {commodities
                          .filter((c) => c.status === 'Active' || c.code === row.productCode)
                          .map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} — {c.variety} ({c.code})
                            </option>
                          ))}
                      </select>
                    ) : (
                      <select
                        aria-label="Product"
                        value={row.productCode}
                        onChange={(e) => updateRow(row.rowId, { productCode: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                      >
                        <option value="" disabled>
                          -- Select Store Product --
                        </option>
                        {products
                          .filter((p) => p.status === 'Active' || p.code === row.productCode)
                          .map((p) => (
                            <option key={p.code} value={p.code}>
                              {p.name} ({p.code})
                            </option>
                          ))}
                      </select>
                    )}
                  </td>
                  <td className="px-2.5 py-3 whitespace-nowrap">
                    {row.itemSource === 'aarat' ? (
                      <div className="flex flex-col">
                        <span className="px-2 py-0.5 rounded-full bg-tertiary-95 text-light-on-tertiary-container font-label text-label-sm self-start">
                          {row.cmd?.category || 'Crop'}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                          1 Mann = {row.cmd?.kgPerMann ?? 40} kg
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col">
                        <span className="px-2 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-sm self-start">
                          {row.prod?.category || '-'}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                          {row.prod?.packing || '-'}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-2.5 py-3 whitespace-nowrap">
                    {row.itemSource === 'aarat' ? (
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md tabular-nums ${
                          row.exceedsStock
                            ? 'bg-error-95 text-error-30'
                            : 'bg-secondary-95 text-light-on-secondary-container'
                        }`}
                      >
                        {formatNumber(row.cmd?.availMann ?? 0, 2)} Mann
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md tabular-nums ${
                          row.exceedsStock
                            ? 'bg-error-95 text-error-30'
                            : (row.prod?.availableQty ?? 0) <= 20
                              ? 'bg-tertiary-95 text-light-on-tertiary-container'
                              : 'bg-secondary-95 text-light-on-secondary-container'
                        }`}
                      >
                        {row.prod?.availableQty ?? 0} {row.prod?.unit || ''}
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-3">
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      value={row.qty}
                      onChange={(e) =>
                        updateRow(row.rowId, { qty: Math.max(0, Number(e.target.value)) })
                      }
                      className={`w-24 px-2 py-1.5 rounded border text-right font-body text-body-sm tabular-nums ${
                        row.exceedsStock
                          ? 'bg-error-95 border-error text-error-30'
                          : 'bg-light-surface-variant border-light-outline text-light-on-surface'
                      }`}
                    />
                    {row.exceedsStock && (
                      <div className="mt-1 flex flex-col items-end gap-1">
                        <span className="font-label text-label-sm text-error-30 text-right">
                          {row.itemSource === 'aarat'
                            ? `Max ${formatNumber(row.effectiveAvailMann, 2)} Mann`
                            : `Max ${row.prod?.availableQty ?? 0}`}
                        </span>
                        {row.itemSource === 'store' &&
                          row.productCode &&
                          (branchQtyByProduct.get(row.productCode) || 0) > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setBranchRequestTarget({
                                  productCode: row.productCode,
                                  qty: Math.max(
                                    1,
                                    Math.ceil(row.qty - (row.prod?.availableQty ?? 0)),
                                  ),
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary-95 border border-light-primary/40 text-light-primary font-label text-[11px] hover:bg-primary-99 cursor-pointer whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[13px]">
                                swap_horiz
                              </span>
                              <span>
                                Pull from Branch ({branchQtyByProduct.get(row.productCode)} avail)
                              </span>
                            </button>
                          )}
                      </div>
                    )}
                  </td>
                  <td className="px-2.5 py-3">
                    {row.itemSource === 'aarat' ? (
                      <select
                        aria-label="Unit"
                        value={row.unit === 'kg' ? 'kg' : 'Mann'}
                        onChange={(e) => updateRow(row.rowId, { unit: e.target.value })}
                        className="w-full px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                      >
                        <option value="Mann">Mann</option>
                        <option value="kg">kg</option>
                      </select>
                    ) : (
                      <select
                        aria-label="Unit"
                        value={row.unit}
                        onChange={(e) => updateRow(row.rowId, { unit: e.target.value })}
                        className="w-full px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                      >
                        <option value="Bag">Bag</option>
                        <option value="Bags">Bags</option>
                        <option value="Packet">Packet</option>
                        <option value="Bottle">Bottle</option>
                        <option value="KG">KG</option>
                        <option value="Pack">Pack</option>
                      </select>
                    )}
                  </td>
                  <td className="px-2.5 py-3">
                    <input
                      type="number"
                      min={0}
                      value={row.rate}
                      onChange={(e) =>
                        updateRow(row.rowId, { rate: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-24 px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                    />
                  </td>
                  <td className="px-2.5 py-3">
                    <input
                      type="number"
                      min={0}
                      value={row.discount}
                      onChange={(e) =>
                        updateRow(row.rowId, { discount: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-20 px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                    />
                  </td>
                  <td className="px-2.5 py-3 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                    {formatPKR(row.lineTotal)}
                  </td>
                  <td className="pl-2.5 pr-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(row.rowId)}
                      disabled={rows.length <= 1 && (isWalkIn || roundPKR(cashGiven) <= 0)}
                      aria-label="Remove item"
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:text-error-30 hover:bg-error-95 disabled:opacity-40 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {hasStockViolation && (
          <div className="mx-4 mt-3 px-4 py-3 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">warning</span>
            <span>
              Requested quantity exceeds available stock for one or more Store products or Aarat crops.
            </span>
          </div>
        )}

        <footer className="px-6 py-4 border-t border-light-outline bg-light-surface-variant flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => addRow('store')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-lg cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Add Store Item</span>
            </button>
            <button
              type="button"
              onClick={() => addRow('aarat')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-tertiary-95 border border-harvest-amber/40 text-light-on-tertiary-container hover:bg-tertiary-90/60 font-label text-label-lg cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">grain</span>
              <span>Add Aarat Crop</span>
            </button>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Store Stock &amp; Aarat Commodity pools are both checked live before posting.
          </span>
        </footer>
      </section>

      {/* Cash / Money Issued (Customer & Farmer) */}
      {!isWalkIn && (
        <section
          aria-label="Cash or Money Issued"
          className="bg-light-surface border border-light-outline rounded-md p-4 sm:p-6 flex flex-col gap-4"
        >
          <header className="border-b border-light-outline pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                {isFarmerSale ? 'Cash Advance / Money Issued to Farmer' : 'Cash / Money Issued (Optional)'}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {isFarmerSale
                  ? 'Issue cash to the Farmer (with items or as cash-only) — automatically posted as Cash Advance in Farmer Khata.'
                  : 'Optional: If the customer requests cash along with items (or cash alone), it will be recorded on this invoice and added to Customer Store Khata.'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-tertiary-95 border border-harvest-amber/40 font-label text-label-sm text-tertiary-40">
              {isFarmerSale ? 'Farmer Cash Advance' : 'Khata Debit'}
            </span>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
            <div>
              <label
                htmlFor="cash-given"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Money Given (PKR)
              </label>
              <input
                id="cash-given"
                type="number"
                min={0}
                disabled={isReversed}
                value={cashGiven}
                onChange={(e) => setCashGiven(Math.max(0, Number(e.target.value)))}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface disabled:opacity-60"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="cash-given-notes"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Reason / Purpose (Optional)
              </label>
              <input
                id="cash-given-notes"
                type="text"
                maxLength={240}
                disabled={isReversed}
                value={cashGivenNotes}
                onChange={(e) => setCashGivenNotes(e.target.value)}
                placeholder={
                  isFarmerSale
                    ? 'e.g. Harvest labour, diesel, or personal advance...'
                    : 'e.g. Freight cash, urgent personal need, or misc. cash given...'
                }
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface disabled:opacity-60"
              />
            </div>
          </div>
        </section>
      )}

      {/* Payment & Summary */}
      <section
        aria-label="Payment Information and Sale Summary"
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start"
      >
        <article className="lg:col-span-2 bg-light-surface border border-light-outline rounded-md p-4 sm:p-6 flex flex-col gap-5">
          <header className="border-b border-light-outline pb-3.5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Payment Information
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md ${
                payStatus === 'Paid'
                  ? 'bg-secondary-95 text-light-on-secondary-container'
                  : payStatus === 'Partially Paid'
                    ? 'bg-tertiary-95 text-light-on-tertiary-container'
                    : 'bg-error-95 text-error-30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  payStatus === 'Paid'
                    ? 'bg-agriculture-green'
                    : payStatus === 'Partially Paid'
                      ? 'bg-harvest-amber'
                      : 'bg-error'
                }`}
              />
              <span>{payStatus}</span>
            </span>
          </header>

          {effectiveAdvanceApplied > 0 && !isPostedEdit && !isReversed && (
            <div className="p-4 rounded bg-secondary-95/60 border border-agriculture-green/35 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-agriculture-green">
                  account_balance_wallet
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Customer Advance Auto-Deducted
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {formatPKR(effectiveAdvanceApplied)} automatically settled from available advance balance ({formatPKR(availableAdvance)}).
                  </span>
                </div>
              </div>
              <span className="font-headline text-headline-sm text-agriculture-green tabular-nums shrink-0">
                − {formatPKR(effectiveAdvanceApplied)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="received-now"
                  className="block font-label text-label-lg text-light-on-surface"
                >
                  {isPostedEdit ? 'Total Settled (PKR)' : 'Cash / Bank Paid Now (PKR)'}
                </label>
                {!isPostedEdit && !isReversed && (
                  <button
                    type="button"
                    onClick={() => setReceivedNow(maxCashAllowed)}
                    className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                  >
                    {effectiveAdvanceApplied > 0 ? 'Remaining Cash' : 'Full Amount'}
                  </button>
                )}
              </div>
              <input
                id="received-now"
                type="number"
                min={0}
                value={isPostedEdit && existingSale ? existingSale.receivedAmount : receivedNow}
                disabled={isPostedEdit || isReversed}
                onChange={(e) => setReceivedNow(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums disabled:opacity-60 disabled:cursor-not-allowed"
              />
              {isPostedEdit ? (
                <p className="mt-1 font-body text-[11px] text-light-on-surface-variant">
                  Edit or delete existing payments from Sale Details or Customer Khata.
                </p>
              ) : (
                effectiveReceivedNow > grandTotal && (
                  <p className="mt-1 font-body text-body-sm text-error-30">
                    Advance + cash received cannot exceed the Grand Total.
                  </p>
                )
              )}
            </div>

            <div>
              <label
                htmlFor="pay-method"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Payment Method <span className="text-error-30">*</span>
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
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pay-ref"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Payment Reference (Optional)
              </label>
              <input
                id="pay-ref"
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="e.g. Receipt # or bank ref..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>

            <div>
              <label
                htmlFor="pay-notes"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Payment Notes (Optional)
              </label>
              <input
                id="pay-notes"
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Optional note..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>

          <div className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Grand Total
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(grandTotal)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {effectiveAdvanceApplied > 0 ? 'Settled (Adv. + Cash)' : 'Received Now'}
              </span>
              <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                {formatPKR(effectiveReceivedNow)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Remaining Receivable
              </span>
              <span
                className={`font-headline text-headline-sm tabular-nums ${
                  remaining > 0 ? 'text-agriculture-green' : 'text-light-on-surface-variant'
                }`}
              >
                {formatPKR(remaining)}
              </span>
            </div>
          </div>
        </article>

        <aside
          aria-label="Sale Summary"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-4"
        >
          <header className="border-b border-light-outline pb-3.5">
            <h2 className="font-headline text-headline-md text-light-on-surface">Sale Summary</h2>
          </header>

          <dl className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-body text-body-md text-light-on-surface-variant">Subtotal</dt>
              <dd className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(subtotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">
                Total Item Discounts
              </dt>
              <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                - {formatPKR(totalDiscounts)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="overall-discount"
                className="font-body text-body-sm text-light-on-surface-variant"
              >
                Additional Discount (PKR)
              </label>
              <input
                id="overall-discount"
                type="number"
                min={0}
                value={overallDiscount}
                onChange={(e) => setOverallDiscount(Math.max(0, Number(e.target.value)))}
                className="w-32 px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right text-light-on-surface font-body text-body-sm tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="shipping-fee"
                className="font-body text-body-sm text-light-on-surface-variant"
              >
                Shipping Fee (PKR)
              </label>
              <input
                id="shipping-fee"
                type="number"
                min={0}
                disabled={isReversed}
                value={shippingFee}
                onChange={(e) => setShippingFee(Math.max(0, Number(e.target.value)))}
                className="w-32 px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right text-light-on-surface font-body text-body-sm tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface disabled:opacity-60"
              />
            </div>

            {effectiveCashGiven > 0 && (
              <div className="flex items-center justify-between gap-4">
                <dt className="font-body text-body-sm text-tertiary-40">
                  Cash / Money Given
                </dt>
                <dd className="font-label text-label-md text-tertiary-40 tabular-nums">
                  + {formatPKR(effectiveCashGiven)}
                </dd>
              </div>
            )}

            <div className="pt-3 border-t border-light-outline flex flex-col gap-1">
              <dt className="font-label text-label-md text-light-on-surface-variant">Grand Total</dt>
              <dd className="font-metric text-metric-lg text-light-primary tabular-nums">
                {formatPKR(grandTotal)}
              </dd>
            </div>
          </dl>
        </aside>
      </section>

      {/* Notes */}
      <section
        aria-label="Additional Notes"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-3"
      >
        <label htmlFor="sale-notes" className="font-headline text-headline-sm text-light-on-surface">
          Notes (Optional)
        </label>
        <textarea
          id="sale-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add any additional information about this sale..."
          className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
        />
      </section>

      {/* Bottom Action Bar */}
      <footer className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 text-light-on-surface-variant">
          <span className="material-symbols-outlined text-[18px] text-light-primary">info</span>
          <span className="font-body text-body-sm">
            {isWalkIn
              ? 'Posting this sale will reduce product stock and record any payment received.'
              : "Posting this sale will reduce product stock and update the customer's khata."}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/sales"
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg whitespace-nowrap"
          >
            Cancel
          </Link>
          {!isPostedEdit && !isReversed && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSaveDraft}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              Save as Draft
            </button>
          )}
          {!isReversed && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={validateAndOpenConfirm}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface border border-light-primary text-light-primary hover:bg-primary-99 font-label text-label-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>{isPostedEdit ? 'Save & Update Sale' : 'Save & Post Sale'}</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSavePostAndPrint}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">print</span>
                <span>{isPostedEdit ? 'Save, Update & Print' : 'Save, Post & Print'}</span>
              </button>
            </>
          )}
        </div>
      </footer>

      {/* Add New Customer Modal */}
      <Modal
        open={newCustomerOpen}
        onClose={() => setNewCustomerOpen(false)}
        title="Add New Customer"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddCustomerSubmit} className="flex flex-col gap-4" noValidate>
          {newCustError && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {newCustError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Customer Name <span className="text-error-30">*</span>
              </label>
              <input
                type="text"
                required
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="e.g. Tariq Mahmood"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Phone Number (Optional)
              </label>
              <input
                type="tel"
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
                City / Mandi Address <span className="text-error-30">*</span>
              </label>
              <input
                type="text"
                required
                value={newCustAddress}
                onChange={(e) => setNewCustAddress(e.target.value)}
                placeholder="e.g. Chak 18 SB, Sargodha"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
                Status
              </label>
              <select
                value={newCustStatus}
                onChange={(e) => setNewCustStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={newCustNotes}
              onChange={(e) => setNewCustNotes(e.target.value)}
              placeholder="Credit terms or buyer remarks..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewCustomerOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm & Post Modal */}
      <Modal
        open={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title="Confirm & Post Sale"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Back to Edit
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmPost}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface border border-light-primary text-light-primary hover:bg-primary-99 font-label text-label-lg cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              <span>Confirm &amp; Post</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitPostedSale(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              <span>Post &amp; Print</span>
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Posting <span className="font-label text-label-lg text-light-on-surface">{editId || 'New Sale'}</span>{' '}
            will reduce sold product stock
            {buyerType === 'customer' && selectedCustomer ? (
              <>
                , update{' '}
                <span className="font-label text-label-lg text-light-on-surface">
                  {selectedCustomer.name}
                </span>
                &apos;s khata,
              </>
            ) : buyerType === 'farmer' && selectedFarmer ? (
              <>
                , record items taken in{' '}
                <span className="font-label text-label-lg text-light-on-surface">
                  {selectedFarmer.name}
                </span>
                &apos;s Farmer Khata,
              </>
            ) : (
              <>
                {' '}for{' '}
                <span className="font-label text-label-lg text-light-on-surface">
                  {walkInName.trim() || 'Walk-in Customer'}
                </span>
              </>
            )}{' '}
            and record any payment received.
          </p>
          <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Grand Total
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(grandTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                {effectiveAdvanceApplied > 0 ? 'Settled (Adv. + Cash)' : 'Received Now'}
              </span>
              <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                {formatPKR(effectiveReceivedNow)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Remaining Receivable
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(remaining)}
              </span>
            </div>
          </div>
        </div>
      </Modal>

      {branchRequestTarget && (
        <BranchTransferModal
          open={Boolean(branchRequestTarget)}
          onClose={() => setBranchRequestTarget(null)}
          mode="request"
          initialProductCode={branchRequestTarget.productCode}
          initialQty={branchRequestTarget.qty}
        />
      )}
    </>
  );
};
