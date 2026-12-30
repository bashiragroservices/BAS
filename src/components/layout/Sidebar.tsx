import React, { useState } from 'react';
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

interface SidebarProps {
  desktopCollapsed: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ desktopCollapsed }) => {
  const { pathname } = useLocation();
  const [storeOpen, setStoreOpen] = useState(true);
  const [aaratOpen, setAaratOpen] = useState(true);
  const [payrollOpen, setPayrollOpen] = useState(true);
  const [branchesOpen, setBranchesOpen] = useState(true);

  const renderLink = (item: NavItem, isOverview = false) => {
    const active = isNavItemActive(pathname, item, isOverview);
    return (
      <Link
        key={item.to}
        to={item.to}
        title={item.label}
        className={
          active
            ? 'flex items-center gap-3 px-3 py-2.5 rounded bg-light-sidebar-active/20 text-light-on-sidebar border border-light-sidebar-active/40'
            : 'flex items-center gap-3 px-3 py-2 rounded text-light-sidebar-muted hover:text-light-on-sidebar hover:bg-light-on-sidebar/5 transition-colors duration-state-change'
        }
      >
        {active && (
          <span className="w-1 h-4 rounded-full bg-light-sidebar-active shrink-0" aria-hidden="true" />
        )}
        <span
          className={`material-symbols-outlined ${isOverview ? 'text-[20px]' : 'text-[18px]'} ${
            active ? 'text-primary-95' : ''
          }`}
        >
          {item.icon}
        </span>
        <span
          data-design-text-token={active ? 'label-lg' : 'body-md'}
          className={active ? 'font-label text-label-lg whitespace-nowrap' : 'font-body text-body-md whitespace-nowrap'}
        >
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <aside
      id="app-sidebar"
      data-collapsed={desktopCollapsed ? 'true' : undefined}
      className="hidden lg:flex lg:sticky top-0 left-0 z-40 w-sidebar-width bg-light-sidebar text-light-on-sidebar flex-col shrink-0 transition-all duration-surface-enter ease-surface-enter"
    >
      {/* Brand Area */}
      <div className="h-topbar-height px-5 flex items-center justify-between border-b border-light-on-sidebar/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="bg-white rounded-md px-1.5 py-1 flex items-center justify-center shrink-0 shadow-sm">
            <img
              src="/assets/logo.png"
              alt="Bashir Agro Services"
              className="h-7 w-auto object-contain"
            />
          </div>
          <div className="flex flex-col proto-brand-text min-w-0">
            <span
              data-design-text-token="headline-sm"
              className="font-headline text-headline-sm text-light-on-sidebar leading-tight whitespace-nowrap truncate"
            >
              Agriculture Business
            </span>
            <span
              data-design-text-token="label-sm"
              className="font-label text-label-sm text-light-sidebar-muted whitespace-nowrap truncate"
            >
              Management System
            </span>
          </div>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 flex flex-col gap-5" aria-label="Main Navigation">
        {/* Group: OVERVIEW */}
        <div className="flex flex-col gap-1">
          <span
            data-design-text-token="label-sm"
            className="px-3 mb-1 font-label text-label-sm uppercase tracking-wider text-light-sidebar-muted"
          >
            Overview
          </span>
          {renderLink(DASHBOARD_LINK, true)}
        </div>

          {/* Group: AGRICULTURE STORE */}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              data-nav-toggle="nav-store"
              aria-expanded={storeOpen}
              onClick={() => setStoreOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-light-sidebar-muted hover:text-light-on-sidebar transition-colors duration-state-change cursor-pointer"
            >
              <span
                data-design-text-token="label-sm"
                className="font-label text-label-sm uppercase tracking-wider"
              >
                Agriculture Store
              </span>
              <span
                className={`material-symbols-outlined text-[16px] transition-transform duration-state-change ${
                  storeOpen ? '' : '-rotate-90'
                }`}
              >
                expand_more
              </span>
            </button>
            <div id="nav-store" className={`${storeOpen ? 'flex' : 'hidden'} flex-col gap-0.5 mt-1`}>
              {STORE_LINKS.map((item) => renderLink(item))}
            </div>
          </div>

          {/* Group: AARAT TRADING */}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              data-nav-toggle="nav-aarat"
              aria-expanded={aaratOpen}
              onClick={() => setAaratOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-light-sidebar-muted hover:text-light-on-sidebar transition-colors duration-state-change cursor-pointer"
            >
              <span
                data-design-text-token="label-sm"
                className="font-label text-label-sm uppercase tracking-wider"
              >
                Aarat Trading
              </span>
              <span
                className={`material-symbols-outlined text-[16px] transition-transform duration-state-change ${
                  aaratOpen ? '' : '-rotate-90'
                }`}
              >
                expand_more
              </span>
            </button>
            <div id="nav-aarat" className={`${aaratOpen ? 'flex' : 'hidden'} flex-col gap-0.5 mt-1`}>
              {AARAT_LINKS.map((item) => renderLink(item))}
            </div>
          </div>

          {/* Group: STAFF & PAYROLL */}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              data-nav-toggle="nav-payroll"
              aria-expanded={payrollOpen}
              onClick={() => setPayrollOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-light-sidebar-muted hover:text-light-on-sidebar transition-colors duration-state-change cursor-pointer"
            >
              <span
                data-design-text-token="label-sm"
                className="font-label text-label-sm uppercase tracking-wider"
              >
                Staff &amp; Payroll
              </span>
              <span
                className={`material-symbols-outlined text-[16px] transition-transform duration-state-change ${
                  payrollOpen ? '' : '-rotate-90'
                }`}
              >
                expand_more
              </span>
            </button>
            <div id="nav-payroll" className={`${payrollOpen ? 'flex' : 'hidden'} flex-col gap-0.5 mt-1`}>
              {PAYROLL_LINKS.map((item) => renderLink(item))}
            </div>
          </div>

          {/* Group: BRANCH NETWORK */}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              data-nav-toggle="nav-branches"
              aria-expanded={branchesOpen}
              onClick={() => setBranchesOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1 text-light-sidebar-muted hover:text-light-on-sidebar transition-colors duration-state-change cursor-pointer"
            >
              <span
                data-design-text-token="label-sm"
                className="font-label text-label-sm uppercase tracking-wider"
              >
                Branch Network
              </span>
              <span
                className={`material-symbols-outlined text-[16px] transition-transform duration-state-change ${
                  branchesOpen ? '' : '-rotate-90'
                }`}
              >
                expand_more
              </span>
            </button>
            <div id="nav-branches" className={`${branchesOpen ? 'flex' : 'hidden'} flex-col gap-0.5 mt-1`}>
              {BRANCH_LINKS.map((item) => renderLink(item))}
            </div>
          </div>
        </nav>

        {/* Software Developer Attribution Footer */}
        <div className="sidebar-dev-footer p-3 border-t border-light-on-sidebar/10 shrink-0">
          <a
            href="https://hamidsaifullah.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            title="Developed by Code Envision Technologies — Visit Website"
            aria-label="Developed by Code Envision Technologies — Visit website"
            className="group flex items-center justify-between gap-2.5 w-full px-2.5 py-2 rounded-md bg-light-on-sidebar/[0.06] hover:bg-light-on-sidebar/[0.12] border border-light-on-sidebar/15 hover:border-light-on-sidebar/30 transition-all duration-state-change"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="bg-white rounded px-1.5 py-1 flex items-center justify-center shrink-0 shadow-sm">
                <img
                  src="/assets/code-envision-logo.jpg"
                  alt="Code Envision Technologies"
                  className="h-5 w-auto object-contain"
                />
              </div>
              <div className="proto-brand-text flex flex-col min-w-0">
                <span className="font-label text-[10px] uppercase tracking-wider text-light-sidebar-muted leading-none">
                  Developed by
                </span>
                <span className="font-headline text-label-md text-light-on-sidebar leading-tight truncate mt-0.5">
                  Code Envision
                </span>
                <span className="font-body text-[10px] text-light-sidebar-muted leading-none truncate mt-0.5">
                  Technologies
                </span>
              </div>
            </div>
            <span
              className="proto-brand-text material-symbols-outlined text-[16px] text-light-sidebar-muted group-hover:text-light-on-sidebar group-hover:translate-x-0.5 transition-all shrink-0"
              aria-hidden="true"
            >
              arrow_outward
            </span>
          </a>
        </div>
      </aside>
  );
};
