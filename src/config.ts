/*
 * The user's choice of AI, their keys and models, kept in this browser only (localStorage). A key is never written
 * into the page, sent anywhere except to the AI it belongs to, or shared with other browsers.
 */
import { PROVIDERS, type ProviderId, type Target, isProvider } from './providers';

export interface Config {
  /** '' means none chosen yet. */
  provider: ProviderId | '';
  keys: Partial<Record<ProviderId, string>>;
  models: Partial<Record<ProviderId, string>>;
  /** The chat completions address for 'custom'. */
  customUrl: string;
}

export const STORAGE_KEY = 'ai-switch';
export const emptyConfig = (): Config => ({ provider: '', keys: {}, models: {}, customUrl: '' });

function cleanMap(o: unknown): Partial<Record<ProviderId, string>> {
  const out: Partial<Record<ProviderId, string>> = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (isProvider(k) && typeof v === 'string') out[k] = v.trim();
  return out;
}

export function loadConfig(): Config {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        provider: isProvider(raw.provider) ? raw.provider : '',
        keys: cleanMap(raw.keys),
        models: cleanMap(raw.models),
        customUrl: typeof raw.customUrl === 'string' ? raw.customUrl.trim() : '',
      };
    }
  } catch { /* unreadable or blocked: start from nothing */ }
  return emptyConfig();
}

export function saveConfig(cfg: Config): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch { /* storage full or blocked: lasts until reload */ }
}

/** A chat completions address the browser may send a key to: https only, except on this computer. */
export function safeUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname));
  } catch { return false; }
}

/** Where and how to ask `p` with what the user has entered, or null with the reason something is missing. */
export function targetFor(cfg: Config, p: ProviderId): { target: Target } | { missing: 'key' | 'url' | 'model' } {
  const key = cfg.keys[p] || '';
  const provider = PROVIDERS[p];
  const url = p === 'custom' ? cfg.customUrl : provider.url;
  const model = cfg.models[p] || provider.model;
  if (p === 'custom' && !safeUrl(url)) return { missing: 'url' };
  if (!model) return { missing: 'model' };
  if (!key) return { missing: 'key' };
  return { target: { url, key, model, extra: provider.extra } };
}

/** The chosen AI, when it has everything it needs. */
export function activeTarget(cfg: Config = loadConfig()): { id: ProviderId; target: Target } | null {
  if (!cfg.provider) return null;
  const t = targetFor(cfg, cfg.provider);
  return 'target' in t ? { id: cfg.provider, target: t.target } : null;
}
