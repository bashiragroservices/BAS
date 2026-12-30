import { mockStore } from '@/data/mockStore';
import {
  AaratPurchase,
  AaratSale,
  Commodity,
  CommodityMovement,
  Farmer,
  FarmerAdvance,
  KhataLedgerEntry,
  PageSizeOption,
  PaginatedResponse,
  PaymentMethod,
} from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export interface FarmerListSummary {
  count: number;
  totalAdvanceReceivable: number;
  totalPayable: number;
  totalAdvancedAllTime: number;
  advanceCount: number;
  dueCount: number;
}

export interface FarmerLedgerSummary {
  cropProceeds: number;
  sumDebit: number;
  sumCredit: number;
  closingBalance: number;
}

export interface CommodityListSummary {
  count: number;
  totalVal: number;
  totalMann: number;
  lowCount: number;
}

export interface CommodityMovementSummary {
  openTotal: number;
  inTotal: number;
  outTotal: number;
  adjTotal: number;
  months: string[];
}

export interface AaratPurchaseListSummary {
  totalNet: number;
  totalPaid: number;
  remaining: number;
  totalNetMann: number;
  commodities: string[];
  farmers: string[];
}

export interface AaratSaleListSummary {
  total: number;
  received: number;
  remaining: number;
  totalMann: number;
  totalKg: number;
  commodities: string[];
  customers: string[];
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const aaratService = {
  // Farmers
  async listFarmers(): Promise<Farmer[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Farmer[]>('/aarat/farmers');
    return mockStore.db.farmers.map((f) => ({ ...f }));
  },

  async listFarmersPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    balance?: 'all' | 'advance' | 'due' | 'zero';
    status?: 'all' | 'Active' | 'Inactive';
    date?: string;
  }): Promise<PaginatedResponse<Farmer, FarmerListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<Farmer, FarmerListSummary>>(
        `/aarat/farmers${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.farmers.map((f) => ({ ...f }));
    return { items, total: items.length, page: 1, limit: params.limit, totalPages: 1 };
  },

  async listFarmerLedgerPaginated(
    farmerCode: string,
    params: {
      page: number;
      limit: PageSizeOption;
      from?: string;
      to?: string;
      type?: string;
      search?: string;
    },
  ): Promise<PaginatedResponse<KhataLedgerEntry, FarmerLedgerSummary>> {
    return httpClient.request<PaginatedResponse<KhataLedgerEntry, FarmerLedgerSummary>>(
      `/khata/farmers/${farmerCode}/ledger${buildQuery({ paginated: 'true', ...params })}`,
    );
  },

  async getFarmer(code: string): Promise<Farmer | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Farmer>(`/aarat/farmers/${code}`);
    return mockStore.db.farmers.find((f) => f.code === code);
  },

  async saveFarmer(payload: {
    code?: string;
    name: string;
    fatherName?: string;
    cnic?: string;
    phone: string;
    village: string;
    tehsil?: string;
    openingBalanceType?: 'payable' | 'advance';
    openingBalance: number;
    openingDate?: string;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Promise<Farmer> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Farmer>(
        payload.code ? `/aarat/farmers/${payload.code}` : '/aarat/farmers',
        {
          method: payload.code ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    return mockStore.saveFarmer(payload);
  },

  async makeFarmerPayment(
    farmerCode: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/farmers/${farmerCode}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.makeFarmerPayment(
      farmerCode,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
    );
  },

  async listFarmerAdvances(farmerCode?: string): Promise<FarmerAdvance[]> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<FarmerAdvance[]>(
        farmerCode ? `/aarat/farmers/${farmerCode}/advances` : '/aarat/farmers/advances',
      );
    }
    return [];
  },

  async recordFarmerAdvance(
    farmerCode: string,
    payload: {
      date: string;
      seasonLabel?: string;
      cashAmount: number;
      paymentMethod: PaymentMethod;
      reference?: string;
      notes?: string;
      items: Array<{
        source: 'store' | 'manual';
        productCode?: string;
        itemName?: string;
        category?: string;
        packing?: string;
        unit: string;
        qty: number;
        unitRate: number;
      }>;
    },
  ): Promise<{ advance: FarmerAdvance; farmer: Farmer }> {
    return httpClient.request<{ advance: FarmerAdvance; farmer: Farmer }>(
      `/aarat/farmers/${farmerCode}/advances`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async updateFarmerAdvance(
    advanceNo: string,
    payload: {
      date: string;
      seasonLabel?: string;
      cashAmount: number;
      paymentMethod: PaymentMethod;
      reference?: string;
      notes?: string;
      items: Array<{
        source: 'store' | 'manual';
        productCode?: string;
        itemName?: string;
        category?: string;
        packing?: string;
        unit: string;
        qty: number;
        unitRate: number;
      }>;
    },
  ): Promise<{ advance: FarmerAdvance; farmer: Farmer }> {
    return httpClient.request<{ advance: FarmerAdvance; farmer: Farmer }>(
      `/aarat/farmers/advances/${advanceNo}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
  },

  async deleteFarmerAdvance(
    advanceNo: string,
  ): Promise<{ deletedNo: string; farmer: Farmer }> {
    return httpClient.request<{ deletedNo: string; farmer: Farmer }>(
      `/aarat/farmers/advances/${advanceNo}`,
      {
        method: 'DELETE',
      },
    );
  },

  async recordFarmerRecovery(
    farmerCode: string,
    payload: {
      amount: number;
      date: string;
      method: PaymentMethod;
      reference?: string;
      seasonLabel?: string;
      notes?: string;
    },
  ): Promise<{ advance: FarmerAdvance; farmer: Farmer }> {
    return httpClient.request<{ advance: FarmerAdvance; farmer: Farmer }>(
      `/aarat/farmers/${farmerCode}/recovery`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  // Aarat Purchases
  async listPurchases(): Promise<AaratPurchase[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<AaratPurchase[]>('/aarat/purchases');
    return mockStore.db.aaratPurchases.map((p) => ({
      ...p,
      deductions: [...p.deductions],
      payments: [...p.payments],
    }));
  },

  async getPurchase(id: string): Promise<AaratPurchase | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<AaratPurchase>(`/aarat/purchases/${id}`);
    return mockStore.db.aaratPurchases.find((p) => p.id === id);
  },

  async savePurchase(
    payload: Omit<AaratPurchase, 'id' | 'payments'> & { id?: string },
  ): Promise<AaratPurchase> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<AaratPurchase>(
        payload.id ? `/aarat/purchases/${payload.id}` : '/aarat/purchases',
        {
          method: payload.id ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    return mockStore.saveAaratPurchase(payload);
  },

  async makePurchasePayment(
    purchaseId: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/purchases/${purchaseId}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.makeAaratPurchasePayment(
      purchaseId,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
    );
  },

  async reversePurchase(purchaseId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/purchases/${purchaseId}/reverse`, { method: 'POST' });
      return;
    }
    mockStore.reverseAaratPurchase(purchaseId);
  },

  // Commodities
  async listPurchasesPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    commodity?: string;
    farmer?: string;
    paymentStatus?: string;
    status?: string;
    sortBy?: string;
  }): Promise<PaginatedResponse<AaratPurchase, AaratPurchaseListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<AaratPurchase, AaratPurchaseListSummary>>(
        `/aarat/purchases${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.aaratPurchases.map((p) => ({
      ...p,
      deductions: [...p.deductions],
      payments: [...p.payments],
    }));
    return { items, total: items.length, page: 1, limit: params.limit, totalPages: 1 };
  },

  async listCommodities(): Promise<Commodity[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Commodity[]>('/aarat/commodities');
    return mockStore.db.commodities.map((c) => ({ ...c }));
  },

  async listCommoditiesPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    category?: string;
    status?: string;
    sortBy?: string;
  }): Promise<PaginatedResponse<Commodity, CommodityListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<Commodity, CommodityListSummary>>(
        `/aarat/commodities${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.commodities.map((c) => ({ ...c }));
    return { items, total: items.length, page: 1, limit: params.limit, totalPages: 1 };
  },

  async getCommodity(code: string): Promise<Commodity | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Commodity>(`/aarat/commodities/${code}`);
    return mockStore.db.commodities.find((c) => c.code === code);
  },

  async listCommodityMovements(code?: string): Promise<CommodityMovement[]> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<CommodityMovement[]>(
        code ? `/aarat/commodities/${code}/movements` : '/aarat/commodities/movements',
      );
    }
    return mockStore.db.commodityMovements.filter((m) => !code || m.commodityCode === code);
  },

  async listCommodityMovementsPaginated(
    code: string,
    params: {
      page: number;
      limit: PageSizeOption;
      search?: string;
      type?: string;
      date?: string;
    },
  ): Promise<PaginatedResponse<CommodityMovement, CommodityMovementSummary>> {
    return httpClient.request<PaginatedResponse<CommodityMovement, CommodityMovementSummary>>(
      `/aarat/commodities/${code}/movements${buildQuery({ paginated: 'true', ...params })}`,
    );
  },

  async saveCommodity(
    payload: Commodity & { openingMann?: number; openingDate?: string },
  ): Promise<Commodity> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Commodity>('/aarat/commodities', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.saveCommodity(payload);
  },

  async addCommodityOpeningStock(
    code: string,
    payload: { qtyMann: number; ratePerMann?: number; date: string; notes?: string },
  ): Promise<Commodity> {
    return httpClient.request<Commodity>(`/aarat/commodities/${code}/opening-stock`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async adjustCommodity(
    code: string,
    mode: 'Reduce Stock (−)',
    qtyMann: number,
    reason: string,
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/commodities/${code}/adjust`, {
        method: 'POST',
        body: JSON.stringify({ mode, qtyMann, reason }),
      });
      return;
    }
    mockStore.adjustCommodityStock(code, mode, qtyMann, reason);
  },

  // Aarat Sales
  async listSales(): Promise<AaratSale[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<AaratSale[]>('/aarat/sales');
    return mockStore.db.aaratSales.map((s) => ({ ...s, payments: [...s.payments] }));
  },

  async listSalesPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    commodity?: string;
    customer?: string;
    paymentStatus?: string;
    status?: string;
    sortBy?: string;
  }): Promise<PaginatedResponse<AaratSale, AaratSaleListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<AaratSale, AaratSaleListSummary>>(
        `/aarat/sales${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.aaratSales.map((s) => ({ ...s, payments: [...s.payments] }));
    return { items, total: items.length, page: 1, limit: params.limit, totalPages: 1 };
  },

  async getSale(id: string): Promise<AaratSale | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<AaratSale>(`/aarat/sales/${id}`);
    return mockStore.db.aaratSales.find((s) => s.id === id);
  },

  async saveSale(
    payload: Omit<AaratSale, 'id' | 'payments'> & { id?: string },
  ): Promise<AaratSale> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<AaratSale>(
        payload.id ? `/aarat/sales/${payload.id}` : '/aarat/sales',
        {
          method: payload.id ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    return mockStore.saveAaratSale(payload);
  },

  async receiveSalePayment(
    saleId: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/sales/${saleId}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.receiveAaratSalePayment(
      saleId,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
    );
  },

  async reverseSale(saleId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/sales/${saleId}/reverse`, { method: 'POST' });
      return;
    }
    mockStore.reverseAaratSale(saleId);
  },

  async deleteFarmer(farmerCode: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/farmers/${farmerCode}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },

  async updateFarmerPayment(
    farmerCode: string,
    paymentNo: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string; notes?: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/farmers/${farmerCode}/payments/${paymentNo}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return;
    }
    throw new Error('Editing payments is only supported when connected to the backend API.');
  },

  async deleteFarmerPayment(farmerCode: string, paymentNo: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/farmers/${farmerCode}/payments/${paymentNo}`, {
        method: 'DELETE',
      });
      return;
    }
    throw new Error('Deleting payments is only supported when connected to the backend API.');
  },

  async deletePurchase(purchaseId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/purchases/${purchaseId}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },

  async deleteCommodity(commodityCode: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/commodities/${commodityCode}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },

  async updateCommodityAdjustment(
    commodityCode: string,
    movementNo: string,
    payload: { qtyMann: number; reason: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/commodities/${commodityCode}/movements/${movementNo}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return;
    }
    throw new Error('Editing adjustments is only supported when connected to the backend API.');
  },

  async deleteCommodityAdjustment(commodityCode: string, movementNo: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/commodities/${commodityCode}/movements/${movementNo}`, {
        method: 'DELETE',
      });
      return;
    }
    throw new Error('Deleting adjustments is only supported when connected to the backend API.');
  },

  async deleteSale(saleId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/sales/${saleId}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },
};
