import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { dashboardService } from '@/services/dashboardService';
import { khataService } from '@/services/khataService';
import { aaratService } from '@/services/aaratService';
import { payrollService } from '@/services/payrollService';
import { branchService } from '@/services/branchService';
import { formatPKR } from '@/lib/formatters';
import { Modal } from '@/components/ui/Modal';

interface TopHeaderProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ sidebarCollapsed, onToggleSidebar }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'notifications' | 'profile' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const headerMenusRef = useRef<HTMLDivElement>(null);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchFormRef = useRef<HTMLFormElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!openMenu && !searchDropdownOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (openMenu && headerMenusRef.current && !headerMenusRef.current.contains(target)) {
        setOpenMenu(null);
      }
      if (
        searchDropdownOpen &&
        (!desktopSearchRef.current || !desktopSearchRef.current.contains(target)) &&
        (!mobileSearchFormRef.current || !mobileSearchFormRef.current.contains(target))
      ) {
        setSearchDropdownOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener('click', onOutsideClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('click', onOutsideClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [openMenu, searchDropdownOpen]);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => dashboardService.getNotifications(),
    enabled: isAuthenticated,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => khataService.listCustomers(),
    enabled: isAuthenticated,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => khataService.listSuppliers(),
    enabled: isAuthenticated,
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['payroll-employees'],
    queryFn: () => payrollService.listEmployees(),
    enabled: isAuthenticated,
  });

  const { data: farmers = [] } = useQuery({
    queryKey: ['farmers'],
    queryFn: () => aaratService.listFarmers(),
    enabled: isAuthenticated,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: () => branchService.list(),
    enabled: isAuthenticated,
  });

  const searchResults = useMemo(() => {
    const raw = searchQuery.trim().toLowerCase();
    if (!raw) return [];
    const digits = raw.replace(/\D/g, '');
    const matches = (name: string, phone: string, code: string) =>
      name.toLowerCase().includes(raw) ||
      (phone || '').toLowerCase().includes(raw) ||
      code.toLowerCase().includes(raw) ||
      (digits.length >= 2 && (phone || '').replace(/\D/g, '').includes(digits));

    const matchedCustomers = customers
      .filter(
        (c) =>
          matches(c.name, c.phone, c.code) || (c.address || '').toLowerCase().includes(raw),
      )
      .map((c) => {
        const balance = c.storeBalance + c.aaratBalance;
        return {
          type: 'Customer' as const,
          code: c.code,
          initials: c.initials,
          name: c.name,
          location: c.address,
          phone: c.phone,
          balance,
          balanceStatus: balance > 0 ? ('receivable' as const) : balance < 0 ? ('payable' as const) : ('settled' as const),
          to: `/customers-khata/${c.code}`,
        };
      });

    const matchedSuppliers = suppliers
      .filter(
        (s) =>
          matches(s.name, s.phone, s.code) || (s.address || '').toLowerCase().includes(raw),
      )
      .map((s) => ({
        type: 'Supplier' as const,
        code: s.code,
        initials: s.initials,
        name: s.name,
        location: s.address,
        phone: s.phone,
        balance: s.currentBalance,
        balanceStatus:
          s.currentBalance > 0 ? ('payable' as const) : s.currentBalance < 0 ? ('receivable' as const) : ('settled' as const),
        to: `/suppliers-khata/${s.code}`,
      }));

    const matchedFarmers = farmers
      .filter(
        (f) =>
          matches(f.name, f.phone, f.code) || (f.village || '').toLowerCase().includes(raw),
      )
      .map((f) => ({
        type: 'Farmer' as const,
        code: f.code,
        initials: f.initials,
        name: f.name,
        location: f.village,
        phone: f.phone,
        balance: f.currentPayable,
        balanceStatus:
          f.currentPayable < 0 ? ('receivable' as const) : f.currentPayable > 0 ? ('payable' as const) : ('settled' as const),
        to: `/aarat/farmers/${f.code}`,
      }));

    const matchedEmployees = employees
      .filter(
        (e) =>
          matches(e.name, e.phone, e.code) || (e.address || '').toLowerCase().includes(raw),
      )
      .map((e) => ({
        type: 'Employee' as const,
        code: e.code,
        initials: e.initials,
        name: e.name,
        location: e.address || e.branchName || 'Head Office',
        phone: e.phone,
        balance: e.currentBalance,
        balanceStatus:
          e.currentBalance < 0 ? ('receivable' as const) : e.currentBalance > 0 ? ('payable' as const) : ('settled' as const),
        to: `/payroll/${e.code}`,
      }));

    const matchedBranches = branches
      .filter(
        (b) =>
          matches(b.name, b.phone, b.code) ||
          b.managerName.toLowerCase().includes(raw) ||
          b.address.toLowerCase().includes(raw),
      )
      .map((b) => ({
        type: 'Branch' as const,
        code: b.code,
        initials: b.initials,
        name: b.name,
        location: b.address,
        phone: b.phone || b.managerName,
        balance: b.currentBalance,
        balanceStatus:
          b.currentBalance > 0 ? ('receivable' as const) : b.currentBalance < 0 ? ('payable' as const) : ('settled' as const),
        to: `/branches/${b.code}`,
      }));

    return [
      ...matchedCustomers,
      ...matchedSuppliers,
      ...matchedFarmers,
      ...matchedEmployees,
      ...matchedBranches,
    ].slice(0, 12);
  }, [searchQuery, customers, suppliers, farmers, employees, branches]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSelectSearchResult = (to: string) => {
    setSearchDropdownOpen(false);
    setMobileSearchOpen(false);
    setSearchQuery('');
    navigate(to);
  };

  const renderSearchResultsDropdown = () => {
    if (!searchDropdownOpen || !searchQuery.trim()) return null;
    return (
      <div
        role="listbox"
        aria-label="Customer and Supplier search results"
        className="absolute left-0 right-0 top-full mt-1.5 bg-light-surface border border-light-outline rounded-md shadow-md z-40 max-h-80 overflow-y-auto divide-y divide-light-outline"
      >
        {searchResults.length === 0 ? (
          <div className="px-4 py-3 font-body text-body-sm text-light-on-surface-variant">
            No matching customer or supplier found for &ldquo;{searchQuery.trim()}&rdquo;.
          </div>
        ) : (
          searchResults.map((item) => (
            <button
              key={`${item.type}-${item.code}`}
              type="button"
              role="option"
              onClick={() => handleSelectSearchResult(item.to)}
              className="w-full px-3.5 py-2.5 text-left hover:bg-light-surface-variant flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-label-md flex items-center justify-center shrink-0">
                  {item.initials}
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-label text-label-md text-light-on-surface truncate">
                      {item.name}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-label text-[10px] shrink-0 ${
                        item.type === 'Customer'
                          ? 'bg-primary-95 text-light-on-primary-container'
                          : 'bg-tertiary-95 text-light-on-tertiary-container'
                      }`}
                    >
                      {item.type}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {item.location || 'No location'} · {item.phone || 'No phone'} · {item.code}
                  </span>
                </div>
              </div>
              <span
                className={`font-label text-label-sm tabular-nums shrink-0 ${
                  item.balanceStatus === 'receivable'
                    ? 'text-agriculture-green'
                    : item.balanceStatus === 'payable'
                      ? 'text-error-30'
                      : 'text-light-on-surface-variant'
                }`}
              >
                {item.balance < 0
                  ? `${formatPKR(Math.abs(item.balance))} Adv.`
                  : formatPKR(item.balance)}
              </span>
            </button>
          ))
        )}
      </div>
    );
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchResults.length > 0) {
      handleSelectSearchResult(searchResults[0].to);
      return;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    setSearchDropdownOpen(false);
    setMobileSearchOpen(false);
    if (q.includes('farmer') || q.includes('frm')) navigate('/aarat/farmers');
    else if (
      q.includes('commodity') ||
      q.includes('grain') ||
      q.includes('wheat') ||
      q.includes('maize')
    )
      navigate('/aarat/commodities');
    else if (q.includes('aarat') || q.includes('arp') || q.includes('paddy'))
      navigate('/aarat/purchases');
    else if (q.includes('pur')) navigate('/purchases');
    else if (q.includes('inv') || q.includes('sal')) navigate('/sales');
    else if (q.includes('sup')) navigate('/suppliers-khata');
    else if (q.includes('cust')) navigate('/customers-khata');
    else if (q.includes('seed') || q.includes('urea') || q.includes('dap') || q.includes('stock'))
      navigate('/stock');
    else if (q.includes('pay') || q.includes('sal') || q.includes('emp'))
      navigate('/payroll');
    else if (q.includes('branch') || q.includes('brn')) navigate('/branches');
    else {
      showToast(
        `No customer or supplier found for "${searchQuery.trim()}"`,
        'info',
      );
    }
  };

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.preventDefault();
    await dashboardService.markAllNotificationsRead();
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    showToast('All notifications marked as read', 'success');
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out of Agriculture Business Management System', 'info');
    navigate('/login', { replace: true });
  };

  const displayName = user?.name || 'Owner';
  const displayRole = user?.role || 'Owner';

  return (
    <>
      <header
        id="app-topbar"
        className="sticky top-0 z-20 bg-light-surface border-b border-light-outline no-print"
      >
        <div className="h-topbar-height px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              id="toggle-sidebar-btn"
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle sidebar navigation"
              aria-expanded={!sidebarCollapsed}
              className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-variant text-light-on-surface border border-light-outline hover:border-light-primary hover:bg-primary-99 hover:text-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change cursor-pointer shrink-0"
            >
              {!sidebarCollapsed ? (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <line x1="9" y1="4" x2="9" y2="20" />
                  <polyline points="15 9 12 12 15 15" />
                </svg>
              ) : (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                </svg>
              )}
            </button>

            <Link
              to="/dashboard"
              className="lg:hidden flex items-center gap-2 min-w-0"
              aria-label="Bashir Agro Services Dashboard"
            >
              <div className="bg-light-sidebar rounded px-1.5 py-1 flex items-center justify-center shrink-0">
                <img
                  src="/assets/logo.png"
                  alt="Bashir Agro Services"
                  className="h-6 w-auto object-contain"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-headline-sm text-light-on-surface leading-tight truncate">
                  Bashir Agro
                </span>
                <span className="font-label text-[10px] text-light-on-surface-variant leading-tight truncate">
                  Store &amp; Aarat
                </span>
              </div>
            </Link>

            <span
              data-design-text-token="body-sm"
              className="hidden sm:inline font-body text-body-sm text-light-on-surface-variant whitespace-nowrap"
            >
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>

          {/* Global Search */}
          <div ref={desktopSearchRef} className="hidden md:flex flex-1 max-w-md mx-4 relative">
            <form onSubmit={handleGlobalSearch} className="w-full">
              <label htmlFor="global-search" className="sr-only">
                Search customer or supplier by name or phone
              </label>
              <div className="relative w-full">
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  id="global-search"
                  type="search"
                  autoComplete="off"
                  value={searchQuery}
                  onFocus={() => {
                    if (searchQuery.trim()) setSearchDropdownOpen(true);
                  }}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchDropdownOpen(Boolean(e.target.value.trim()));
                  }}
                  placeholder="Search customer or supplier by name or phone..."
                  className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
                />
              </div>
            </form>
            {renderSearchResultsDropdown()}
          </div>

          {/* Right Header Controls */}
          <div ref={headerMenusRef} className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setMobileSearchOpen((v) => !v);
              }}
              aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
              aria-expanded={mobileSearchOpen}
              className="md:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded bg-light-surface text-light-on-surface border border-light-outline hover:border-light-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">
                {mobileSearchOpen ? 'close' : 'search'}
              </span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-haspopup="true"
                aria-expanded={openMenu === 'notifications'}
                onClick={() => {
                  setMobileSearchOpen(false);
                  setOpenMenu((prev) => (prev === 'notifications' ? null : 'notifications'));
                }}
                className="relative inline-flex items-center justify-center min-w-[40px] min-h-[40px] sm:w-9 sm:h-9 sm:min-w-0 sm:min-h-0 rounded bg-light-surface text-light-on-surface border border-light-outline hover:border-light-primary hover:bg-light-surface-variant transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">notifications</span>
                {unreadCount > 0 && (
                  <span
                    role="status"
                    aria-label="Unread notifications"
                    className="absolute top-2 right-2 sm:top-1.5 sm:right-1.5 w-2 h-2 rounded-full bg-error ring-2 ring-light-surface"
                  />
                )}
              </button>

              {openMenu === 'notifications' && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-[68px] sm:top-full sm:pt-2 w-[calc(100vw-1.5rem)] max-w-80 z-30">
                  <div
                    role="dialog"
                    aria-label="Notifications"
                    className="bg-light-surface border border-light-outline rounded-md shadow-md overflow-hidden"
                  >
                    <header className="px-4 py-3 border-b border-light-outline flex items-center justify-between bg-light-surface-variant">
                      <span className="font-headline text-headline-sm text-light-on-surface">
                        Notifications
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-sm">
                        {unreadCount} New
                      </span>
                    </header>
                    <ul className="divide-y divide-light-outline max-h-[60dvh] overflow-y-auto">
                      {notifications.map((item) => {
                        const iconStyle =
                          item.tone === 'error'
                            ? 'bg-error-95 text-error-30'
                            : item.tone === 'secondary'
                              ? 'bg-secondary-95 text-light-on-secondary-container'
                              : 'bg-tertiary-95 text-light-on-tertiary-container';
                        return (
                          <li
                            key={item.id}
                            onClick={() => {
                              if (item.targetRoute) {
                                setOpenMenu(null);
                                navigate(item.targetRoute);
                              }
                            }}
                            className={`px-4 py-3 hover:bg-light-surface-variant/60 transition-colors duration-state-change flex items-start gap-3 ${
                              item.targetRoute ? 'cursor-pointer' : ''
                            }`}
                          >
                            <span
                              className={`w-8 h-8 rounded flex items-center justify-center shrink-0 mt-0.5 ${iconStyle}`}
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                {item.icon}
                              </span>
                            </span>
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="font-label text-label-lg text-light-on-surface">
                                {item.title}
                              </span>
                              <span className="font-body text-body-sm text-light-on-surface-variant">
                                {item.description}
                              </span>
                              <span className="font-label text-label-sm text-light-on-surface-variant">
                                {item.timeAgo}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <footer className="px-4 py-2.5 border-t border-light-outline bg-light-surface-variant text-center">
                      <a
                        href="#notifications"
                        onClick={handleMarkAllRead}
                        className="text-light-primary hover:underline"
                      >
                        <span className="font-label text-label-md">Mark all as read</span>
                      </a>
                    </footer>
                  </div>
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-light-outline hidden sm:block" aria-hidden="true" />

            {/* User Profile */}
            <div className="relative">
              <button
                type="button"
                aria-label={`Account menu for ${displayName}`}
                aria-haspopup="true"
                aria-expanded={openMenu === 'profile'}
                onClick={() => {
                  setMobileSearchOpen(false);
                  setOpenMenu((prev) => (prev === 'profile' ? null : 'profile'));
                }}
                className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 cursor-pointer"
              >
                {!avatarFailed && user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={displayName}
                    onError={() => setAvatarFailed(true)}
                    className="w-9 h-9 rounded-full object-cover border border-light-outline hover:border-light-primary transition-colors duration-state-change shrink-0"
                  />
                ) : (
                  <span className="w-9 h-9 rounded-full bg-primary-95 text-light-on-primary-container border border-light-outline flex items-center justify-center font-headline text-label-lg">
                    AG
                  </span>
                )}
              </button>

              {openMenu === 'profile' && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-[68px] sm:top-full sm:pt-2 w-[calc(100vw-1.5rem)] max-w-60 z-30">
                  <div
                    role="dialog"
                    aria-label="User profile menu"
                    className="bg-light-surface border border-light-outline rounded-md shadow-md overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-light-outline bg-light-surface-variant flex items-center gap-3">
                      {!avatarFailed && user?.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={displayName}
                          onError={() => setAvatarFailed(true)}
                          className="w-10 h-10 rounded-full object-cover border border-light-outline shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-primary-95 text-light-on-primary-container border border-light-outline flex items-center justify-center font-headline text-headline-sm shrink-0">
                          AG
                        </span>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-lg text-light-on-surface leading-tight truncate">
                          {displayName}
                        </span>
                        <span className="font-label text-label-md text-light-on-surface-variant leading-tight">
                          {displayRole}
                        </span>
                      </div>
                    </div>
                    <div className="py-1.5 flex flex-col">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          setSettingsOpen(true);
                        }}
                        className="w-full min-h-[42px] sm:min-h-0 flex items-center gap-3 px-4 py-2 text-light-on-surface hover:bg-light-surface-variant transition-colors duration-state-change cursor-pointer text-left"
                      >
                        <span
                          className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
                          aria-hidden="true"
                        >
                          settings
                        </span>
                        <span className="font-body text-body-md">Settings</span>
                      </button>
                      <div className="my-1 border-t border-light-outline" role="separator" />
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          handleLogout();
                        }}
                        className="w-full min-h-[42px] sm:min-h-0 flex items-center gap-3 px-4 py-2 text-error-30 hover:bg-error-95/60 transition-colors duration-state-change cursor-pointer text-left"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          logout
                        </span>
                        <span className="font-body text-body-md">Logout</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {mobileSearchOpen && (
          <form
            ref={mobileSearchFormRef}
            onSubmit={handleGlobalSearch}
            className="md:hidden relative px-3 pb-3 pt-1 border-t border-light-outline bg-light-surface flex items-center gap-2"
          >
            <label htmlFor="mobile-global-search" className="sr-only">
              Search customer or supplier by name or phone
            </label>
            <div className="relative flex-1 min-w-0">
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                search
              </span>
              <input
                ref={mobileSearchRef}
                id="mobile-global-search"
                type="search"
                autoComplete="off"
                value={searchQuery}
                onFocus={() => {
                  if (searchQuery.trim()) setSearchDropdownOpen(true);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchDropdownOpen(Boolean(e.target.value.trim()));
                }}
                placeholder="Search customer or supplier..."
                className="w-full pl-9 pr-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
              {renderSearchResultsDropdown()}
            </div>
            <button
              type="submit"
              className="min-h-[40px] px-3.5 rounded bg-light-primary text-light-on-primary font-label text-label-md shrink-0 cursor-pointer"
            >
              Go
            </button>
          </form>
        )}
      </header>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Business Settings — Bashir Agro"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-strong bg-light-surface text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                navigate('/dashboard');
              }}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Go to Dashboard
            </button>
          </>
        }
      >
        <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
          Active Branch: <strong className="text-light-on-surface">Main Mandi Branch — Okara</strong>{' '}
          • Accounting Currency: <strong className="text-light-on-surface">PKR</strong> • Divisions
          Enabled: <strong className="text-light-on-surface">Agriculture Store &amp; Aarat Trading</strong>.
        </p>
      </Modal>
    </>
  );
};
