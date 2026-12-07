import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { Breadcrumbs } from './Breadcrumbs';
import { MobileBottomNav } from './MobileBottomNav';

export const AppShell: React.FC = () => {
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const handleToggleSidebar = () => {
    setDesktopCollapsed((v) => !v);
  };

  return (
    <div className="min-h-[100dvh] flex bg-light-background">
      <Sidebar desktopCollapsed={desktopCollapsed} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          sidebarCollapsed={desktopCollapsed}
          onToggleSidebar={handleToggleSidebar}
        />

        <main className="flex-1 px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:pb-6 max-w-[1440px] w-full mx-auto flex flex-col gap-4 sm:gap-6 min-w-0">
          <Breadcrumbs />
          <Outlet />
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
};
