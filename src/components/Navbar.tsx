import React from 'react';
import { ShieldCheck, Moon, Sun, Terminal } from 'lucide-react';
import { PublicInfo } from '../types';

interface NavbarProps {
  activeTab: 'pairing' | 'admin' | 'commands' | 'docs';
  setActiveTab: (tab: 'pairing' | 'admin' | 'commands' | 'docs') => void;
  publicInfo: PublicInfo | null;
  isAdminAuth: boolean;
  isDark: boolean;
  toggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  publicInfo,
  isAdminAuth,
  isDark,
  toggleTheme,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setActiveTab('pairing')}
            className="flex items-center gap-2.5 text-left focus:outline-none group"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-600 dark:bg-emerald-500 flex items-center justify-center text-white shadow-sm shadow-emerald-500/20">
              <Terminal className="w-4 h-4" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {publicInfo?.botName || 'Vipper MD'}
            </span>
          </button>
        </div>

        {/* Zone 2: 4 Clean Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <button
            onClick={() => setActiveTab('pairing')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 ${
              activeTab === 'pairing'
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Pairing Portal
          </button>
          <button
            onClick={() => setActiveTab('admin')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 flex items-center gap-1.5 ${
              activeTab === 'admin'
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span>Admin Panel</span>
            {isAdminAuth && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Authenticated" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('commands')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 ${
              activeTab === 'commands'
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Commands Catalog
          </button>
          <button
            onClick={() => setActiveTab('docs')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 ${
              activeTab === 'docs'
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Architecture
          </button>
        </nav>

        {/* Zone 3: Primary Action & Theme Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setActiveTab('admin')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              isAdminAuth
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/30'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isAdminAuth ? 'Admin Console' : 'Admin Login'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Tab Strip */}
      <div className="md:hidden flex border-t border-slate-200 dark:border-slate-800 px-4 py-2 gap-2 overflow-x-auto bg-slate-50 dark:bg-slate-900/60 text-xs">
        <button
          onClick={() => setActiveTab('pairing')}
          className={`px-3 py-1.5 rounded-md whitespace-nowrap font-medium transition-colors ${
            activeTab === 'pairing'
              ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Pairing
        </button>
        <button
          onClick={() => setActiveTab('admin')}
          className={`px-3 py-1.5 rounded-md whitespace-nowrap font-medium transition-colors ${
            activeTab === 'admin'
              ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Admin Panel
        </button>
        <button
          onClick={() => setActiveTab('commands')}
          className={`px-3 py-1.5 rounded-md whitespace-nowrap font-medium transition-colors ${
            activeTab === 'commands'
              ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Commands
        </button>
        <button
          onClick={() => setActiveTab('docs')}
          className={`px-3 py-1.5 rounded-md whitespace-nowrap font-medium transition-colors ${
            activeTab === 'docs'
              ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Architecture
        </button>
      </div>
    </header>
  );
};
