import React, { useState, useEffect, useRef } from 'react';
import {
  Phone,
  Key,
  QrCode,
  Copy,
  Check,
  RefreshCw,
  Shield,
  Clock,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Smartphone,
  Server,
  Zap,
  Radio,
  FileCode,
} from 'lucide-react';
import QRCode from 'qrcode';
import { PublicInfo } from '../types';

interface PairingPortalProps {
  publicInfo: PublicInfo | null;
  refreshPublicInfo: () => void;
}

const COMMON_COUNTRIES = [
  { code: '254', name: 'Kenya', flag: '🇰🇪' },
  { code: '234', name: 'Nigeria', flag: '🇳🇬' },
  { code: '233', name: 'Ghana', flag: '🇬🇭' },
  { code: '27', name: 'South Africa', flag: '🇿🇦' },
  { code: '91', name: 'India', flag: '🇮🇳' },
  { code: '92', name: 'Pakistan', flag: '🇵🇰' },
  { code: '44', name: 'UK', flag: '🇬🇧' },
  { code: '1', name: 'USA/Canada', flag: '🇺🇸' },
  { code: '55', name: 'Brazil', flag: '🇧🇷' },
  { code: '62', name: 'Indonesia', flag: '🇮🇩' },
];

export const PairingPortal: React.FC<PairingPortalProps> = ({
  publicInfo,
  refreshPublicInfo,
}) => {
  const [mode, setMode] = useState<'code' | 'qr' | 'activate' | 'restore'>('code');

  // Form states
  const [selectedCountry, setSelectedCountry] = useState('254');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [pairKey, setPairKey] = useState(publicInfo?.pairKey || '123');
  const [showKey, setShowKey] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [restoreCode, setRestoreCode] = useState('');

  // Flow states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Active pairing code state
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [activeNumber, setActiveNumber] = useState<string | null>(null);
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState<number>(90);
  const [copied, setCopied] = useState(false);
  const [socketStatus, setSocketStatus] = useState<'idle' | 'waiting' | 'pending' | 'online' | 'ended'>('idle');

  // QR state
  const [qrRaw, setQrRaw] = useState<string | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync pair key default
  useEffect(() => {
    if (publicInfo?.pairKey && !pairKey) {
      setPairKey(publicInfo.pairKey);
    }
  }, [publicInfo]);

  // Handle countdown timer
  useEffect(() => {
    if (!pairCode || expiresIn <= 0 || socketStatus === 'online') return;
    const interval = setInterval(() => {
      setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [pairCode, expiresIn, socketStatus]);

  // Live polling for status
  useEffect(() => {
    if (!activeNumber || !activeToken || socketStatus === 'online' || socketStatus === 'ended') return;

    const poll = async () => {
      try {
        const res = await fetch(`/status?number=${activeNumber}&token=${activeToken}`);
        if (!res.ok) return;
        const data = await res.json();

        if (data.state === 'online') {
          setSocketStatus('online');
          setSuccessMsg('WhatsApp device connected and bot is now online!');
          refreshPublicInfo();
        } else if (data.state === 'pending') {
          setSocketStatus('pending');
        } else if (data.state === 'ended') {
          setSocketStatus('ended');
          setError('Pairing session timed out or rejected. Please generate a new code.');
        } else if (data.qr && data.qr !== qrRaw) {
          setQrRaw(data.qr);
        }
      } catch {
        // network retry
      }
    };

    const interval = setInterval(poll, 2500);
    return () => clearInterval(interval);
  }, [activeNumber, activeToken, socketStatus, qrRaw]);

  // Draw QR canvas when qrRaw updates
  useEffect(() => {
    if (qrRaw && qrCanvasRef.current) {
      QRCode.toCanvas(qrCanvasRef.current, qrRaw, {
        width: 240,
        margin: 2,
        color: { dark: '#020617', light: '#ffffff' },
      }).catch(console.error);
    }
  }, [qrRaw]);

  const getFullCleanNumber = () => {
    const raw = phoneNumber.replace(/\D/g, '');
    if (raw.startsWith(selectedCountry)) return raw;
    // Strip leading 0 if entered with country code
    const trimmed = raw.startsWith('0') ? raw.slice(1) : raw;
    return `${selectedCountry}${trimmed}`;
  };

  const handleGetPairCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const fullNumber = getFullCleanNumber();

    if (!fullNumber || fullNumber.length < 8) {
      setError('Please provide a complete mobile number with country code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ number: fullNumber, key: pairKey }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to request pairing code');
      }

      setPairCode(data.code);
      setActiveNumber(data.number);
      setActiveToken(data.token);
      setExpiresIn(90);
      setSocketStatus('waiting');
    } catch (err: any) {
      setError(err.message || 'An error occurred while connecting to WhatsApp.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartQR = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fullNumber = getFullCleanNumber() || `qr_${Date.now()}`;

    try {
      const res = await fetch('/qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ number: fullNumber, key: pairKey }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to start QR session');

      setActiveNumber(data.number);
      setActiveToken(data.token);
      setSocketStatus('waiting');
      if (data.qr) setQrRaw(data.qr);
    } catch (err: any) {
      setError(err.message || 'Failed to initialize QR session.');
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId.trim()) {
      setError('Please enter your Session ID.');
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: sessionId.trim() }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to activate session');

      setSuccessMsg('Session activated! Bot is connecting and starting online.');
      setSocketStatus('online');
      refreshPublicInfo();
    } catch (err: any) {
      setError(err.message || 'Could not activate this session.');
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreCode.trim()) {
      setError('Please paste the session credentials code.');
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ code: restoreCode.trim(), key: pairKey }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to restore session');

      setSuccessMsg('Session credentials restored! Bot is re-establishing socket connection.');
      refreshPublicInfo();
    } catch (err: any) {
      setError(err.message || 'Failed to restore session code.');
    } finally {
      setLoading(false);
    }
  };

  const copyCodeToClipboard = () => {
    if (!pairCode) return;
    const clean = pairCode.replace(/-/g, '');
    navigator.clipboard.writeText(clean);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const resetPairing = () => {
    setPairCode(null);
    setActiveNumber(null);
    setActiveToken(null);
    setSocketStatus('idle');
    setError(null);
    setSuccessMsg(null);
    setQrRaw(null);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      {/* Fleet Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Online Bots</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
            {publicInfo ? publicInfo.onlineCount : '–'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            of {publicInfo ? publicInfo.linkedCount : '–'} linked devices
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Commands</span>
            <Zap className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
            {publicInfo ? publicInfo.commandsCount : '–'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Active Baileys plugins</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Default Prefix</span>
            <Radio className="w-3.5 h-3.5 text-sky-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-2">
            {publicInfo ? publicInfo.defaultPrefix : '!'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Configurable per session</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Fleet Engine</span>
            <Server className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-2 truncate">
            Baileys Multi-Device
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Zone: {publicInfo ? publicInfo.timezone : 'UTC'}
          </div>
        </div>
      </div>

      {/* Main Connection Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-colors">
        {/* Method Switcher Header */}
        <div className="border-b border-slate-200 dark:border-slate-800 p-2 sm:p-3 bg-slate-50 dark:bg-slate-950/50 flex flex-wrap gap-1.5">
          <button
            onClick={() => { setMode('code'); resetPairing(); }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
              mode === 'code'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Pairing Code (Recommended)</span>
          </button>

          <button
            onClick={() => { setMode('qr'); resetPairing(); }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
              mode === 'qr'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan QR Code</span>
          </button>

          <button
            onClick={() => { setMode('activate'); resetPairing(); }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
              mode === 'activate'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Activate Session ID</span>
          </button>

          <button
            onClick={() => { setMode('restore'); resetPairing(); }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
              mode === 'restore'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>Restore Migration</span>
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {/* Status feedback alerts */}
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex items-start gap-3 text-red-800 dark:text-red-300 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
              <div>
                <p className="font-semibold">Connection Notice</p>
                <p className="mt-0.5 text-red-700 dark:text-red-300/90">{error}</p>
              </div>
            </div>
          )}

          {successMsg && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex items-start gap-3 text-emerald-800 dark:text-emerald-300 text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="font-semibold">Connection Established</p>
                <p className="mt-0.5 text-emerald-700 dark:text-emerald-300/90">{successMsg}</p>
              </div>
            </div>
          )}

          {/* MODE 1: PHONE PAIRING CODE */}
          {mode === 'code' && !pairCode && (
            <form onSubmit={handleGetPairCode} className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Link with 8-Digit Pairing Code
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Connect any WhatsApp phone number without scanning a QR code. WhatsApp sends an instant verification push notification.
                </p>
              </div>

              {/* Phone number field with country code */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  WhatsApp Mobile Number
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className="h-12 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm font-medium focus:outline-none focus:border-emerald-500 transition-colors"
                  >
                    {COMMON_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} +{c.code} ({c.name})
                      </option>
                    ))}
                  </select>

                  <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="e.g. 712345678"
                      required
                      className="w-full h-12 pl-10 pr-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm font-mono placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-500" />
                  Full international format will be: <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">+{getFullCleanNumber() || selectedCountry}</span>
                </p>
              </div>

              {/* Pair Key input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Pairing Key (Portal Security)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Key className="w-4 h-4" />
                  </div>
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={pairKey}
                    onChange={(e) => setPairKey(e.target.value)}
                    placeholder="Enter pair key"
                    required
                    className="w-full h-12 pl-10 pr-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  >
                    {showKey ? 'Hide' : 'Show'}
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  Default portal key: <code className="font-mono font-bold text-slate-700 dark:text-slate-300">123</code>
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-all shadow-sm shadow-emerald-600/30 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Contacting WhatsApp Baileys Gateway…</span>
                  </>
                ) : (
                  <>
                    <span>Request 8-Digit Pairing Code</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ACTIVE PAIRING CODE DISPLAY */}
          {mode === 'code' && pairCode && (
            <div className="space-y-6">
              <div className="text-center">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {socketStatus === 'online' ? 'Connection Successful' : 'Enter Code in WhatsApp'}
                </span>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
                  {socketStatus === 'online' ? 'Bot is Now Active' : 'Your 8-Digit Pairing Code'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Target device: <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">+{activeNumber}</span>
                </p>
              </div>

              {/* Code Box */}
              <div className="bg-slate-950 border-2 border-emerald-500/40 rounded-xl p-6 text-center relative overflow-hidden">
                <div className="text-3xl sm:text-4xl font-extrabold font-mono tracking-widest text-emerald-400 drop-shadow-sm select-all">
                  {pairCode}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={copyCodeToClipboard}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copied to Clipboard!' : 'Copy Code'}</span>
                  </button>

                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-400 font-mono">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>{expiresIn > 0 ? `Expires in ${expiresIn}s` : 'Code expired'}</span>
                  </div>
                </div>
              </div>

              {/* Step-by-Step Instructions */}
              <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-3">
                  How to complete connection on your phone:
                </h3>
                <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 font-mono font-bold flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-300">1</span>
                    <span>Open WhatsApp on <b className="text-slate-900 dark:text-slate-100">+{activeNumber}</b></span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 font-mono font-bold flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-300">2</span>
                    <span>Tap <b className="text-slate-900 dark:text-slate-100">Settings</b> (or ⋮ on Android) → <b className="text-slate-900 dark:text-slate-100">Linked Devices</b></span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 font-mono font-bold flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-300">3</span>
                    <span>Tap <b className="text-slate-900 dark:text-slate-100">Link a Device</b></span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 font-mono font-bold flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-300">4</span>
                    <span>Tap <b className="text-emerald-600 dark:text-emerald-400">Link with phone number instead</b> at the bottom</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 font-mono font-bold flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-300">5</span>
                    <span>Type in the 8-digit code <b className="font-mono text-emerald-600 dark:text-emerald-400">{pairCode}</b></span>
                  </li>
                </ol>
              </div>

              {/* Real-time Socket Indicator */}
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${
                    socketStatus === 'online' ? 'bg-emerald-500 animate-pulse' :
                    socketStatus === 'pending' ? 'bg-amber-500 animate-pulse' : 'bg-sky-500'
                  }`} />
                  <span>
                    {socketStatus === 'online' && 'Connected! Bot session is live.'}
                    {socketStatus === 'pending' && 'Device recognized! Awaiting session activation code.'}
                    {socketStatus === 'waiting' && 'Awaiting entry in WhatsApp on mobile…'}
                    {socketStatus === 'ended' && 'Session expired. Please restart.'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={resetPairing}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                >
                  Generate New Code
                </button>
              </div>
            </div>
          )}

          {/* MODE 2: SCAN QR CODE */}
          {mode === 'qr' && (
            <div className="space-y-6 text-center">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Scan QR Code to Link
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Point your phone's WhatsApp camera at the code below.
                </p>
              </div>

              {!qrRaw && (
                <form onSubmit={handleStartQR} className="max-w-md mx-auto space-y-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click below to initialize the live Baileys QR handshake.
                  </p>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                    <span>Start QR Session</span>
                  </button>
                </form>
              )}

              {qrRaw && (
                <div className="space-y-4">
                  <div className="inline-block p-4 bg-white rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800">
                    <canvas ref={qrCanvasRef} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    WhatsApp → Linked Devices → Link a Device → Scan QR code
                  </p>
                  <button
                    type="button"
                    onClick={resetPairing}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    Cancel and restart
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MODE 3: SESSION ID ACTIVATION */}
          {mode === 'activate' && (
            <form onSubmit={handleActivate} className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Activate Linked Session ID
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Once your number is paired with WhatsApp, an activation code like <code className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">K7M2-Q9XA-4TBH</code> is automatically sent to your own private WhatsApp chat.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Session ID Code
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Key className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={sessionId}
                    onChange={(e) => setSessionId(e.target.value)}
                    placeholder="e.g. K7M2-Q9XA-4TBH"
                    required
                    className="w-full h-12 pl-10 pr-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono uppercase text-sm tracking-widest focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  Check your WhatsApp messages from yourself to copy the 12-character ID.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                <span>Activate and Start Bot Engine</span>
              </button>
            </form>
          )}

          {/* MODE 4: RESTORE FROM MIGRATION */}
          {mode === 'restore' && (
            <form onSubmit={handleRestore} className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Restore / Migrate Session
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Import an existing bot credentials session string (<code className="font-mono text-emerald-600 dark:text-emerald-400">VPR1~...</code>) or transfer from another Vipper MD host without re-scanning.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Session Code or Export String
                </label>
                <textarea
                  rows={4}
                  value={restoreCode}
                  onChange={(e) => setRestoreCode(e.target.value)}
                  placeholder="Paste your VPR1~ session code or migration payload here..."
                  required
                  className="w-full p-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs focus:outline-none focus:border-emerald-500 transition-colors resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Pair Key
                </label>
                <input
                  type="password"
                  value={pairKey}
                  onChange={(e) => setPairKey(e.target.value)}
                  placeholder="Enter pair key"
                  required
                  className="w-full h-12 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FileCode className="w-4 h-4" />}
                <span>Import and Connect Session</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
