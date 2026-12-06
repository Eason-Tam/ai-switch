/*
 * Asking DeepSeek, Grok or any OpenAI-compatible service the way a claude.ai page asks Claude.
 *
 * On claude.ai a page gets answers through its `sample` capability: `sample(prompt, { signal, onText })` gives
 * `{ text }`, and `sample.json(prompt, options)` gives the answer read as JSON. Failures are objects with a `code`.
 * makeSample builds the same calls on a chat completions API, so the page's code doesn't change.
 */

export type ProviderId = 'deepseek' | 'grok' | 'custom';

export interface Provider {
  name: string;
  /** The chat completions address. Empty for 'custom', where the user gives it. */
  url: string;
  /** The model used when the user leaves the model box empty. Empty for 'custom'. */
  model: string;
  /** Where the user makes a key. */
  keyPage: string;
  /** Extra fields for every request. */
  extra: Record<string, unknown>;
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  deepseek: {
    name: 'DeepSeek',
    url: 'https://api.deepseek.com/chat/completions',
    model: 'deepseek-flash',
    keyPage: 'https://platform.deepseek.com/api_keys',
    // Thinking is on by default and makes short answers take many seconds.
    extra: { thinking: { type: 'disabled' }, max_tokens: 8192 },
  },
  grok: {
    name: 'Grok',
    url: 'https://api.x.ai/v1/chat/completions',
    model: 'grok-4.3',
    keyPage: 'https://console.x.ai/team/default/api-keys',
    extra: {},
  },
  custom: { name: 'Other AI', url: '', model: '', keyPage: '', extra: {} },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];
export const isProvider = (v: unknown): v is ProviderId => typeof v === 'string' && v in PROVIDERS;

/** What went wrong, by a `code` that claude.ai pages already handle (plus bad_key, no_balance, network, bad_request). */
export interface AIError { code: string; detail?: string }
export const fail = (code: string, detail = ''): AIError => ({ code, detail });
export const isAIError = (e: unknown): e is AIError => !!e && typeof e === 'object' && typeof (e as AIError).code === 'string';

function statusCode(status: number): string {
  if (status === 401 || status === 403) return 'bad_key';
  if (status === 402) return 'no_balance';
  if (status === 429) return 'rate_limited';
  if (status === 413) return 'prompt_too_large';
  if (status === 400 || status === 404 || status === 422) return 'bad_request';
  if (status >= 500) return 'upstream_error';
  return 'http_' + status;
}

/** The provider's own words about a failed request, if it gave any. */
async function errorDetail(res: Response): Promise<string> {
  try {
    const text = await res.text();
    try {
      const body = JSON.parse(text);
      const msg = body && (typeof body.error === 'string' ? body.error : body.error && body.error.message);
      return String(msg || text).slice(0, 300);
    } catch { return text.slice(0, 300); }
  } catch { return ''; }
}

/** The JSON in an answer, allowing for a ```json fence or a sentence around it. undefined when there is none. */
export function readJSON(text: string): unknown {
  const bare = text.trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(bare); } catch { /* look for the object or list inside */ }
  const starts = [bare.indexOf('{'), bare.indexOf('[')].filter(i => i >= 0);
  if (!starts.length) return undefined;
  const from = Math.min(...starts), close = bare[from] === '{' ? '}' : ']', to = bare.lastIndexOf(close);
  if (to <= from) return undefined;
  try { return JSON.parse(bare.slice(from, to + 1)); } catch { return undefined; }
}

export interface Message { role: string; content: string }
/** A question: plain text, or a list of chat messages. */
export type Prompt = string | Message[];

export interface AskOptions {
  signal?: AbortSignal;
  /** Accepted for claude.ai pages ('quick', 'default'); every tier uses the one model chosen. */
  modelTier?: string;
  /** false: ask again even if this exact question was answered before (sample.json only). */
  cache?: boolean;
  /** Called with everything written so far, while the answer is still coming. */
  onText?: (sofar: { text: string }) => void;
}

export interface Sample {
  (prompt: Prompt, options?: AskOptions): Promise<{ text: string }>;
  json(prompt: Prompt, options?: AskOptions): Promise<unknown>;
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Everything needed to ask one AI. */
export interface Target { url: string; key: string; model: string; extra: Record<string, unknown> }

const isAbort = (e: unknown) => !!e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError';

function toMessages(prompt: Prompt): Message[] {
  if (typeof prompt === 'string') return [{ role: 'user', content: prompt }];
  if (Array.isArray(prompt)) return prompt.map(m => ({ role: String(m.role), content: String(m.content) }));
  throw fail('bad_request', 'The question must be text or a list of messages.');
}

/** Reads a streamed answer (server-sent events), passing on the text as it grows. */
async function readStream(body: ReadableStream<Uint8Array>, onText: (sofar: { text: string }) => void): Promise<string> {
  const reader = body.getReader(), decoder = new TextDecoder();
  let buffer = '', text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim().startsWith('data:')) continue;
      const data = line.trim().replace(/^data:\s*/, '');
      if (data === '[DONE]') continue;
      try {
        const piece = JSON.parse(data)?.choices?.[0]?.delta?.content;
        if (typeof piece === 'string' && piece) { text += piece; onText({ text }); }
      } catch { /* a keep-alive or partial line: skip it */ }
    }
  }
  return text;
}

/** `sample` and `sample.json`, as on claude.ai, asking `target`. */
export function makeSample(target: Target, doFetch: Fetch = (u, i) => fetch(u, i)): Sample {
  const answered = new Map<string, unknown>();

  async function ask(prompt: Prompt, options: AskOptions = {}): Promise<{ text: string }> {
    const stream = !!options.onText;
    const body = { model: target.model, messages: toMessages(prompt), ...target.extra, stream };
    let res: Response;
    try {
      res = await doFetch(target.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + target.key },
        body: JSON.stringify(body),
        signal: options.signal,
      });
    } catch (e) { throw fail(isAbort(e) ? 'cancelled' : 'network'); }
    if (!res.ok) throw fail(statusCode(res.status), await errorDetail(res));
    let text = '';
    try {
      if (stream && res.body) text = await readStream(res.body, options.onText!);
      else {
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content;
        text = typeof content === 'string' ? content : '';
      }
    } catch (e) { throw fail(isAbort(e) ? 'cancelled' : 'upstream_error'); }
    if (!text.trim()) throw fail('empty_completion');
    return { text };
  }

  const sample = ((prompt: Prompt, options?: AskOptions) => ask(prompt, options)) as Sample;
  sample.json = async (prompt, options = {}) => {
    const keep = options.cache !== false, id = JSON.stringify(prompt);
    if (keep && answered.has(id)) return answered.get(id);
    const { text } = await ask(prompt, { ...options, onText: undefined });
    const value = readJSON(text);
    if (value === undefined) throw fail('invalid_json');
    if (keep) answered.set(id, value);
    return value;
  };
  return sample;
}
