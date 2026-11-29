import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { PairingPortal } from './components/PairingPortal';
import { AdminDashboard } from './components/AdminDashboard';
import { CommandsCatalog } from './components/CommandsCatalog';
import { DocsView } from './components/DocsView';
import { PublicInfo, BotCommand } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<'pairing' | 'admin' | 'commands' | 'docs'>('pairing');
  const [publicInfo, setPublicInfo] = useState<PublicInfo | null>(null);
  const [commands, setCommands] = useState<BotCommand[]>([]);
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [isDark, setIsDark] = useState(true);

  // Theme synchronization with HTML element
  useEffect(() => {
    const isDarkSaved = localStorage.getItem('vipper_theme') !== 'light';
    setIsDark(isDarkSaved);
    if (isDarkSaved) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('vipper_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('vipper_theme', 'light');
    }
  };

  // Fetch public info
  const fetchPublicInfo = async () => {
    try {
      const res = await fetch('/api/public-info');
      if (res.ok) {
        const data = await res.json();
        setPublicInfo(data);
      }
    } catch {}
  };

  // Fetch command catalog
  const fetchCommands = async () => {
    try {
      const res = await fetch('/api/commands');
      if (res.ok) {
        const data = await res.json();
        setCommands(data.commands || []);
      }
    } catch {}
  };

  useEffect(() => {
    fetchPublicInfo();
    fetchCommands();
    const interval = setInterval(fetchPublicInfo, 10000);
    return () => clearInterval(interval);
  }, []);

  // Listen to browser hash or URL path
  useEffect(() => {
    if (window.location.pathname.startsWith('/admin')) {
      setActiveTab('admin');
    }
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        publicInfo={publicInfo}
        isAdminAuth={isAdminAuth}
        isDark={isDark}
        toggleTheme={toggleTheme}
      />

      <main className="flex-1">
        {activeTab === 'pairing' && (
          <PairingPortal
            publicInfo={publicInfo}
            refreshPublicInfo={fetchPublicInfo}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboard
            isAdminAuth={isAdminAuth}
            setIsAdminAuth={setIsAdminAuth}
            commands={commands}
            refreshCommands={fetchCommands}
          />
        )}

        {activeTab === 'commands' && (
          <CommandsCatalog
            commands={commands}
            defaultPrefix={publicInfo?.defaultPrefix || '!'}
          />
        )}

        {activeTab === 'docs' && <DocsView />}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950 py-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700 dark:text-slate-300">Vipper MD</span>
            <span>·</span>
            <span>Enterprise Multi-Device WhatsApp Architecture</span>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium">
            <button
              onClick={() => setActiveTab('pairing')}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              Session Portal
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              Admin Console
            </button>
            <button
              onClick={() => setActiveTab('commands')}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              Commands
            </button>
            <button
              onClick={() => setActiveTab('docs')}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              Documentation
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
