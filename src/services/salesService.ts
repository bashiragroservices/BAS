import { mockStore } from '@/data/mockStore';
import { PageSizeOption, PaginatedResponse, PaymentMethod, SaleRecord } from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export interface SaleListSummary {
  totalSales: number;
  totalReceived: number;
  outstanding: number;
  count: number;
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

export const salesService = {
  async list(): Promise<SaleRecord[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<SaleRecord[]>('/sales');
    return mockStore.db.sales.map((s) => ({ ...s, items: [...s.items], payments: [...s.payments] }));
  },

  async listPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    division?: 'all' | 'store' | 'aarat' | 'mixed';
    customer?: string;
    paymentStatus?: string;
    status?: string;
    sortBy?: string;
  }): Promise<PaginatedResponse<SaleRecord, SaleListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<SaleRecord, SaleListSummary>>(
        `/sales${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.sales.map((s) => ({ ...s, items: [...s.items], payments: [...s.payments] }));
    return { items, total: items.length, page: 1, limit: params.limit, totalPages: 1 };
  },

  async getById(id: string): Promise<SaleRecord | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<SaleRecord>(`/sales/${id}`);
    return mockStore.db.sales.find((s) => s.id === id);
  },

  async save(payload: Omit<SaleRecord, 'id' | 'payments'> & { id?: string }): Promise<SaleRecord> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<SaleRecord>(payload.id ? `/sales/${payload.id}` : '/sales', {
        method: payload.id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.saveSale(payload);
  },

  async receivePayment(
    saleId: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string; notes?: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/sales/${saleId}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.receiveSalePayment(
      saleId,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
      payload.notes,
    );
  },

  async reverse(saleId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/sales/${saleId}/reverse`, { method: 'POST' });
      return;
    }
    mockStore.reverseSale(saleId);
  },

  async remove(saleId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/sales/${saleId}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },
};
