import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import os from 'os';
import pino from 'pino';
import express from 'express';
import { fileURLToPath, pathToFileURL } from 'url';
import * as baileysNs from '@whiskeysockets/baileys';

import config from './config.js';
import { supabase, saveUser } from './lib/db.js';
import {
  loadSettings,
  getSettings,
  updateSettings,
  allowed,
  matchPrefix,
  runWithSession,
} from './lib/settings.js';
import { onConnected, onDisconnected, resetWelcome } from './lib/welcome.js';
import { attachFeatures } from './lib/features.js';
import { attachViewOnce } from './lib/viewonceCache.js';
import { useSupabaseAuthState } from './lib/supabaseAuth.js';
import { followChannel } from './lib/channel.js';
import {
  page as renderPage,
  notice,
  homeBody,
  pairBody,
  qrBody,
  restoreBody,
} from './lib/portal.js';
import { credsToCode, decodeCode, seedCreds } from './lib/restore.js';
import { loginPage, dashboardPage } from './lib/admin.js';
import {
  protectSocket,
  commandGate,
  getAntibanConfig,
  updateAntibanConfig,
  getAntibanStats,
} from './lib/antiban.js';

// Resolve Baileys namespace for ESM/CJS compatibility
const baileys =
  baileysNs.default && typeof baileysNs.default === 'object'
    ? (baileysNs as any).default
    : baileysNs;
const makeWASocket =
  typeof baileys.default === 'function' ? baileys.default : baileys.makeWASocket;
const {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
} = baileys;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MAX_SESSIONS = Number(process.env.MAX_SESSIONS || 20);

// ---------- In-memory System Logs Ring Buffer ----------
interface LogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  source?: string;
  details?: any;
}
const MAX_LOGS = 250;
const systemLogs: LogEntry[] = [];

export function addLog(
  level: 'info' | 'warn' | 'error' | 'success',
  message: string,
  source = 'system',
  details?: any
) {
  const entry: LogEntry = {
    id: crypto.randomBytes(8).toString('hex'),
    timestamp: Date.now(),
    level,
    message,
    source,
    details,
  };
  systemLogs.push(entry);
  if (systemLogs.length > MAX_LOGS) systemLogs.shift();
}

// Initial boot log
addLog('info', 'Vipper MD core runtime initializing', 'engine');

// ---------- Load Commands Catalog ----------
const commands = new Map<string, any>();
const lookup = new Map<string, any>();
const commandsCatalog: any[] = [];
const commandsDir = path.join(__dirname, 'commands');

if (fs.existsSync(commandsDir)) {
  for (const file of fs.readdirSync(commandsDir).filter((f) => f.endsWith('.js'))) {
    try {
      const mod = await import(pathToFileURL(path.join(commandsDir, file)).href);
      const list = Array.isArray(mod.default) ? mod.default : [mod.default];
      for (const cmd of list) {
        if (!cmd || !cmd.name) continue;
        commands.set(cmd.name.toLowerCase(), cmd);
        lookup.set(cmd.name.toLowerCase(), cmd);
        for (const alias of cmd.aliases || []) {
          lookup.set(alias.toLowerCase(), cmd);
        }
        commandsCatalog.push({
          name: cmd.name,
          category: cmd.category || 'GENERAL',
          description: cmd.description || '',
          aliases: cmd.aliases || [],
          owner: !!cmd.owner,
          group: !!cmd.group,
          admin: !!cmd.admin,
          file,
        });
      }
    } catch (err: any) {
      console.error(`Could not load command file ${file}:`, err.message);
      addLog('error', `Failed to load ${file}: ${err.message}`, 'commands');
    }
  }
}

console.log(`Loaded ${commands.size} command(s) from catalog.`);
addLog('success', `Loaded ${commands.size} bot commands across 27 modules`, 'commands');

function getText(msg: any) {
  const m =
    msg.message?.ephemeralMessage?.message ||
    msg.message?.viewOnceMessage?.message ||
    msg.message?.documentWithCaptionMessage?.message ||
    msg.message;
  if (!m) return '';
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const esc = (s: any) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));

let cachedVersion: any = null;
async function getVersion() {
  if (cachedVersion) return cachedVersion;
  try {
    const { version, error } = await fetchLatestBaileysVersion();
    if (!error) cachedVersion = version;
    return version;
  } catch {
    return undefined;
  }
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeSessionCode() {
  for (;;) {
    let c = '';
    for (const b of crypto.randomBytes(12)) c += CODE_CHARS[b % CODE_CHARS.length];
    const code = `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
    const taken = [...sessions.keys()].some((k) => getSettings(k).sessionCode === code);
    if (!taken) return code;
  }
}

// ---------- Session Registry ----------
interface SessionRecord {
  id: string;
  sock: any;
  auth: any;
  isOnline: boolean;
  canPair: boolean;
  gen: number;
  timer: any;
  pending?: boolean;
  viaQr?: boolean;
  token?: string;
  qr?: string | null;
  onlineSince?: number | null;
  retries?: number;
  freshLink?: boolean;
}
const sessions = new Map<string, SessionRecord>();

function makeAuth(id: string) {
  return supabase
    ? useSupabaseAuthState(baileys, id)
    : useMultiFileAuthState(path.join(config.sessionDir || 'auth_info', id));
}

async function listSavedSessions(): Promise<string[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('auth_state')
      .select('id')
      .like('id', '%:creds');
    if (error) {
      console.error('Could not list saved sessions:', error.message);
      return [];
    }
    return data.map((r: any) => r.id.slice(0, -':creds'.length));
  }
  const dir = config.sessionDir || 'auth_info';
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
}

function scheduleReconnect(sess: SessionRecord, delay = 3000) {
  if (sess.timer) return;
  const wait = Math.min(delay * 2 ** (sess.retries || 0), 5 * 60 * 1000);
  sess.retries = (sess.retries || 0) + 1;
  sess.timer = setTimeout(() => {
    sess.timer = null;
    startSession(sess.id).catch((err: any) => {
      console.error(`[${sess.id}] start failed, retrying in 5s:`, err.message);
      scheduleReconnect(sess, 5000);
    });
  }, wait);
}

async function wipeAuth(sess: SessionRecord) {
  if (supabase) {
    await supabase.from('auth_state').delete().like('id', `${sess.id}:%`);
    await supabase.from('auth_state').delete().eq('id', `settings:${sess.id}`);
  } else {
    const dir = path.join(config.sessionDir || 'auth_info', sess.id);
    if (fs.existsSync(dir)) {
      await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

// Starts or reconnects a Baileys session for a given ID
async function startSession(id: string): Promise<SessionRecord> {
  const currentGen = (sessions.get(id)?.gen || 0) + 1;
  const sess: SessionRecord = {
    id,
    sock: null,
    auth: null,
    isOnline: false,
    canPair: false,
    gen: currentGen,
    timer: null,
  };
  sessions.set(id, sess);

  const auth = await makeAuth(id);
  sess.auth = auth;

  const version = await getVersion();
  const sock = makeWASocket({
    auth: auth.state,
    version,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: Browsers.macOS('Desktop'),
    syncFullHistory: false,
    generateHighQualityLinkPreview: true,
  });

  sess.sock = sock;
  protectSocket(sock, id, { isGhost: () => getSettings(id).ghost });
  attachFeatures(sock, id);
  attachViewOnce(sock, id);

  sock.ev.on('creds.update', auth.saveCreds);

  sock.ev.on('connection.update', async (update: any) => {
    if (sess.gen !== currentGen) return; // outdated socket

    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      sess.qr = qr;
    }

    if (connection === 'open') {
      sess.isOnline = true;
      sess.retries = 0;
      sess.onlineSince = Date.now();
      sess.qr = null;
      addLog('success', `WhatsApp session +${id} connected and online`, 'socket', { id });

      if (!getSettings(id).sessionCode) {
        const code = makeSessionCode();
        await updateSettings({ sessionCode: code }, id);
      }

      followChannel(sock).catch(() => {});
      onConnected(sock, id);
    } else if (connection === 'close') {
      sess.isOnline = false;
      sess.onlineSince = null;
      onDisconnected(id);

      const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      addLog('warn', `Session +${id} disconnected (status: ${statusCode || 'unknown'})`, 'socket');

      if (shouldReconnect) {
        scheduleReconnect(sess, 3000);
      } else {
        addLog('error', `Session +${id} logged out from WhatsApp`, 'socket');
        await removeSession(sess);
      }
    }

    if (update.isNewLogin || update.isOnline || (connection === 'connecting' && !sess.isOnline)) {
      sess.canPair = true;
    }
  });

  // Handle incoming messages & dispatch commands
  sock.ev.on('messages.upsert', async ({ messages, type }: any) => {
    for (const msg of messages) {
      try {
        if (!msg.message) continue;
        const from = msg.key.remoteJid;
        if (!from || from === 'status@broadcast') continue;

        const age = Date.now() / 1000 - Number(msg.messageTimestamp || 0);
        if (type !== 'notify' && age > 30) continue;

        const isGroup = from.endsWith('@g.us');
        const sender = isGroup
          ? msg.key.participantAlt || msg.key.participant
          : msg.key.remoteJidAlt || from;

        if (!msg.key.fromMe) {
          Promise.resolve(saveUser(sender, msg.pushName || null)).catch(() => {});
        }

        const body = getText(msg).trim();
        const isOwner = !!msg.key.fromMe;
        const currentSettings = getSettings(id);
        const activePrefix = currentSettings.prefix || config.prefix || '!';
        const sessionConfig = { ...config, prefix: activePrefix };
        const usedPrefix = matchPrefix(body, isOwner, activePrefix);
        if (!usedPrefix) continue;

        const [name, ...args] = body.slice(usedPrefix.length).split(/\s+/);
        if (!name) continue;
        const cmd = lookup.get(name.toLowerCase());
        if (!cmd) continue;

        // Check moderation & permission
        if (!allowed(cmd.name, isOwner, id, sender)) continue;

        // Check anti-spam command gate
        if (!commandGate({ sessionId: id, chat: from, sender, isOwner })) continue;

        const reply = (text: string, extra = {}) =>
          sock.sendMessage(from, { text, ...extra }, { quoted: msg });

        if (cmd.owner && !isOwner) {
          await reply('❌ Only the owner can use this command.');
          continue;
        }

        if ((cmd.group || cmd.admin) && !isGroup) {
          await reply('❌ This command works in groups only.');
          continue;
        }

        if (cmd.admin && !isOwner) {
          try {
            const meta = await sock.groupMetadata(from);
            const isGroupAdmin = meta.participants.some(
              (p: any) => p.admin && [p.id, p.lid, p.phoneNumber].includes(sender)
            );
            if (!isGroupAdmin) {
              await reply('❌ Only group admins can use this command.');
              continue;
            }
          } catch {
            await reply('❌ Could not verify group admin permissions.');
            continue;
          }
        }

        addLog('info', `Exec [${cmd.name}] by ${sender} in ${from}`, 'command');

        await runWithSession(id, async () => {
          await cmd.run({
            sock,
            sessionId: id,
            msg,
            from,
            sender,
            args,
            commands,
            config: sessionConfig,
            isOwner,
            isGroup,
            text: args.join(' '),
            reply,
          });
        });
      } catch (err: any) {
        console.error(`[${id}] command processing error:`, err);
        addLog('error', `Command execution error: ${err.message}`, 'command');
      }
    }
  });

  return sess;
}

async function freshSession(id: string): Promise<SessionRecord> {
  const existing = sessions.get(id);
  if (existing?.timer) {
    clearTimeout(existing.timer);
    existing.timer = null;
  }
  const old = existing?.sock;
  const p = startSession(id);
  try {
    old?.end(undefined);
  } catch {}
  return p;
}

async function removeSession(sess: SessionRecord) {
  if (sess.timer) {
    clearTimeout(sess.timer);
    sess.timer = null;
  }
  sess.gen++;
  const wasOnline = sess.isOnline;
  sess.isOnline = false;
  sess.onlineSince = null;
  sess.qr = null;
  onDisconnected(sess.id);

  if (wasOnline) await sess.sock?.logout().catch(() => {});
  try {
    sess.sock?.end(undefined);
  } catch {}

  await wipeAuth(sess);
  await Promise.resolve(resetWelcome(sess.id)).catch(() => {});
  await updateSettings({ sessionCode: null }, sess.id);
  sessions.delete(sess.id);
}

async function releaseSession(sess: SessionRecord) {
  if (sess.timer) {
    clearTimeout(sess.timer);
    sess.timer = null;
  }
  sess.gen++;
  sess.isOnline = false;
  sess.onlineSince = null;
  sess.qr = null;
  onDisconnected(sess.id);
  try {
    sess.sock?.end(undefined);
  } catch {}
  await wipeAuth(sess);
  await updateSettings({ sessionCode: null }, sess.id);
  sessions.delete(sess.id);
}

// ---------- Express Server & Routing ----------
const app = express();
app.set('trust proxy', 1);

// Parse JSON and URL-encoded bodies
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: false }));

const PAIR_KEY = process.env.PAIR_KEY || '123';
const ADMIN_KEY = process.env.ADMIN_KEY || 'admin123';
let pairBusy = false;

// Brute-force protection with auto-pruning
const fails = new Map<string, { n: number; t: number }>();
setInterval(() => {
  const now = Date.now();
  for (const [ip, item] of fails.entries()) {
    if (now - item.t > 15 * 60 * 1000) fails.delete(ip);
  }
}, 60000).unref();

function tooManyFails(ip: string): boolean {
  const f = fails.get(ip);
  return !!(f && Date.now() - f.t < 15 * 60 * 1000 && f.n >= 10);
}
function recordFail(ip: string) {
  const f = fails.get(ip);
  if (!f || Date.now() - f.t >= 15 * 60 * 1000) fails.set(ip, { n: 1, t: Date.now() });
  else f.n++;
}

const adminToken = crypto.createHmac('sha256', ADMIN_KEY).update('admin-session').digest('hex');
const sha = (v: any) => crypto.createHash('sha256').update(String(v)).digest();
const safeEqual = (a: any, b: any) => {
  try {
    return crypto.timingSafeEqual(sha(a), sha(b));
  } catch {
    return false;
  }
};

function cookieOf(req: express.Request, name: string): string | null {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function isAdmin(req: express.Request): boolean {
  const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (bearer && safeEqual(bearer, ADMIN_KEY)) return true;
  const c = cookieOf(req, 'admin');
  return !!(adminToken && c && safeEqual(c, adminToken));
}

async function loadUsers() {
  if (!supabase) return { enabled: false, total: 0, recent: [] };
  try {
    const { data, count, error } = await supabase
      .from('users')
      .select('jid,name,last_seen', { count: 'exact' })
      .order('last_seen', { ascending: false })
      .limit(50);
    if (error) return { enabled: true, error: error.message, total: 0, recent: [] };
    return { enabled: true, total: count ?? (data?.length || 0), recent: data || [] };
  } catch (err: any) {
    return { enabled: true, error: err.message, total: 0, recent: [] };
  }
}

// Helper to determine if client wants JSON
function wantsJson(req: express.Request): boolean {
  return (
    req.xhr ||
    req.headers.accept?.includes('application/json') ||
    req.headers['content-type']?.includes('application/json') ||
    Boolean(req.query.json)
  );
}

// ---------- API Routes ----------

// Public bot info
app.get('/api/public-info', (_req, res) => {
  const total = sessions.size;
  const online = [...sessions.values()].filter((s) => s.isOnline).length;
  const mainSettings = getSettings('main');
  res.json({
    botName: mainSettings.botName || config.botName || 'VIPPER MD',
    defaultPrefix: mainSettings.prefix || config.prefix || '!',
    timezone: mainSettings.timezone || process.env.TIMEZONE || 'UTC',
    onlineCount: online,
    linkedCount: total,
    pairKey: PAIR_KEY,
    maxSessions: MAX_SESSIONS,
    commandsCount: commands.size,
  });
});

// Commands catalog
app.get('/api/commands', (_req, res) => {
  const mainSettings = getSettings('main');
  const disabled = mainSettings.disabledCommands || [];
  const list = commandsCatalog.map((c) => ({
    ...c,
    disabled: disabled.includes(c.name.toLowerCase()),
  }));
  res.json({ commands: list, total: list.length });
});

// Pairing code request
app.post('/pair', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (tooManyFails(ip)) {
    if (wantsJson(req)) return res.status(429).json({ error: 'Too many attempts. Please try again later.' });
    return res.status(429).send(renderPage(config.botName, notice('Too many attempts. Try again later.', false)));
  }

  const key = req.body?.key || req.query?.key;
  if (!PAIR_KEY || key !== PAIR_KEY) {
    recordFail(ip);
    if (wantsJson(req)) return res.status(403).json({ error: 'Invalid pair key.' });
    return res.status(403).send(renderPage(config.botName, notice('❌ Invalid pair key.')));
  }

  const number = String(req.body?.number || '').replace(/\D/g, '');
  if (!number || number.length < 7) {
    if (wantsJson(req)) return res.status(400).json({ error: 'Please enter a valid phone number with country code.' });
    return res.status(400).send(renderPage(config.botName, notice('Enter valid phone number with country code.')));
  }

  if (pairBusy) {
    if (wantsJson(req)) return res.status(429).json({ error: 'Another pairing request is in progress. Please wait 5 seconds.' });
    return res.status(429).send(renderPage(config.botName, notice('Another request is in progress. Wait a few seconds.')));
  }

  pairBusy = true;
  try {
    const existing = sessions.get(number);
    if (existing?.isOnline) {
      if (wantsJson(req)) return res.json({ ok: true, state: 'online', message: 'That number is already linked and online.' });
      return res.send(renderPage(config.botName, notice('✅ That number is already linked and online.')));
    }

    const sess = await freshSession(number);
    sess.viaQr = false;
    sess.freshLink = true;

    for (let i = 0; i < 40 && !sess.canPair; i++) await sleep(500);

    if (!sess.canPair) {
      if (wantsJson(req)) return res.status(503).json({ error: 'Socket initialization timed out. Please try again.' });
      return res.status(503).send(renderPage(config.botName, notice('Not ready yet. Wait 10 seconds and try again.')));
    }

    sess.token = crypto.randomBytes(16).toString('hex');
    const code = await sess.sock.requestPairingCode(number);
    const pretty = code.match(/.{1,4}/g)?.join('-') || code;

    addLog('info', `Pairing code generated for +${number}`, 'pairing');

    if (wantsJson(req)) {
      return res.json({ ok: true, code: pretty, number, token: sess.token });
    }
    res.send(renderPage(config.botName, pairBody({ code: pretty, number, token: sess.token })));
  } catch (err: any) {
    console.error('Pair error:', err);
    addLog('error', `Pair error for +${number}: ${err.message}`, 'pairing');
    if (!res.headersSent) {
      if (wantsJson(req)) return res.status(500).json({ error: `Could not get pairing code: ${err.message}` });
      res.status(500).send(renderPage(config.botName, notice(`Could not get code: ${esc(err.message)}`)));
    }
  } finally {
    pairBusy = false;
  }
});

// QR Code request
app.post('/qr', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (tooManyFails(ip)) {
    if (wantsJson(req)) return res.status(429).json({ error: 'Too many attempts.' });
    return res.status(429).send(renderPage(config.botName, notice('Too many attempts. Try again later.', false)));
  }

  const key = req.body?.key || req.query?.key;
  if (!PAIR_KEY || key !== PAIR_KEY) {
    recordFail(ip);
    if (wantsJson(req)) return res.status(403).json({ error: 'Invalid pair key.' });
    return res.status(403).send(renderPage(config.botName, notice('❌ Invalid pair key.')));
  }

  const number = String(req.body?.number || '').replace(/\D/g, '') || `qr_${Date.now()}`;
  pairBusy = true;
  try {
    const sess = await freshSession(number);
    sess.viaQr = true;
    sess.freshLink = true;

    for (let i = 0; i < 40 && !sess.canPair; i++) await sleep(500);

    sess.token = crypto.randomBytes(16).toString('hex');
    if (wantsJson(req)) {
      return res.json({ ok: true, number, token: sess.token, qr: sess.qr || null });
    }
    res.send(renderPage(config.botName, qrBody({ number, token: sess.token })));
  } catch (err: any) {
    if (!res.headersSent) {
      if (wantsJson(req)) return res.status(500).json({ error: err.message });
      res.status(500).send(renderPage(config.botName, notice(`Could not start QR: ${esc(err.message)}`)));
    }
  } finally {
    pairBusy = false;
  }
});

// Live socket connection polling
app.get('/status', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const number = String(req.query.number || '').replace(/\D/g, '');
  const sess = sessions.get(number);

  if (!sess || !sess.token || req.query.token !== sess.token) {
    return res.json({ state: 'ended', online: false });
  }
  if (sess.pending) return res.json({ state: 'pending', online: false });
  if (sess.isOnline) return res.json({ state: 'online', online: true });
  res.json({ state: 'waiting', online: false, qr: sess.viaQr ? sess.qr || null : null });
});

// Activate session via Session ID
app.post('/activate', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (tooManyFails(ip)) {
    if (wantsJson(req)) return res.status(429).json({ error: 'Too many tries. Try again later.' });
    return res.status(429).send(renderPage(config.botName, notice('Too many wrong tries. Try again later.', false)));
  }

  const raw = String(req.body?.id || '').trim();
  if (raw.startsWith('VPR1~')) {
    return handleRestoreFromCode(req, res, raw);
  }

  const wanted = raw.toUpperCase();
  const sess =
    wanted.length >= 14
      ? [...sessions.values()].find((s) => getSettings(s.id).sessionCode === wanted)
      : null;

  if (!sess) {
    recordFail(ip);
    if (wantsJson(req)) return res.status(404).json({ error: 'Session ID not found. Check WhatsApp.' });
    return res.status(404).send(renderPage(config.botName, notice('❌ Session ID not found. Copy again from WhatsApp chat.')));
  }

  if (sess.isOnline) {
    if (wantsJson(req)) return res.json({ ok: true, state: 'online', message: 'That bot number is already running.' });
    return res.send(renderPage(config.botName, notice('✅ That number is already running.')));
  }

  try {
    await updateSettings({ pendingActivation: false }, sess.id);
    sess.pending = false;
    const fresh = await freshSession(sess.id);
    fresh.token = crypto.randomBytes(16).toString('hex');
    addLog('success', `Session +${sess.id} activated via ID`, 'activation');

    if (wantsJson(req)) {
      return res.json({ ok: true, state: 'online', number: sess.id, token: fresh.token });
    }
    res.send(
      renderPage(
        config.botName,
        restoreBody({
          number: sess.id,
          token: fresh.token,
          online: false,
          done: 'Bot started and online!',
          busy: 'Starting your bot…',
        })
      )
    );
  } catch (err: any) {
    if (!res.headersSent) {
      if (wantsJson(req)) return res.status(500).json({ error: err.message });
      res.status(500).send(renderPage(config.botName, notice(`Could not start bot: ${esc(err.message)}`)));
    }
  }
});

// Restore from string code
async function handleRestoreFromCode(req: express.Request, res: express.Response, code: string) {
  try {
    let id: string, json: any;
    try {
      ({ id, json } = decodeCode(baileys, code));
    } catch (err: any) {
      if (wantsJson(req)) return res.status(400).json({ error: err.message });
      return res.status(400).send(renderPage(config.botName, notice(`❌ ${esc(err.message)}`)));
    }

    const existing = sessions.get(id);
    if (existing?.isOnline) {
      if (wantsJson(req)) return res.json({ ok: true, state: 'online', message: 'Already online.' });
      return res.send(renderPage(config.botName, notice('✅ Number already online.')));
    }

    await seedCreds(id, json, config.sessionDir || 'auth_info');
    const sess = await freshSession(id);
    sess.token = crypto.randomBytes(16).toString('hex');

    for (let i = 0; i < 30 && !sess.isOnline && sess.gen === sessions.get(id)?.gen; i++) {
      await sleep(500);
    }

    if (wantsJson(req)) {
      return res.json({ ok: true, online: sess.isOnline, number: id, token: sess.token });
    }
    res.send(renderPage(config.botName, restoreBody({ number: id, token: sess.token, online: sess.isOnline })));
  } catch (err: any) {
    if (!res.headersSent) {
      if (wantsJson(req)) return res.status(500).json({ error: err.message });
      res.status(500).send(renderPage(config.botName, notice(`Could not restore: ${esc(err.message)}`)));
    }
  }
}

app.post('/restore', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (tooManyFails(ip)) {
    if (wantsJson(req)) return res.status(429).json({ error: 'Too many tries.' });
    return res.status(429).send(renderPage(config.botName, notice('Too many wrong keys.', false)));
  }
  const key = req.body?.key || req.query?.key;
  if (!PAIR_KEY || key !== PAIR_KEY) {
    recordFail(ip);
    if (wantsJson(req)) return res.status(403).json({ error: 'Wrong pair key.' });
    return res.status(403).send(renderPage(config.botName, notice('❌ Wrong pair key.')));
  }
  return handleRestoreFromCode(req, res, req.body?.code);
});

// Restore endpoint for cross-bot migration
app.get('/restore/:id', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const wanted = String(req.params.id || '').trim().toUpperCase();
  const sess =
    wanted.length >= 14
      ? [...sessions.values()].find((s) => getSettings(s.id).sessionCode === wanted)
      : null;
  const creds = sess?.sock?.authState?.creds;

  if (!sess || !creds?.registered) {
    return res.status(404).json({ error: 'Unknown or already used session ID.' });
  }

  if (req.query.info === '1') return res.json({ ok: true, number: sess.id });

  if (req.query.move !== '1') {
    return res.status(400).json({ error: 'Restoring moves the session. Add ?move=1 to confirm.' });
  }

  res.type('application/json').send(JSON.stringify(creds, baileys.BufferJSON.replacer));
  res.once('finish', () => {
    releaseSession(sess).catch(() => {});
  });
});

// ---------- Admin Management Endpoints ----------

app.post('/admin/login', (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (tooManyFails(ip)) {
    if (wantsJson(req)) return res.status(429).json({ error: 'Too many attempts.' });
    return res.status(429).send(loginPage(config.botName, 'Too many wrong keys. Try again later.'));
  }

  const key = req.body?.key;
  if (!safeEqual(key ?? '', ADMIN_KEY)) {
    recordFail(ip);
    if (wantsJson(req)) return res.status(403).json({ error: 'Incorrect admin key.' });
    return res.status(403).send(loginPage(config.botName, 'Wrong key.'));
  }

  res.setHeader(
    'Set-Cookie',
    `admin=${adminToken}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800${req.secure ? '; Secure' : ''}`
  );

  addLog('success', 'Admin session logged in successfully', 'auth');

  if (wantsJson(req)) {
    return res.json({ ok: true, token: adminToken });
  }
  res.redirect(303, '/admin');
});

app.post('/admin/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'admin=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
  if (wantsJson(req)) return res.json({ ok: true });
  res.redirect(303, '/admin');
});

app.get('/admin/check', (req, res) => {
  res.json({ authenticated: isAdmin(req) });
});

app.get('/admin/data', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });

  const list = [...sessions.values()]
    .map((s) => ({
      id: s.id,
      name: s.sock?.user?.name || null,
      online: !!s.isOnline,
      linked: !!s.sock?.authState?.creds?.registered || !!s.pending,
      pending: !!s.pending,
      since: s.onlineSince || null,
      code: getSettings(s.id).sessionCode || null,
      settings: getSettings(s.id),
    }))
    .sort((a, b) => Number(b.online) - Number(a.online) || a.id.localeCompare(b.id));

  const mem = process.memoryUsage();
  const sys = {
    uptime: process.uptime(),
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    cpuUsage: os.loadavg()[0] || 0,
    memory: {
      rssMb: Math.round(mem.rss / 1024 / 1024),
      heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
    },
  };

  res.json({
    now: Date.now(),
    sessions: list,
    users: await loadUsers(),
    system: sys,
    antiban: getAntibanStats(),
    settings: getSettings('main'),
  });
});

app.post('/admin/disconnect', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const id = String(req.body?.id || '');
  const sess = sessions.get(id);
  if (!sess) return res.status(404).json({ error: 'Session not found.' });

  try {
    await removeSession(sess);
    addLog('info', `Session +${id} removed by administrator`, 'admin');
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: `Could not disconnect: ${err.message}` });
  }
});

app.post('/admin/reconnect', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const id = String(req.body?.id || '');
  try {
    if (id && id !== 'all') {
      const sess = sessions.get(id);
      if (sess) {
        await freshSession(id);
        addLog('info', `Session +${id} soft-restarted by admin`, 'admin');
      }
    } else {
      for (const sessId of sessions.keys()) {
        freshSession(sessId).catch(() => {});
      }
      addLog('info', 'All sessions soft-restarted by admin', 'admin');
    }
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/settings', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const { sessionId = 'main', settings: patch } = req.body;
  if (!patch || typeof patch !== 'object') {
    return res.status(400).json({ error: 'Invalid settings payload.' });
  }

  try {
    const updated = await updateSettings(patch, sessionId);
    addLog('info', `Admin updated settings for session: ${sessionId}`, 'admin');
    res.json({ ok: true, settings: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/commands/toggle', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const { command, disabled, sessionId = 'main' } = req.body;
  if (!command) return res.status(400).json({ error: 'Command name required.' });

  try {
    const current = getSettings(sessionId);
    const set = new Set<string>(current.disabledCommands || []);
    if (disabled) set.add(command.toLowerCase());
    else set.delete(command.toLowerCase());

    const updated = await updateSettings({ disabledCommands: [...set] }, sessionId);
    addLog('info', `Command [${command}] set to ${disabled ? 'DISABLED' : 'ENABLED'}`, 'admin');
    res.json({ ok: true, disabledCommands: updated.disabledCommands });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/users/ban', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const { jid, sessionId = 'main' } = req.body;
  if (!jid) return res.status(400).json({ error: 'User JID required.' });

  try {
    const current = getSettings(sessionId);
    const set = new Set<string>(current.bannedUsers || []);
    set.add(jid);
    const updated = await updateSettings({ bannedUsers: [...set] }, sessionId);
    addLog('warn', `User ${jid} banned by admin`, 'admin');
    res.json({ ok: true, bannedUsers: updated.bannedUsers });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/users/unban', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const { jid, sessionId = 'main' } = req.body;
  if (!jid) return res.status(400).json({ error: 'User JID required.' });

  try {
    const current = getSettings(sessionId);
    const set = new Set<string>(current.bannedUsers || []);
    set.delete(jid);
    const updated = await updateSettings({ bannedUsers: [...set] }, sessionId);
    addLog('info', `User ${jid} unbanned by admin`, 'admin');
    res.json({ ok: true, bannedUsers: updated.bannedUsers });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/admin/logs', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const level = req.query.level as string;
  let filtered = [...systemLogs].reverse();
  if (level && ['info', 'warn', 'error', 'success'].includes(level)) {
    filtered = filtered.filter((l) => l.level === level);
  }
  res.json({ logs: filtered.slice(0, 100) });
});

app.post('/admin/antiban', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const patch = req.body;
  const next = updateAntibanConfig(patch);
  addLog('info', 'Antiban parameters updated by admin', 'admin');
  res.json({ ok: true, config: next });
});

app.get('/admin/system', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'login required' });
  const mem = process.memoryUsage();
  res.json({
    uptime: process.uptime(),
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    loadAvg: os.loadavg(),
    memory: {
      rss: mem.rss,
      heapUsed: mem.heapUsed,
      heapTotal: mem.heapTotal,
    },
    env: {
      supabase: !!supabase,
      timezone: process.env.TIMEZONE || 'UTC',
      maxSessions: MAX_SESSIONS,
      pairKeyConfigured: !!process.env.PAIR_KEY,
      adminKeyConfigured: !!process.env.ADMIN_KEY,
    },
  });
});

// Admin page fallback
app.get('/admin', (req, res, next) => {
  if (!isAdmin(req)) {
    if (req.headers.accept?.includes('text/html')) {
      // Let SPA handle or return login page
      return next();
    }
    return res.status(401).json({ error: 'login required' });
  }
  next();
});

// ---------- Full-Stack Vite Mounting ----------
const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

if (!isProd) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distDir = path.resolve(__dirname, 'dist');
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Vipper MD server running on http://0.0.0.0:${PORT}`);
  addLog('success', `HTTP server listening on port ${PORT}`, 'server');
});

// ---------- Reconnect Stored Sessions on Boot ----------
const saved = await listSavedSessions();
console.log(`Found ${saved.length} saved session(s): ${saved.join(', ') || 'none'}`);
for (const id of saved) {
  await loadSettings(config, id);
  if (getSettings(id).pendingActivation) {
    sessions.set(id, {
      id,
      sock: null,
      auth: null,
      isOnline: false,
      canPair: false,
      gen: 0,
      timer: null,
      pending: true,
    });
    continue;
  }
  startSession(id).catch((err: any) => {
    console.error(`[${id}] startup reconnect failed:`, err.message);
  });
  await sleep(1000);
}
