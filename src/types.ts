export interface PublicInfo {
  botName: string;
  defaultPrefix: string;
  timezone: string;
  onlineCount: number;
  linkedCount: number;
  pairKey: string;
  maxSessions: number;
  commandsCount: number;
}

export interface BotCommand {
  name: string;
  category: string;
  description: string;
  aliases: string[];
  owner: boolean;
  group: boolean;
  admin: boolean;
  file?: string;
  disabled?: boolean;
}

export interface SessionData {
  id: string;
  name: string | null;
  online: boolean;
  linked: boolean;
  pending: boolean;
  since: number | null;
  code: string | null;
  settings?: any;
}

export interface UserRecord {
  jid: string;
  name: string | null;
  last_seen: string | null;
}

export interface SystemStats {
  uptime: number;
  nodeVersion: string;
  platform: string;
  arch: string;
  cpuUsage: number;
  memory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
  };
}

export interface AntibanStats {
  totalQueued: number;
  totalDay: number;
  totalHour: number;
  totalMinute: number;
  config: {
    gapMin: number;
    gapMax: number;
    bulkMin: number;
    bulkMax: number;
    perMinute: number;
    perHour: number;
    perDay: number;
    maxQueue: number;
    typing: boolean;
  };
}

export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  source?: string;
  details?: any;
}

export interface BotSettings {
  botName?: string | null;
  prefix?: string | null;
  timezone?: string | null;
  channelInvite?: string | null;
  mode: 'public' | 'private';
  sleeping: boolean;
  autoread: boolean;
  autotyping: boolean;
  autorecording: boolean;
  autoreact: boolean;
  autostatus: boolean;
  autosavestatus: boolean;
  autolikestatus: boolean;
  statusEmoji: string;
  ghost: boolean;
  antidelete: boolean;
  antiedit: boolean;
  disabledCommands?: string[];
  bannedUsers?: string[];
  [key: string]: any;
}
