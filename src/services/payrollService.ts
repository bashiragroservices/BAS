import {
  Employee,
  InKindSource,
  PageSizeOption,
  PaginatedResponse,
  PaymentMethod,
  PayrollEntry,
} from '@/types/domain';
import { httpClient } from './httpClient';

export interface PayrollListSummary {
  totalEmployees: number;
  activeCount: number;
  agreedPayroll: number;
  monthDrawn: number;
  monthCash: number;
  monthGoods: number;
  totalPayable: number;
  totalOverdrawn: number;
  payableCount: number;
  exceededCount: number;
}

export interface PayrollLedgerSummary {
  sumCredit: number;
  sumDebit: number;
}

export const payrollService = {
  async listEmployees(params?: {
    search?: string;
    month?: string;
    branchCode?: string;
  }): Promise<Employee[]> {
    const qs = new URLSearchParams();
    if (params?.month) qs.set('month', params.month);
    if (params?.search) qs.set('search', params.search);
    if (params?.branchCode) qs.set('branchCode', params.branchCode);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return httpClient.request<Employee[]>(`/payroll/employees${suffix}`);
  },

  async listEmployeesPaginated(params: {
    page: number;
    limit: PageSizeOption;
    search?: string;
    month?: string;
    branchCode?: string;
    status?: 'all' | 'Active' | 'Inactive';
    balance?: 'all' | 'payable' | 'overdrawn' | 'exceeded';
  }): Promise<PaginatedResponse<Employee, PayrollListSummary>> {
    const qs = new URLSearchParams({ paginated: 'true', page: String(params.page), limit: String(params.limit) });
    if (params.month) qs.set('month', params.month);
    if (params.search) qs.set('search', params.search);
    if (params.branchCode) qs.set('branchCode', params.branchCode);
    if (params.status) qs.set('status', params.status);
    if (params.balance) qs.set('balance', params.balance);
    return httpClient.request<PaginatedResponse<Employee, PayrollListSummary>>(
      `/payroll/employees?${qs.toString()}`,
    );
  },

  async getEmployee(code: string, month?: string): Promise<Employee> {
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    return httpClient.request<Employee>(`/payroll/employees/${encodeURIComponent(code)}${qs}`);
  },

  async createEmployee(payload: {
    name: string;
    designation: string;
    branchCode?: string | null;
    phone: string;
    cnic?: string;
    address: string;
    joiningDate?: string;
    agreedSalary: number;
    openingBalanceType: 'payable' | 'advance';
    openingBalance: number;
    openingDate?: string;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Promise<Employee> {
    return httpClient.request<Employee>('/payroll/employees', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateEmployee(
    code: string,
    payload: {
      name: string;
      designation: string;
      branchCode?: string | null;
      phone: string;
      cnic?: string;
      address: string;
      joiningDate?: string;
      agreedSalary: number;
      openingBalanceType?: 'payable' | 'advance';
      openingBalance?: number;
      status: 'Active' | 'Inactive';
      notes?: string;
    },
  ): Promise<Employee> {
    return httpClient.request<Employee>(`/payroll/employees/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async toggleEmployeeStatus(code: string): Promise<Employee> {
    return httpClient.request<Employee>(
      `/payroll/employees/${encodeURIComponent(code)}/toggle-status`,
      { method: 'PATCH' },
    );
  },

  async deleteEmployee(code: string): Promise<void> {
    await httpClient.request(`/payroll/employees/${encodeURIComponent(code)}`, {
      method: 'DELETE',
    });
  },

  async listLedger(
    code: string,
    filters?: { month?: string; type?: string },
  ): Promise<PayrollEntry[]> {
    const qs = new URLSearchParams();
    if (filters?.month) qs.set('month', filters.month);
    if (filters?.type && filters.type !== 'all') qs.set('type', filters.type);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return httpClient.request<PayrollEntry[]>(
      `/payroll/employees/${encodeURIComponent(code)}/ledger${suffix}`,
    );
  },

  async listLedgerPaginated(
    code: string,
    params: {
      page: number;
      limit: PageSizeOption;
      month?: string;
      type?: string;
      search?: string;
    },
  ): Promise<PaginatedResponse<PayrollEntry, PayrollLedgerSummary>> {
    const qs = new URLSearchParams({ paginated: 'true', page: String(params.page), limit: String(params.limit) });
    if (params.month) qs.set('month', params.month);
    if (params.type && params.type !== 'all') qs.set('type', params.type);
    if (params.search) qs.set('search', params.search);
    return httpClient.request<PaginatedResponse<PayrollEntry, PayrollLedgerSummary>>(
      `/payroll/employees/${encodeURIComponent(code)}/ledger?${qs.toString()}`,
    );
  },

  async recordPayout(
    code: string,
    payload: {
      amount: number;
      date: string;
      salaryMonth?: string;
      method: PaymentMethod;
      reference?: string;
      notes?: string;
    },
  ): Promise<PayrollEntry> {
    return httpClient.request<PayrollEntry>(
      `/payroll/employees/${encodeURIComponent(code)}/payout`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async recordInKind(
    code: string,
    payload: {
      source: InKindSource;
      commodityCode?: string;
      productCode?: string;
      itemName?: string;
      qty: number;
      unit: string;
      valueAmount: number;
      date: string;
      salaryMonth?: string;
      reference?: string;
      notes?: string;
    },
  ): Promise<PayrollEntry> {
    return httpClient.request<PayrollEntry>(
      `/payroll/employees/${encodeURIComponent(code)}/in-kind`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async recordAdjustment(
    code: string,
    payload: {
      type: 'Bonus' | 'Deduction';
      amount: number;
      date: string;
      salaryMonth?: string;
      description: string;
      notes?: string;
    },
  ): Promise<PayrollEntry> {
    return httpClient.request<PayrollEntry>(
      `/payroll/employees/${encodeURIComponent(code)}/adjustment`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async postMonthlySalaries(payload: {
    salaryMonth: string;
    date: string;
    items: Array<{
      employeeCode: string;
      amount: number;
      bonus?: number;
      deduction?: number;
      notes?: string;
    }>;
  }): Promise<{ postedCount: number; salaryMonth: string }> {
    return httpClient.request<{ postedCount: number; salaryMonth: string }>(
      '/payroll/salaries/post-month',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async updateEntry(
    entryNo: string,
    payload: {
      amount: number;
      date: string;
      salaryMonth: string;
      method?: PaymentMethod | null;
      reference?: string;
      description?: string;
      notes?: string;
    },
  ): Promise<PayrollEntry> {
    return httpClient.request<PayrollEntry>(`/payroll/entries/${encodeURIComponent(entryNo)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteEntry(entryNo: string): Promise<void> {
    await httpClient.request(`/payroll/entries/${encodeURIComponent(entryNo)}`, {
      method: 'DELETE',
    });
  },
};
