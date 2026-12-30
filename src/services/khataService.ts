import { mockStore } from '@/data/mockStore';
import {
  Customer,
  KhataLedgerEntry,
  PageSizeOption,
  PaginatedResponse,
  PaymentMethod,
  Supplier,
} from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export interface CustomerListSummary {
  totalCustomers: number;
  totalReceivables: number;
  outstandingCount: number;
  zeroCount: number;
  totalAdvanceCredits: number;
}

export interface CustomerLedgerSummary {
  sumDebit: number;
  sumCredit: number;
  totalDebits: number;
  totalCredits: number;
  closingBalance: number;
}

export interface SupplierListSummary {
  total: number;
  totalPayables: number;
  totalAdvances: number;
  withBalance: number;
  settled: number;
}

export interface SupplierLedgerSummary {
  totalPurchases: number;
  totalPayments: number;
  sumDebit: number;
  sumCredit: number;
  closingBalance: number;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const khataService = {
  async listCustomers(): Promise<Customer[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Customer[]>('/khata/customers');
    return mockStore.db.customers.map((c) => ({ ...c }));
  },

  async listCustomersPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    division?: 'all' | 'store' | 'aarat';
    balance?: 'all' | 'outstanding' | 'advance' | 'zero';
    status?: 'all' | 'Active' | 'Inactive';
    date?: string;
  }): Promise<PaginatedResponse<Customer, CustomerListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<Customer, CustomerListSummary>>(
        `/khata/customers${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.customers.map((c) => ({ ...c }));
    return {
      items,
      total: items.length,
      page: 1,
      limit: params.limit,
      totalPages: 1,
    };
  },

  async getCustomer(code: string): Promise<Customer | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Customer>(`/khata/customers/${code}`);
    return mockStore.db.customers.find((c) => c.code === code);
  },

  async addCustomer(payload: {
    name: string;
    phone: string;
    address: string;
    openingBalanceType?: 'opening' | 'advance';
    openingBalance: number;
    openingAaratBalance?: number;
    openingDate?: string;
    advancePaymentMethod?: PaymentMethod;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Promise<Customer> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Customer>('/khata/customers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.addCustomer(payload);
  },

  async updateCustomer(
    customerCode: string,
    payload: {
      name: string;
      phone: string;
      address: string;
      openingBalance?: number;
      openingAaratBalance?: number;
      status: 'Active' | 'Inactive';
      notes?: string;
    },
  ): Promise<Customer> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Customer>(`/khata/customers/${customerCode}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.updateCustomer(customerCode, payload);
  },

  async toggleCustomerStatus(customerCode: string): Promise<Customer> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Customer>(`/khata/customers/${customerCode}/toggle-status`, {
        method: 'PATCH',
      });
    }
    return mockStore.toggleCustomerStatus(customerCode);
  },

  async receiveCustomerPayment(
    customerCode: string,
    payload: {
      amount: number;
      date: string;
      method: PaymentMethod;
      division: 'Agriculture Store' | 'Aarat Trading';
      reference: string;
      notes?: string;
    },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/customers/${customerCode}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.receiveCustomerPayment(
      customerCode,
      payload.amount,
      payload.date,
      payload.method,
      payload.division,
      payload.reference,
    );
  },

  async listSuppliers(): Promise<Supplier[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Supplier[]>('/khata/suppliers');
    return mockStore.db.suppliers.map((s) => ({ ...s }));
  },

  async listSuppliersPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    balance?: 'all' | 'outstanding' | 'advance' | 'zero';
    status?: 'all' | 'Active' | 'Inactive';
    date?: string;
  }): Promise<PaginatedResponse<Supplier, SupplierListSummary>> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PaginatedResponse<Supplier, SupplierListSummary>>(
        `/khata/suppliers${buildQuery({ paginated: 'true', ...params })}`,
      );
    }
    const items = mockStore.db.suppliers.map((s) => ({ ...s }));
    return {
      items,
      total: items.length,
      page: 1,
      limit: params.limit,
      totalPages: 1,
    };
  },

  async getSupplier(codeOrName: string): Promise<Supplier | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Supplier>(`/khata/suppliers/${codeOrName}`);
    return mockStore.db.suppliers.find(
      (s) => s.code === codeOrName || s.name.toLowerCase() === codeOrName.toLowerCase(),
    );
  },

  async addSupplier(payload: {
    name: string;
    contactPerson?: string;
    phone: string;
    address: string;
    openingBalanceType?: 'payable' | 'advance';
    openingBalance: number;
    openingDate?: string;
    advancePaymentMethod?: PaymentMethod;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Promise<Supplier> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Supplier>('/khata/suppliers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.addSupplier(payload);
  },

  async updateSupplier(
    supplierCode: string,
    payload: {
      name: string;
      contactPerson?: string;
      phone: string;
      address: string;
      openingBalance?: number;
      status: 'Active' | 'Inactive';
      notes?: string;
    },
  ): Promise<Supplier> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Supplier>(`/khata/suppliers/${supplierCode}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.updateSupplier(supplierCode, payload);
  },

  async toggleSupplierStatus(supplierCode: string): Promise<Supplier> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Supplier>(`/khata/suppliers/${supplierCode}/toggle-status`, {
        method: 'PATCH',
      });
    }
    return mockStore.toggleSupplierStatus(supplierCode);
  },

  async makeSupplierPayment(
    supplierCode: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/suppliers/${supplierCode}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.makeSupplierPayment(
      supplierCode,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
    );
  },

  async listLedgerEntries(
    partyType: 'customer' | 'supplier' | 'farmer',
    partyCode: string,
  ): Promise<KhataLedgerEntry[]> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<KhataLedgerEntry[]>(`/khata/${partyType}s/${partyCode}/ledger`);
    }
    return mockStore.db.khataEntries.filter(
      (e) => e.partyType === partyType && e.partyCode === partyCode,
    );
  },

  async listCustomerLedgerPaginated(
    customerCode: string,
    params: {
      page: number;
      limit: PageSizeOption;
      division?: 'all' | 'store' | 'aarat';
      from?: string;
      to?: string;
      type?: string;
      search?: string;
    },
  ): Promise<PaginatedResponse<KhataLedgerEntry, CustomerLedgerSummary>> {
    return httpClient.request<PaginatedResponse<KhataLedgerEntry, CustomerLedgerSummary>>(
      `/khata/customers/${customerCode}/ledger${buildQuery({ paginated: 'true', ...params })}`,
    );
  },

  async listSupplierLedgerPaginated(
    supplierCode: string,
    params: {
      page: number;
      limit: PageSizeOption;
      from?: string;
      to?: string;
      type?: string;
      search?: string;
    },
  ): Promise<PaginatedResponse<KhataLedgerEntry, SupplierLedgerSummary>> {
    return httpClient.request<PaginatedResponse<KhataLedgerEntry, SupplierLedgerSummary>>(
      `/khata/suppliers/${supplierCode}/ledger${buildQuery({ paginated: 'true', ...params })}`,
    );
  },

  async deleteCustomer(customerCode: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/customers/${customerCode}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },

  async updateCustomerPayment(
    customerCode: string,
    paymentNo: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string; notes?: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/customers/${customerCode}/payments/${paymentNo}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return;
    }
    throw new Error('Editing payments is only supported when connected to the backend API.');
  },

  async deleteCustomerPayment(customerCode: string, paymentNo: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/customers/${customerCode}/payments/${paymentNo}`, {
        method: 'DELETE',
      });
      return;
    }
    throw new Error('Deleting payments is only supported when connected to the backend API.');
  },

  async deleteSupplier(supplierCode: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/suppliers/${supplierCode}`, { method: 'DELETE' });
      return;
    }
    throw new Error('Delete is only supported when connected to the backend API.');
  },

  async updateSupplierPayment(
    supplierCode: string,
    paymentNo: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string; notes?: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/suppliers/${supplierCode}/payments/${paymentNo}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return;
    }
    throw new Error('Editing payments is only supported when connected to the backend API.');
  },

  async deleteSupplierPayment(supplierCode: string, paymentNo: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/suppliers/${supplierCode}/payments/${paymentNo}`, {
        method: 'DELETE',
      });
      return;
    }
    throw new Error('Deleting payments is only supported when connected to the backend API.');
  },
};
