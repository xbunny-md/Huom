import React, { useState } from 'react';
import { Search, Terminal, Shield, Users, Lock, ChevronRight, Zap } from 'lucide-react';
import { BotCommand } from '../types';

interface CommandsCatalogProps {
  commands: BotCommand[];
  defaultPrefix: string;
}

export const CommandsCatalog: React.FC<CommandsCatalogProps> = ({
  commands,
  defaultPrefix,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const categories = Array.from(new Set(commands.map((c) => c.category || 'GENERAL'))).sort();

  const filtered = commands.filter((cmd) => {
    const q = search.toLowerCase();
    const matchSearch =
      cmd.name.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q) ||
      cmd.aliases.some((a) => a.toLowerCase().includes(q));
    const matchCat = selectedCategory === 'ALL' || cmd.category === selectedCategory;
    return matchSearch && matchCat;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-semibold mb-3">
          <Terminal className="w-3.5 h-3.5" />
          <span>{commands.length} Active Commands Loaded</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
          Bot Commands Directory
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
          Explore all capabilities available on your linked Vipper MD WhatsApp bot sessions. Send any command in WhatsApp using prefix <code className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{defaultPrefix}</code>
        </p>
      </div>

      {/* Search and Category Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 mb-8 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by command name, alias, or description…"
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 whitespace-nowrap">Filter:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none"
            >
              <option value="ALL">All Categories ({commands.length})</option>
              {categories.map((c) => {
                const count = commands.filter((cmd) => cmd.category === c).length;
                return (
                  <option key={c} value={c}>
                    {c} ({count})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Quick category badges */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Command Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((cmd) => (
          <div
            key={cmd.name}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-emerald-500/50 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-base text-emerald-600 dark:text-emerald-400">
                    {defaultPrefix}{cmd.name}
                  </span>
                </div>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                  {cmd.category}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 mt-2.5 line-clamp-2 leading-relaxed">
                {cmd.description || 'Executes this bot utility action.'}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <div className="flex items-center gap-2">
                {cmd.owner && (
                  <span className="flex items-center gap-1 text-amber-500 font-semibold" title="Owner Only">
                    <Lock className="w-3 h-3" />
                    <span>Owner</span>
                  </span>
                )}
                {cmd.admin && (
                  <span className="flex items-center gap-1 text-sky-500 font-semibold" title="Group Admin Only">
                    <Shield className="w-3 h-3" />
                    <span>Admin</span>
                  </span>
                )}
                {cmd.group && (
                  <span className="flex items-center gap-1 text-purple-500 font-semibold" title="Group Only">
                    <Users className="w-3 h-3" />
                    <span>Group</span>
                  </span>
                )}
                {!cmd.owner && !cmd.admin && !cmd.group && <span>Public</span>}
              </div>

              {cmd.aliases.length > 0 && (
                <span className="text-[11px] font-mono text-slate-500 truncate max-w-[120px]" title={cmd.aliases.join(', ')}>
                  alias: {cmd.aliases[0]}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-16 text-slate-500">
          No commands match your search. Try different keywords.
        </div>
      )}
    </div>
  );
};
