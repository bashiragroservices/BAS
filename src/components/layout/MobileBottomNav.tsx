import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AARAT_LINKS,
  BRANCH_LINKS,
  DASHBOARD_LINK,
  NavItem,
  PAYROLL_LINKS,
  STORE_LINKS,
  isNavItemActive,
} from './navItems';

const PRIMARY_TABS: Array<{ label: string; item: NavItem; isOverview?: boolean }> = [
  { label: 'Home', item: DASHBOARD_LINK, isOverview: true },
  { label: 'Sales', item: STORE_LINKS[2] },
  { label: 'Purchases', item: STORE_LINKS[0] },
  { label: 'Aarat', item: AARAT_LINKS[1] },
];

export const MobileBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const anyPrimaryActive = PRIMARY_TABS.some((tab) =>
    isNavItemActive(pathname, tab.item, tab.isOverview),
  );
  const moreActive = moreOpen || !anyPrimaryActive;

  const renderSheetGroup = (title: string, items: NavItem[], isOverviewGroup = false) => (
    <div className="flex flex-col gap-1.5">
      <span className="px-2 font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
        {title}
      </span>
      <div className="grid grid-cols-2 gap-2">
        {items.map((item) => {
          const active = isNavItemActive(pathname, item, isOverviewGroup);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMoreOpen(false)}
              className={`min-h-[44px] px-3 py-2.5 rounded-md border flex items-center gap-2.5 transition-colors duration-state-change ${
                active
                  ? 'bg-primary-95/70 border-light-primary text-light-on-primary-container font-label text-label-lg'
                  : 'bg-light-surface-variant/70 border-light-outline text-light-on-surface hover:border-light-primary/60 font-body text-body-sm'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[20px] shrink-0 ${
                  active ? 'text-light-primary' : 'text-light-on-surface-variant'
                }`}
              >
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {moreOpen && (
        <div
          id="mobile-more-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="All navigation modules"
          className="fixed inset-0 z-40 lg:hidden bg-deep-forest-navy/50 flex flex-col justify-end no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div
            className="w-full max-h-[85dvh] bg-light-surface border-t border-light-outline rounded-t-2xl shadow-xl flex flex-col overflow-hidden"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            <div className="pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
              <span className="w-10 h-1 rounded-full bg-light-outline-strong" />
            </div>
            <header className="px-4 py-2.5 border-b border-light-outline flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="bg-light-sidebar rounded px-1.5 py-1 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/logo.png"
                    alt="Bashir Agro Services"
                    className="h-5 w-auto object-contain"
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-headline-sm text-light-on-surface truncate">
                    All Modules
                  </span>
                  <span className="font-body text-[11px] text-light-on-surface-variant truncate">
                    Agriculture Store &amp; Aarat Trading
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close navigation menu"
                className="min-w-[40px] min-h-[40px] rounded inline-flex items-center justify-center bg-light-surface-variant border border-light-outline text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </header>

            <nav
              aria-label="All Modules"
              className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-5"
            >
              {renderSheetGroup('Overview', [DASHBOARD_LINK], true)}
              {renderSheetGroup('Agriculture Store', STORE_LINKS)}
              {renderSheetGroup('Aarat Trading', AARAT_LINKS)}
              {renderSheetGroup('Staff & Payroll', PAYROLL_LINKS)}
              {renderSheetGroup('Branch Network', BRANCH_LINKS)}

              <a
                href="https://hamidsaifullah.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-md bg-light-sidebar text-light-on-sidebar border border-light-on-sidebar/15"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="bg-white rounded px-1.5 py-1 flex items-center justify-center shrink-0">
                    <img
                      src="/assets/code-envision-logo.jpg"
                      alt="Code Envision Technologies"
                      className="h-5 w-auto object-contain"
                    />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-[10px] uppercase tracking-wider text-light-sidebar-muted leading-none">
                      Developed by
                    </span>
                    <span className="font-headline text-label-md text-light-on-sidebar truncate mt-0.5">
                      Code Envision Technologies
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[16px] text-light-sidebar-muted shrink-0">
                  arrow_outward
                </span>
              </a>
            </nav>
          </div>
        </div>
      )}

      <nav
        id="mobile-bottom-nav"
        aria-label="Mobile Primary Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-sidebar text-light-on-sidebar border-t border-light-on-sidebar/15 shadow-lg no-print"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-5 h-16 max-w-screen-md mx-auto">
          {PRIMARY_TABS.map((tab) => {
            const active = isNavItemActive(pathname, tab.item, tab.isOverview) && !moreOpen;
            return (
              <Link
                key={tab.item.to}
                to={tab.item.to}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-1 transition-colors duration-state-change ${
                  active
                    ? 'text-primary-95'
                    : 'text-light-sidebar-muted hover:text-light-on-sidebar'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-light-sidebar-active"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`material-symbols-outlined text-[21px] ${
                    active ? 'text-primary-95' : ''
                  }`}
                >
                  {tab.item.icon}
                </span>
                <span className="font-label text-[11px] leading-tight truncate max-w-full">
                  {tab.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-controls="mobile-more-sheet"
            className={`relative flex flex-col items-center justify-center gap-0.5 px-1 transition-colors duration-state-change cursor-pointer ${
              moreActive
                ? 'text-primary-95'
                : 'text-light-sidebar-muted hover:text-light-on-sidebar'
            }`}
          >
            {moreActive && (
              <span
                className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-light-sidebar-active"
                aria-hidden="true"
              />
            )}
            <span className="material-symbols-outlined text-[21px]">
              {moreOpen ? 'close' : 'apps'}
            </span>
            <span className="font-label text-[11px] leading-tight">More</span>
          </button>
        </div>
      </nav>
    </>
  );
};
