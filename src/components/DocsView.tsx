import React from 'react';
import { Layers, Shield, Terminal, Database, Server, Smartphone, Cpu, CheckCircle2 } from 'lucide-react';

export const DocsView: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
          Architecture & Engineering Documentation
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
          Technical specifications for Vipper MD's multi-session WhatsApp bot engine, anti-ban protections, and Baileys architecture.
        </p>
      </div>

      <div className="space-y-8 text-sm">
        {/* Section 1: Multi-Device Architecture */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                1. Multi-Device Baileys Engine
              </h2>
              <span className="text-xs text-slate-500">WebSocket Multi-Session Architecture</span>
            </div>
          </div>

          <p className="text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
            Vipper MD is engineered on top of <code className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">@whiskeysockets/baileys</code>. Unlike single-tenant bots, Vipper MD supports concurrent multiple phone numbers connected simultaneously from a single server instance.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="font-bold text-xs text-slate-900 dark:text-slate-100">Isolated Sockets</div>
              <p className="text-xs text-slate-500 mt-1">Each phone number operates on its own dedicated socket connection with isolated state.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="font-bold text-xs text-slate-900 dark:text-slate-100">Per-Session Settings</div>
              <p className="text-xs text-slate-500 mt-1">Prefixes, modes, auto-reaction emojis, and ghost flags are scoped per linked device.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="font-bold text-xs text-slate-900 dark:text-slate-100">Graceful Staggering</div>
              <p className="text-xs text-slate-500 mt-1">Reconnections are staggered with exponential backoff to prevent socket contention.</p>
            </div>
          </div>
        </section>

        {/* Section 2: Anti-Ban Protections */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                2. Anti-Ban Humanization Pipeline
              </h2>
              <span className="text-xs text-slate-500">Heuristic protections against spam detection</span>
            </div>
          </div>

          <p className="text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
            WhatsApp automated spam detection flags rapid message bursts, identical inter-arrival times, and high recipient divergence. Vipper MD mitigates these through three layers:
          </p>

          <ul className="space-y-2 text-slate-600 dark:text-slate-300 list-disc list-inside">
            <li><strong className="text-slate-900 dark:text-slate-100">Inter-Message Jitter:</strong> Outgoing messages wait their turn in a serial promise chain with randomized gaps between 1.2s and 2.6s.</li>
            <li><strong className="text-slate-900 dark:text-slate-100">Bulk Broadcast Safeguard:</strong> Messages sent to $\ge 5$ distinct chats automatically widen the interval to 4.0s–9.0s.</li>
            <li><strong className="text-slate-900 dark:text-slate-100">Composing Presence Simulation:</strong> Sends realistic <code className="font-mono text-xs">composing</code> presence updates before delivering text messages.</li>
            <li><strong className="text-slate-900 dark:text-slate-100">Command Cooldown Gate:</strong> Enforces 3-second cooldown per user and max 12 commands/minute per chat.</li>
          </ul>
        </section>

        {/* Section 3: Session Restore & Migration */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                3. Session Migration Protocol
              </h2>
              <span className="text-xs text-slate-500">Zero-downtime cross-host migration</span>
            </div>
          </div>

          <p className="text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
            Every paired session generates a 12-character restoration code (e.g. <code className="font-mono font-bold text-emerald-600 dark:text-emerald-400">K7M2-Q9XA-4TBH</code>). This code acts as a private authorization ticket:
          </p>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs space-y-1.5">
            <div># Query session details before moving</div>
            <div className="text-slate-700 dark:text-slate-300">GET /restore/&lt;SESSION_ID&gt;?info=1</div>
            <div className="mt-2"># Transfer registered auth credentials and release from old host</div>
            <div className="text-slate-700 dark:text-slate-300">GET /restore/&lt;SESSION_ID&gt;?move=1</div>
          </div>
        </section>

        {/* Section 4: Storage Engines */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                4. Hybrid Persistence Architecture
              </h2>
              <span className="text-xs text-slate-500">Dual-engine storage</span>
            </div>
          </div>

          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            Vipper MD supports dual-mode persistence:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">Supabase Cloud Engine</div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Stores auth state keys in <code className="font-mono">auth_state</code> table and users in <code className="font-mono">users</code>. Recommended for ephemeral hosts like Heroku or Render where disk storage resets.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">Local Multi-File Engine</div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Automatically falls back to local disk storage in <code className="font-mono">auth_info/</code> with local JSON settings backup. Zero third-party cloud configuration needed for dedicated VPS and Docker deployments.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
