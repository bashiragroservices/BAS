import { mockStore } from '@/data/mockStore';
import { PageSizeOption, PaginatedResponse, PaymentMethod, PurchaseRecord } from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export interface PurchaseListSummary {
  total: number;
  paid: number;
  remaining: number;
  count: number;
  suppliers: string[];
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const purchaseService = {
  async list(): Promise<PurchaseRecord[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<PurchaseRecord[]>('/purchases');
    return mockStore.db.purchases.map((p) => ({ ...p, items: [...p.items], payments: [...p.payments] }));
  },

  async listPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    supplier?: string;
    paymentStatus?: string;
    status?: string;
    sortBy?: string;
  }): Promise<PaginatedResponse<PurchaseRecord, PurchaseListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<PurchaseRecord, PurchaseListSummary>>(
        `/purchases${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.purchases.map((p) => ({ ...p, items: [...p.items], payments: [...p.payments] }));
    return { items, total: items.length, page: 1, limit: params.limit, totalPages: 1 };
  },

  async getById(id: string): Promise<PurchaseRecord | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<PurchaseRecord>(`/purchases/${id}`);
    return mockStore.db.purchases.find((p) => p.id === id);
  },

  async save(
    payload: Omit<PurchaseRecord, 'id' | 'payments'> & { id?: string },
  ): Promise<PurchaseRecord> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PurchaseRecord>(
        payload.id ? `/purchases/${payload.id}` : '/purchases',
        {
          method: payload.id ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    return mockStore.savePurchase(payload);
  },

  async makePayment(
    purchaseId: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string; notes?: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/purchases/${purchaseId}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.makePurchasePayment(
      purchaseId,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
      payload.notes,
    );
  },

  async reverse(purchaseId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/purchases/${purchaseId}/reverse`, { method: 'POST' });
      return;
    }
    mockStore.reversePurchase(purchaseId);
  },

  async remove(purchaseId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/purchases/${purchaseId}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },
};
