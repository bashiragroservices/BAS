export type PageSizeOption = number | 'all';

export interface PaginatedResponse<T, S = undefined> {
  items: T[];
  total: number;
  page: number;
  limit: PageSizeOption;
  totalPages: number;
  summary?: S;
}

export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid';
export type DocumentStatus = 'Posted' | 'Draft' | 'Reversed';
export type EntityStatus = 'Active' | 'Inactive';
export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';
export type PaymentMethod =
  | 'Cash'
  | 'Bank Transfer'
  | 'Cheque'
  | 'EasyPaisa / JazzCash'
  | 'Easypaisa'
  | 'JazzCash'
  | 'Other';
export type Division = 'Agriculture Store' | 'Aarat Trading';

export interface AuthUser {
  id: string;
  name: string;
  identity: string;
  role: 'Owner' | 'Staff';
  avatarUrl: string;
  branchName: string;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  category: 'Seeds' | 'Fertilizers' | 'Pesticides' | 'Micronutrients' | 'Equipment';
  brand: string;
  packing: string;
  unit: string;
  availableQty: number;
  openingQty?: number;
  openingDate?: string;
  minStock: number;
  purchasePrice: number;
  salePrice: number;
  status: EntityStatus;
}

export interface StockMovement {
  id: string;
  productCode: string;
  date: string;
  reference: string;
  type: 'Purchase' | 'Sale' | 'Adjustment' | 'Reversal' | 'Opening' | 'Payroll' | 'Aarat Advance';
  partyOrDescription: string;
  qtyIn: number;
  qtyOut: number;
  balanceAfter: number;
}

export type SaleItemSource = 'store' | 'aarat';
export type SaleDivision = 'store' | 'aarat' | 'mixed';
export type SaleBuyerType = 'customer' | 'walkin' | 'farmer';

export interface SaleItem {
  id: string;
  itemSource?: SaleItemSource;
  productCode: string;
  commodityCode?: string;
  productName: string;
  category: string;
  packing: string;
  unit: string;
  qty: number;
  qtyInMann?: number;
  rate: number;
  discount: number;
  lineTotal: number;
}

export interface PaymentRecord {
  id: string;
  date: string;
  reference: string;
  method: PaymentMethod;
  amount: number;
  recordedBy: string;
  notes?: string;
}

export interface SaleRecord {
  id: string; // e.g. INV-0085
  date: string;
  isoDate: string;
  buyerType?: SaleBuyerType;
  isWalkIn?: boolean;
  customerCode: string;
  farmerCode?: string;
  customerName: string;
  customerPhone: string;
  saleDivision?: SaleDivision;
  storePortion?: number;
  aaratPortion?: number;
  itemsCount: number;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  shippingFee?: number;
  cashGiven?: number;
  cashGivenNotes?: string;
  totalAmount: number;
  advanceApplied?: number;
  receivedAmount: number;
  status: DocumentStatus;
  dispatchRef?: string;
  notes?: string;
  payments: PaymentRecord[];
}

export interface PurchaseItem {
  id: string;
  productCode: string;
  productName: string;
  category: string;
  packing: string;
  unit: string;
  qty: number;
  rate: number;
  lineTotal: number;
}

export interface PurchaseRecord {
  id: string; // e.g. PUR-0025
  date: string;
  isoDate: string;
  supplierCode: string;
  supplierName: string;
  supplierPhone: string;
  itemsCount: number;
  items: PurchaseItem[];
  subtotal: number;
  otherCharges: number;
  totalAmount: number;
  paidAmount: number;
  status: DocumentStatus;
  notes?: string;
  payments: PaymentRecord[];
}

export interface Customer {
  code: string; // CUS-001
  initials: string;
  name: string;
  phone: string;
  address: string;
  openingStoreBalance: number;
  openingAaratBalance?: number;
  storeBalance: number;
  aaratBalance: number;
  lastTx: string;
  isoDate: string;
  status: EntityStatus;
  notes?: string;
}

export interface Supplier {
  code: string; // SUP-001
  initials: string;
  name: string;
  contactPerson?: string;
  phone: string;
  address: string;
  openingBalance: number;
  currentBalance: number;
  lastTx: string;
  isoDate: string;
  status: EntityStatus;
  notes?: string;
}

export type FarmerAdvanceType = 'Cash' | 'Store Items' | 'Mixed' | 'Cash Recovery';

export interface FarmerAdvanceItem {
  id: string;
  source: 'store' | 'manual';
  productCode: string;
  itemName: string;
  category: string;
  packing: string;
  unit: string;
  qty: number;
  unitRate: number;
  lineTotal: number;
}

export interface FarmerAdvance {
  id: string;
  advanceNo: string;
  farmerCode: string;
  farmerName: string;
  date: string;
  isoDate: string;
  advanceType: FarmerAdvanceType;
  seasonLabel: string;
  cashAmount: number;
  itemsAmount: number;
  totalAmount: number;
  paymentMethod?: string;
  reference: string;
  notes?: string;
  recordedBy: string;
  items: FarmerAdvanceItem[];
}

export interface Farmer {
  code: string; // FRM-001
  initials: string;
  name: string;
  fatherName?: string;
  cnic?: string;
  phone: string;
  village: string;
  tehsil?: string;
  openingBalance: number;
  openingBalanceType?: 'payable' | 'advance';
  currentPayable: number;
  totalCashAdvanced?: number;
  totalItemsAdvanced?: number;
  lastPurchase: string;
  isoDate: string;
  status: EntityStatus;
  notes?: string;
}

export interface KhataLedgerEntry {
  id: string;
  partyCode: string; // CUS-001 | SUP-001 | FRM-001
  partyType: 'customer' | 'supplier' | 'farmer';
  date: string;
  reference: string;
  type?:
    | 'Opening'
    | 'Purchase'
    | 'Sale'
    | 'Cash Given'
    | 'Payment'
    | 'Reversal'
    | 'Adjustment'
    | 'Cash Advance'
    | 'Items Advance'
    | 'Cash Recovery';
  division?: Division;
  description: string;
  deductions?: number;
  debit: number;
  credit: number;
  runningBalance: number;
  method?: string;
  recordedBy?: string;
}

export interface AaratDeduction {
  id: string;
  type: string;
  description: string;
  amount: number;
}

export interface AaratPurchase {
  id: string; // ARP-0042
  date: string;
  isoDate: string;
  farmerCode: string;
  farmerName: string;
  village: string;
  phone: string;
  commodityCode: string;
  commodityName: string;
  grossWeightKg: number;
  bardanaKg: number;
  netWeightKg: number;
  ratePer40Kg: number;
  grossAmount: number;
  deductions: AaratDeduction[];
  totalDeductions?: number;
  netPayable?: number;
  advanceAdjusted?: number;
  adjustAgainstAdvance?: boolean;
  paidAmount: number;
  status: DocumentStatus;
  vehicleRef?: string;
  lotRef?: string;
  notes?: string;
  payments: PaymentRecord[];
}

export interface Commodity {
  code: string; // CMD-101
  name: string;
  variety: string;
  category: 'Rice / Paddy' | 'Grains' | 'Fiber' | 'Oilseeds' | 'Pulses / Beans';
  kgPerMann: number;
  availMann: number;
  openingMann?: number;
  openingDate?: string;
  minAlertMann: number;
  avgRatePerMann: number;
  refSaleRatePerMann: number;
  description?: string;
  status: EntityStatus;
}

export interface CommodityMovement {
  id: string;
  commodityCode: string;
  date: string;
  reference: string;
  type: 'Aarat Purchase' | 'Aarat Sale' | 'Adjustment' | 'Reversal' | 'Opening' | 'Payroll';
  partyOrDescription: string;
  qtyChangeMann: number;
  balanceAfterMann: number;
}

export interface AaratSale {
  id: string; // AAR-0018
  date: string;
  isoDate: string;
  isWalkIn?: boolean;
  customerCode: string;
  customerName: string;
  customerPhone: string;
  commodityCode: string;
  commodityName: string;
  qty: number;
  unit: 'Mann' | 'kg';
  qtyInMann: number;
  ratePerUnit: number;
  discount: number;
  shippingFee?: number;
  totalAmount: number;
  advanceApplied?: number;
  receivedAmount: number;
  status: DocumentStatus;
  dispatchRef?: string;
  notes?: string;
  payments: PaymentRecord[];
}

export interface DashboardTransactionRow {
  id: string;
  date: string;
  partyName: string;
  txType: string;
  division: 'store' | 'aarat';
  divisionLabel: Division;
  amount: number;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
  targetRoute: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  tone: 'error' | 'secondary' | 'tertiary';
  icon: string;
  read: boolean;
  targetRoute?: string;
}

export type PayrollEntryType =
  | 'Opening'
  | 'Salary'
  | 'Cash Payout'
  | 'In-Kind Goods'
  | 'Bonus'
  | 'Deduction';

export type InKindSource = 'aarat' | 'store' | 'manual';

export interface Employee {
  code: string;
  initials: string;
  name: string;
  designation: string;
  branchCode?: string | null;
  branchName?: string | null;
  phone: string;
  cnic: string | null;
  address: string;
  joiningDate: string;
  isoJoiningDate: string;
  agreedSalary: number;
  openingBalance: number;
  currentBalance: number;
  lastTx: string;
  isoDate: string;
  status: EntityStatus;
  notes: string | null;
  selectedMonth: string;
  monthCashDrawn: number;
  monthGoodsDrawn: number;
  monthTotalDrawn: number;
  monthSalaryPosted: number;
  monthBonus: number;
  monthDeduction: number;
  monthExceededBy: number;
  hasPostedMonthSalary: boolean;
}

export interface PayrollEntry {
  id: string;
  entryNo: string;
  employeeCode: string;
  employeeName: string;
  date: string;
  isoDate: string;
  salaryMonth: string;
  type: PayrollEntryType;
  description: string;
  paymentMethod?: PaymentMethod | string;
  reference: string;
  inKindSource?: InKindSource;
  commodityCode?: string;
  productCode?: string;
  itemName?: string;
  itemQty?: number;
  itemUnit?: string;
  qtyInMann?: number;
  credit: number;
  debit: number;
  runningBalance: number;
  notes?: string;
  recordedBy: string;
}

export type BranchTransferDirection = 'dispatch' | 'request';
export type BranchTransferStatus = 'Pending' | 'Fulfilled' | 'Cancelled';
export type BranchKhataEntryType =
  | 'Opening'
  | 'Stock Dispatch'
  | 'Stock Return'
  | 'Payment'
  | 'Adjustment'
  | 'Reversal';

export interface Branch {
  code: string;
  initials: string;
  name: string;
  managerName: string;
  phone: string;
  address: string;
  openingBalance: number;
  currentBalance: number;
  lastTx: string;
  isoDate: string;
  status: EntityStatus;
  notes: string | null;
  stockItemsCount: number;
  stockTotalQty: number;
  stockTotalValue: number;
  pendingRequestsCount: number;
  staffCount: number;
  monthlyPayrollTotal: number;
}

export interface BranchStockBalance {
  id: string;
  branchCode: string;
  branchName: string;
  managerName: string;
  branchPhone: string;
  productCode: string;
  productName: string;
  category: string;
  packing: string;
  unit: string;
  availableQty: number;
  avgUnitRate: number;
  stockValue: number;
  lastTransferDate: string;
}

export interface BranchTransferItem {
  id: string;
  productCode: string;
  productName: string;
  category: string;
  packing: string;
  unit: string;
  qty: number;
  rate: number;
  lineTotal: number;
}

export interface BranchTransfer {
  id: string;
  transferNo: string;
  branchCode: string;
  branchName: string;
  direction: BranchTransferDirection;
  date: string;
  isoDate: string;
  status: BranchTransferStatus;
  itemsCount: number;
  totalAmount: number;
  reason?: string;
  notes?: string;
  items: BranchTransferItem[];
}

export interface BranchPayment {
  id: string;
  branchCode: string;
  branchName: string;
  date: string;
  isoDate: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes?: string;
  recordedBy: string;
}

export interface BranchKhataEntry {
  id: string;
  branchCode: string;
  date: string;
  isoDate: string;
  reference: string;
  type: BranchKhataEntryType;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  method?: string;
  recordedBy: string;
}
