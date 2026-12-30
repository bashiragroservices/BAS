import { mockStore } from '@/data/mockStore';
import { PageSizeOption, PaginatedResponse, Product, StockMovement } from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export interface ProductListSummary {
  count: number;
  totalValue: number;
  lowStock: number;
  outOfStock: number;
  brands: string[];
}

export interface StockMovementSummary {
  totalIn: number;
  totalOut: number;
  netChange: number;
  months: string[];
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const stockService = {
  async listProducts(): Promise<Product[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Product[]>('/stock/products');
    return mockStore.db.products.map((p) => ({ ...p }));
  },

  async listProductsPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    category?: string;
    status?: string;
    brand?: string;
    sortBy?: string;
  }): Promise<PaginatedResponse<Product, ProductListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<Product, ProductListSummary>>(
        `/stock/products${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.products.map((p) => ({ ...p }));
    return { items, total: items.length, page: 1, limit: params.limit, totalPages: 1 };
  },

  async getProductByCode(code: string): Promise<Product | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Product>(`/stock/products/${code}`);
    return mockStore.db.products.find((p) => p.code === code);
  },

  async listMovements(productCode?: string): Promise<StockMovement[]> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<StockMovement[]>(
        productCode ? `/stock/products/${productCode}/movements` : '/stock/movements',
      );
    }
    return mockStore.db.stockMovements.filter(
      (m) => !productCode || m.productCode === productCode,
    );
  },

  async listMovementsPaginated(
    productCode: string,
    params: {
      page: number;
      limit: PageSizeOption;
      search?: string;
      type?: string;
      date?: string;
      period?: string;
    },
  ): Promise<PaginatedResponse<StockMovement, StockMovementSummary>> {
    return httpClient.request<PaginatedResponse<StockMovement, StockMovementSummary>>(
      `/stock/products/${productCode}/movements${buildQuery({ paginated: 'true', ...params })}`,
    );
  },

  async saveProduct(
    payload: Omit<Product, 'id'> & {
      openingQty?: number;
      openingDate?: string;
      isEdit?: boolean;
    },
  ): Promise<Product> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Product>('/stock/products', {
        method: payload.isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.saveProduct(payload);
  },

  async addOpeningStock(
    productCode: string,
    payload: { qty: number; unitCost?: number; date: string; notes?: string },
  ): Promise<Product> {
    return httpClient.request<Product>(`/stock/products/${productCode}/opening-stock`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async adjustStock(
    productCode: string,
    mode: 'Reduce Stock (−)',
    qty: number,
    reason: string,
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/stock/products/${productCode}/adjust`, {
        method: 'POST',
        body: JSON.stringify({ mode, qty, reason }),
      });
      return;
    }
    mockStore.adjustProductStock(productCode, mode, qty, reason);
  },

  async toggleStatus(productCode: string): Promise<Product | undefined> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Product>(`/stock/products/${productCode}/toggle-status`, {
        method: 'PATCH',
      });
    }
    return mockStore.toggleProductStatus(productCode);
  },

  async deleteProduct(productCode: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/stock/products/${productCode}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },

  async updateAdjustment(
    productCode: string,
    movementNo: string,
    payload: { qty: number; reason: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/stock/products/${productCode}/movements/${movementNo}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return;
    }
    throw new Error('Editing adjustments is only supported when connected to the backend API.');
  },

  async deleteAdjustment(productCode: string, movementNo: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/stock/products/${productCode}/movements/${movementNo}`, {
        method: 'DELETE',
      });
      return;
    }
    throw new Error('Deleting adjustments is only supported when connected to the backend API.');
  },
};
