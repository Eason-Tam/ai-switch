import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY, safeUrl } from '../src/config';
import { install } from '../src/index';
import { makeSample, readJSON } from '../src/providers';

type Claude = { use(name: string): Promise<any>; complete(prompt: string): Promise<string> };
const win = window as unknown as { claude?: Claude; aiSwitch?: unknown };

const okReply = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
const panelRoot = () => document.querySelector('ai-switch')!.shadowRoot!;
const click = (sel: string) => (panelRoot().querySelector(sel) as HTMLElement).click();
const type = (sel: string, value: string) => {
  const input = panelRoot().querySelector(sel) as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
};
const flush = () => new Promise(r => setTimeout(r, 0));

beforeEach(() => {
  localStorage.clear();
  delete win.claude; delete win.aiSwitch;
  document.body.innerHTML = '';
});
afterEach(() => vi.unstubAllGlobals());

describe('the stand-in window.claude', () => {
  it('leaves the real Claude alone on claude.ai', () => {
    const real = { use: vi.fn() };
    win.claude = real as unknown as Claude;
    expect(install(window, null)).toBeNull();
    expect(win.claude).toBe(real);
    expect(document.querySelector('ai-switch')).toBeNull();
  });

  it('sends a claude.ai page\'s question to DeepSeek with the user\'s key', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ provider: 'deepseek', keys: { deepseek: 'sk-test' }, models: {} }));
    const fetchMock = vi.fn(async () => okReply('{"zh":"你好"}'));
    vi.stubGlobal('fetch', fetchMock);
    install(window, null);

    const sample = await win.claude!.use('sample');
    expect(await sample.json('Translate "hello"', { modelTier: 'default' })).toEqual({ zh: '你好' });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.deepseek.com/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test');
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe('deepseek-flash');
    expect(body.messages).toEqual([{ role: 'user', content: 'Translate "hello"' }]);
    expect(await win.claude!.complete('Hi')).toBe('{"zh":"你好"}');
  });

  it('opens the panel when the page asks before an AI is set up', async () => {
    install(window, null);
    const sample = await win.claude!.use('sample');
    await expect(sample('Hello')).rejects.toMatchObject({ code: 'not_configured' });
    expect(panelRoot().querySelector('.need')).not.toBeNull();
  });

  it('answers not_granted for claude.ai-only capabilities, so pages fall back', async () => {
    install(window, null);
    await expect(win.claude!.use('db')).rejects.toMatchObject({ code: 'not_granted' });
  });
});

describe('the panel', () => {
  it('lets the user choose Grok, paste a key and test it, keeping the key out of the page', async () => {
    const fetchMock = vi.fn(async () => okReply('OK'));
    vi.stubGlobal('fetch', fetchMock);
    install(window, null);
    click('.fab');
    click('[data-provider="grok"]');
    type('[data-field="key"]', 'xai-secret');
    click('[data-act="test"]');
    await flush(); await flush();

    expect(panelRoot().querySelector('.status')!.textContent).toMatch(/Grok/);
    expect(panelRoot().querySelector('.status')!.className).toContain('ok');
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toBe('https://api.x.ai/v1/chat/completions');
    expect(panelRoot().innerHTML).not.toContain('xai-secret');
    expect(document.querySelector('ai-switch')!.shadowRoot!.querySelector('.fab')!.className).toContain('on');
  });

  it('says what to fix when the key is wrong', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":{"message":"Invalid key"}}', { status: 401 })));
    install(window, null);
    click('.fab');
    click('[data-provider="deepseek"]');
    type('[data-field="key"]', 'sk-wrong');
    click('[data-act="test"]');
    await flush(); await flush();
    const status = panelRoot().querySelector('.status')!.textContent!;
    expect(status).toMatch(/key is wrong/);
    expect(status).toContain('Invalid key');
  });

  it('refuses an address that is not https for another AI', async () => {
    install(window, null);
    click('.fab');
    click('[data-provider="custom"]');
    type('[data-field="url"]', 'http://example.com/v1/chat/completions');
    type('[data-field="model"]', 'some-model');
    type('[data-field="key"]', 'k');
    click('[data-act="test"]');
    expect(panelRoot().querySelector('.status')!.textContent).toMatch(/https/);
  });
});

describe('reading answers', () => {
  it('finds JSON inside a fence or a sentence', () => {
    expect(readJSON('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(readJSON('Sure! Here it is: [1,2] Hope that helps.')).toEqual([1, 2]);
    expect(readJSON('no json here')).toBeUndefined();
  });

  it('streams text as it arrives', async () => {
    const sse = 'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"choices":[{"delta":{"content":"lo"}}]}\n\ndata: [DONE]\n\n';
    const sample = makeSample({ url: 'https://x.test/chat', key: 'k', model: 'm', extra: {} }, async () => new Response(sse));
    const seen: string[] = [];
    const { text } = await sample('Hi', { onText: s => seen.push(s.text) });
    expect(text).toBe('Hello');
    expect(seen).toEqual(['Hel', 'Hello']);
  });

  it('only sends keys over https, except to this computer', () => {
    expect(safeUrl('https://api.example.com/v1/chat/completions')).toBe(true);
    expect(safeUrl('http://localhost:11434/v1/chat/completions')).toBe(true);
    expect(safeUrl('http://example.com/v1')).toBe(false);
    expect(safeUrl('not a url')).toBe(false);
  });
});
