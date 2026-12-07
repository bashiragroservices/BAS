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
    label: 'Aarat Purchases',
    to: '/aarat/purchases',
    icon: 'scale',
    matchPrefixes: ['/aarat/purchases'],
  },
  {
    label: 'Commodity Stock',
    to: '/aarat/commodities',
    icon: 'grain',
    matchPrefixes: ['/aarat/commodities'],
  },
  {
    label: 'Aarat Sales',
    to: '/aarat/sales',
    icon: 'local_shipping',
    matchPrefixes: ['/aarat/sales'],
  },
];

export function isNavItemActive(pathname: string, item: NavItem, isOverview = false): boolean {
  if (isOverview) {
    return pathname === '/' || pathname === '/dashboard';
  }
  return item.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
