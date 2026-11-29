import { AsyncLocalStorage } from 'async_hooks';
import fs from 'fs';
import path from 'path';
import { supabase } from './db.js';

// Settings are kept per linked number in Supabase (or local fallback file).
// Default session is "main".
const TABLE = 'auth_state';
const rowId = (id) => `settings:${id}`;
const LOCAL_SETTINGS_FILE = path.resolve(process.cwd(), 'auth_info', 'settings_store.json');

const defaults = {
  mode: 'public',
  prefix: null,
  botName: null,
  timezone: null,
  channelInvite: null,
  sleeping: false,
  autoread: false,
  autotyping: false,
  autorecording: false,
  autoreact: false,
  autostatus: false,
  autosavestatus: false,
  autolikestatus: false,
  statusEmoji: '❤️',
  ghost: false,
  welcomed: false,
  lastOnlineAt: null,
  antidelete: false,
  antiedit: false,
  disabledCommands: [],
  bannedUsers: [],
};

const all = new Map(); // sessionId -> settings object
const als = new AsyncLocalStorage();

export const runWithSession = (id, fn) => als.run(id, fn);
const keyFor = (id) => id || als.getStore() || 'main';

// Helper to save local JSON backup when Supabase is not available
function saveLocalSettings(key, data) {
  try {
    const dir = path.dirname(LOCAL_SETTINGS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    let store = {};
    if (fs.existsSync(LOCAL_SETTINGS_FILE)) {
      store = JSON.parse(fs.readFileSync(LOCAL_SETTINGS_FILE, 'utf8') || '{}');
    }
    store[key] = data;
    fs.writeFileSync(LOCAL_SETTINGS_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (e) {
    console.error(`[settings:${key}] local file save error:`, e.message);
  }
}

function loadLocalSettings(key) {
  try {
    if (fs.existsSync(LOCAL_SETTINGS_FILE)) {
      const store = JSON.parse(fs.readFileSync(LOCAL_SETTINGS_FILE, 'utf8') || '{}');
      return store[key] || null;
    }
  } catch (e) {
    console.error(`[settings:${key}] local file load error:`, e.message);
  }
  return null;
}

export function getSettings(id) {
  const key = keyFor(id);
  if (!all.has(key)) all.set(key, { ...defaults });
  return all.get(key);
}

export async function loadSettings(config, id) {
  const key = keyFor(id);
  let loaded = { ...defaults };

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from(TABLE)
        .select('data')
        .eq('id', rowId(key))
        .maybeSingle();
      if (error) console.error(`[settings:${key}] load error:`, error.message);
      else if (data?.data) loaded = { ...defaults, ...JSON.parse(data.data) };
    } catch (err) {
      console.error(`[settings:${key}] load failed:`, err.message);
    }
  } else {
    const local = loadLocalSettings(key);
    if (local) loaded = { ...defaults, ...local };
  }

  all.set(key, loaded);
  console.log(
    `[settings:${key}] mode=${loaded.mode} prefix="${loaded.prefix || config?.prefix || '!'}" sleeping=${loaded.sleeping}`
  );
  return loaded;
}

export async function updateSettings(patch, id) {
  const key = keyFor(id);
  const next = { ...getSettings(key), ...patch };
  all.set(key, next);

  if (supabase) {
    try {
      const { error } = await supabase
        .from(TABLE)
        .upsert({ id: rowId(key), data: JSON.stringify(next) }, { onConflict: 'id' });
      if (error) console.error(`[settings:${key}] save error:`, error.message);
    } catch (err) {
      console.error(`[settings:${key}] save failed:`, err.message);
    }
  } else {
    saveLocalSettings(key, next);
  }
  return next;
}

// Should this message's command be handled right now?
export function allowed(cmdName, isOwner, id, sender = '') {
  const s = getSettings(id);
  if (s.sleeping && !(isOwner && cmdName === 'sleepbot')) return false;
  if (s.mode === 'private' && !isOwner) return false;

  // Check if user is banned
  if (!isOwner && sender && Array.isArray(s.bannedUsers)) {
    const normalizedSender = String(sender).split('@')[0].split(':')[0];
    const isBanned = s.bannedUsers.some((u) => {
      const b = String(u).split('@')[0].split(':')[0];
      return b === normalizedSender;
    });
    if (isBanned) return false;
  }

  // Check if command is disabled by admin
  if (Array.isArray(s.disabledCommands) && s.disabledCommands.includes(cmdName.toLowerCase())) {
    return false;
  }

  return true;
}

// Which prefix did the message start with? The owner can always use "!prefix"
// to fix things if they forget a custom prefix.
export function matchPrefix(body, isOwner, prefix) {
  if (body.startsWith(prefix)) return prefix;
  if (isOwner && /^!prefix(\s|$)/i.test(body)) return '!';
  return null;
}
