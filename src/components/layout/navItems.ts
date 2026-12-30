export interface NavItem {
  label: string;
  to: string;
  icon: string;
  matchPrefixes: string[];
}

export const DASHBOARD_LINK: NavItem = {
  label: 'Dashboard',
  to: '/dashboard',
  icon: 'dashboard',
  matchPrefixes: ['/dashboard'],
};

export const STORE_LINKS: NavItem[] = [
  {
    label: 'Purchases',
    to: '/purchases',
    icon: 'shopping_bag',
    matchPrefixes: ['/purchases'],
  },
  {
    label: 'Stock Management',
    to: '/stock',
    icon: 'warehouse',
    matchPrefixes: ['/stock'],
  },
  {
    label: 'Sales',
    to: '/sales',
    icon: 'point_of_sale',
    matchPrefixes: ['/sales'],
  },
  {
    label: 'Suppliers Khata',
    to: '/suppliers-khata',
    icon: 'menu_book',
    matchPrefixes: ['/suppliers-khata'],
  },
  {
    label: 'Customers Khata',
    to: '/customers-khata',
    icon: 'groups',
    matchPrefixes: ['/customers-khata'],
  },
];

export const AARAT_LINKS: NavItem[] = [
  {
    label: 'Farmers',
    to: '/aarat/farmers',
    icon: 'agriculture',
    matchPrefixes: ['/aarat/farmers'],
  },
  {
    label: 'Crop Arrivals',
    to: '/aarat/purchases',
    icon: 'scale',
    matchPrefixes: ['/aarat/purchases'],
  },
  {
    label: 'Crop Stock',
    to: '/aarat/commodities',
    icon: 'grain',
    matchPrefixes: ['/aarat/commodities'],
  },
];

export const PAYROLL_LINKS: NavItem[] = [
  {
    label: 'Staff Payroll',
    to: '/payroll',
    icon: 'badge',
    matchPrefixes: ['/payroll'],
  },
];

export const BRANCH_LINKS: NavItem[] = [
  {
    label: 'Branches',
    to: '/branches',
    icon: 'store',
    matchPrefixes: ['/branches'],
  },
];

export function isNavItemActive(pathname: string, item: NavItem, isOverview = false): boolean {
  if (isOverview) {
    return pathname === '/' || pathname === '/dashboard';
  }
  return item.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
