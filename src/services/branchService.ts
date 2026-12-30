import {
  Branch,
  BranchKhataEntry,
  BranchPayment,
  BranchStockBalance,
  BranchTransfer,
  BranchTransferDirection,
  BranchTransferStatus,
  PageSizeOption,
  PaginatedResponse,
  PaymentMethod,
} from '@/types/domain';
import { httpClient } from './httpClient';

export interface BranchListSummary {
  totalBranches: number;
  activeCount: number;
  stockValue: number;
  totalReceivable: number;
  totalMonthlyPayroll: number;
  dueBranchesCount: number;
}

export const branchService = {
  async list(search?: string): Promise<Branch[]> {
    const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return httpClient.request<Branch[]>(`/branches${qs}`);
  },

  async listPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    status?: 'all' | 'Active' | 'Inactive';
    dueOnly?: boolean;
  }): Promise<PaginatedResponse<Branch, BranchListSummary>> {
    const qs = new URLSearchParams({
      paginated: 'true',
      page: String(params.page),
      limit: String(params.limit),
    });
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.status) qs.set('status', params.status);
    if (params.dueOnly !== undefined) qs.set('dueOnly', String(params.dueOnly));
    return httpClient.request<PaginatedResponse<Branch, BranchListSummary>>(
      `/branches?${qs.toString()}`,
    );
  },

  async getByCode(code: string): Promise<Branch> {
    return httpClient.request<Branch>(`/branches/${encodeURIComponent(code)}`);
  },

  async create(payload: {
    name: string;
    managerName?: string;
    phone: string;
    address: string;
    openingBalanceType: 'receivable' | 'advance';
    openingBalance: number;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Promise<Branch> {
    return httpClient.request<Branch>('/branches', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async update(
    code: string,
    payload: {
      name: string;
      managerName?: string;
      phone: string;
      address: string;
      openingBalanceType?: 'receivable' | 'advance';
      openingBalance?: number;
      status: 'Active' | 'Inactive';
      notes?: string;
    },
  ): Promise<Branch> {
    return httpClient.request<Branch>(`/branches/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async toggleStatus(code: string): Promise<Branch> {
    return httpClient.request<Branch>(`/branches/${encodeURIComponent(code)}/toggle-status`, {
      method: 'PATCH',
    });
  },

  async remove(code: string): Promise<void> {
    await httpClient.request(`/branches/${encodeURIComponent(code)}`, { method: 'DELETE' });
  },

  async getStockAvailability(productCode?: string): Promise<BranchStockBalance[]> {
    const qs = productCode?.trim()
      ? `?productCode=${encodeURIComponent(productCode.trim())}`
      : '';
    return httpClient.request<BranchStockBalance[]>(`/branches/stock-availability${qs}`);
  },

  async getBranchStock(code: string): Promise<BranchStockBalance[]> {
    return httpClient.request<BranchStockBalance[]>(`/branches/${encodeURIComponent(code)}/stock`);
  },

  async listTransfers(filters?: {
    branchCode?: string;
    direction?: 'all' | BranchTransferDirection;
    status?: 'all' | BranchTransferStatus;
  }): Promise<BranchTransfer[]> {
    const qs = new URLSearchParams();
    if (filters?.direction && filters.direction !== 'all') qs.set('direction', filters.direction);
    if (filters?.status && filters.status !== 'all') qs.set('status', filters.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    if (filters?.branchCode) {
      return httpClient.request<BranchTransfer[]>(
        `/branches/${encodeURIComponent(filters.branchCode)}/transfers${suffix}`,
      );
    }
    return httpClient.request<BranchTransfer[]>(`/branches/transfers${suffix}`);
  },

  async dispatchStock(
    branchCode: string,
    payload: {
      date: string;
      fulfillNow?: boolean;
      items: Array<{ productCode: string; qty: number; rate?: number }>;
      reason?: string;
      notes?: string;
    },
  ): Promise<BranchTransfer> {
    return httpClient.request<BranchTransfer>(
      `/branches/${encodeURIComponent(branchCode)}/dispatches`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async requestStock(
    branchCode: string,
    payload: {
      date: string;
      fulfillNow?: boolean;
      items: Array<{ productCode: string; qty: number; rate?: number }>;
      reason?: string;
      notes?: string;
    },
  ): Promise<BranchTransfer> {
    return httpClient.request<BranchTransfer>(
      `/branches/${encodeURIComponent(branchCode)}/requests`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async fulfillTransfer(transferNo: string): Promise<BranchTransfer> {
    return httpClient.request<BranchTransfer>(
      `/branches/transfers/${encodeURIComponent(transferNo)}/fulfill`,
      { method: 'POST' },
    );
  },

  async cancelTransfer(transferNo: string): Promise<BranchTransfer> {
    return httpClient.request<BranchTransfer>(
      `/branches/transfers/${encodeURIComponent(transferNo)}/cancel`,
      { method: 'POST' },
    );
  },

  async deleteTransfer(transferNo: string): Promise<void> {
    await httpClient.request(`/branches/transfers/${encodeURIComponent(transferNo)}`, {
      method: 'DELETE',
    });
  },

  async listLedger(branchCode: string): Promise<BranchKhataEntry[]> {
    return httpClient.request<BranchKhataEntry[]>(
      `/branches/${encodeURIComponent(branchCode)}/ledger`,
    );
  },

  async listPayments(branchCode: string): Promise<BranchPayment[]> {
    return httpClient.request<BranchPayment[]>(
      `/branches/${encodeURIComponent(branchCode)}/payments`,
    );
  },

  async recordPayment(
    branchCode: string,
    payload: {
      amount: number;
      date: string;
      method: PaymentMethod;
      reference?: string;
      notes?: string;
    },
  ): Promise<{ branch: Branch; paymentNo: string }> {
    return httpClient.request<{ branch: Branch; paymentNo: string }>(
      `/branches/${encodeURIComponent(branchCode)}/payments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async updatePayment(
    branchCode: string,
    paymentNo: string,
    payload: {
      amount: number;
      date: string;
      method: PaymentMethod;
      reference?: string;
      notes?: string;
    },
  ): Promise<Branch> {
    return httpClient.request<Branch>(
      `/branches/${encodeURIComponent(branchCode)}/payments/${encodeURIComponent(paymentNo)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
  },

  async deletePayment(branchCode: string, paymentNo: string): Promise<Branch> {
    return httpClient.request<Branch>(
      `/branches/${encodeURIComponent(branchCode)}/payments/${encodeURIComponent(paymentNo)}`,
      { method: 'DELETE' },
    );
  },
};
