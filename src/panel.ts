/*
 * The small "AI" button in a corner of the page and the panel it opens: choose the AI, paste a key, test it.
 * Everything lives in a shadow root, so the page's styles and ours never affect each other.
 */
import { activeTarget, loadConfig, saveConfig, targetFor, type Config } from './config';
import { PROVIDERS, PROVIDER_IDS, isAIError, makeSample, type Fetch, type ProviderId } from './providers';
import { WORDS, fill, type Lang, type Words } from './strings';

export type Corner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface PanelOptions { lang: Lang; corner: Corner; fetch?: Fetch }

const CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
.fab { position: fixed; z-index: 2147483646; width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--line);
  background: var(--bg); color: var(--fg); font-size: 13px; font-weight: 700; cursor: pointer; box-shadow: 0 2px 10px rgba(0,0,0,.18); opacity: .85; }
.fab:hover, .fab:focus-visible { opacity: 1; }
.fab .dot { position: absolute; top: 4px; right: 4px; width: 9px; height: 9px; border-radius: 50%; background: var(--muted); border: 2px solid var(--bg); }
.fab.on .dot { background: var(--ok); }
.bottom-right { right: 16px; bottom: 16px; } .bottom-left { left: 16px; bottom: 16px; }
.top-right { right: 16px; top: 16px; } .top-left { left: 16px; top: 16px; }
.back { position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.35); display: flex; align-items: center; justify-content: center; padding: 16px; }
.card { background: var(--bg); color: var(--fg); width: 100%; max-width: 420px; max-height: 100%; overflow: auto; border-radius: 14px; padding: 20px; box-shadow: 0 10px 40px rgba(0,0,0,.3); font-size: 15px; line-height: 1.45; }
h2 { margin: 0 0 6px; font-size: 18px; }
p { margin: 0 0 12px; }
.muted { color: var(--muted); font-size: 13px; }
.need { background: var(--warnbg); border-radius: 8px; padding: 8px 10px; }
label { display: block; font-weight: 600; margin: 14px 0 4px; font-size: 14px; }
.seg { display: flex; gap: 6px; flex-wrap: wrap; }
.seg button { flex: 1; min-height: 40px; border: 1px solid var(--line); background: transparent; color: var(--fg); border-radius: 8px; font-size: 14px; cursor: pointer; }
.seg button[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: #fff; }
input { width: 100%; min-height: 40px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--field); color: var(--fg); font-size: 15px; }
a { color: var(--accent); }
.hint { margin-top: 4px; }
.row { display: flex; gap: 8px; align-items: center; margin-top: 18px; flex-wrap: wrap; }
.row button { min-height: 40px; padding: 0 16px; border-radius: 8px; border: 1px solid var(--line); background: transparent; color: var(--fg); font-size: 14px; cursor: pointer; }
.row .main { background: var(--accent); border-color: var(--accent); color: #fff; }
.row .end { margin-left: auto; }
.status { margin-top: 10px; min-height: 1.4em; }
.status.ok { color: var(--ok); } .status.err { color: var(--ng); }
.detail { display: block; margin-top: 2px; color: var(--muted); font-size: 12px; word-break: break-word; }
.link { background: none; border: 0; padding: 0; color: var(--muted); text-decoration: underline; font-size: 13px; cursor: pointer; margin-top: 8px; }
.host { --bg: #fff; --fg: #1d1d1f; --muted: #6e6e73; --line: #d2d2d7; --field: #fff; --accent: #2f6fe4; --ok: #1a8a3a; --ng: #c62828; --warnbg: #fff4d6; }
@media (prefers-color-scheme: dark) {
  .host { --bg: #1f1f22; --fg: #f2f2f4; --muted: #a1a1a8; --line: #3a3a40; --field: #2a2a2e; --accent: #5b8cff; --ok: #4cc26a; --ng: #ff6b6b; --warnbg: #3d3417; }
}
`;

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export class Panel {
  private root: ShadowRoot;
  private wrap: HTMLElement;
  private fab: HTMLButtonElement;
  private words: Words;
  private status: { kind: '' | 'ok' | 'err' | 'busy'; text: string; detail?: string } = { kind: '', text: '' };
  private needed = false;
  private testing: AbortController | null = null;
  private lastFocus: Element | null = null;

  constructor(private opts: PanelOptions) {
    this.words = WORDS[opts.lang];
    const host = document.createElement('ai-switch');
    this.root = host.attachShadow({ mode: 'open' });
    this.root.innerHTML = '<style>' + CSS + '</style><div class="host"></div>';
    this.wrap = this.root.querySelector('.host')!;
    this.fab = document.createElement('button');
    this.fab.className = 'fab ' + opts.corner;
    this.fab.type = 'button';
    this.fab.title = this.words.button;
    this.fab.setAttribute('aria-label', this.words.button);
    this.fab.innerHTML = 'AI<span class="dot"></span>';
    this.fab.addEventListener('click', () => this.open());
    this.wrap.appendChild(this.fab);
    document.body.appendChild(host);
    this.refreshFab();
  }

  get isOpen() { return !!this.wrap.querySelector('.back'); }

  /** Opens the panel. `needed`: the page just asked for an AI and none was ready. */
  open(needed = false) {
    this.needed = needed || this.needed;
    if (!this.isOpen) this.lastFocus = document.activeElement;
    this.status = { kind: '', text: '' };
    this.render();
    (this.wrap.querySelector<HTMLElement>('.seg button[aria-pressed="true"]') || this.wrap.querySelector<HTMLElement>('.seg button'))?.focus();
  }

  close() {
    this.testing?.abort();
    this.wrap.querySelector('.back')?.remove();
    this.needed = false;
    this.refreshFab();
    if (this.lastFocus instanceof HTMLElement) this.lastFocus.focus();
  }

  private refreshFab() {
    this.fab.classList.toggle('on', !!activeTarget());
  }

  private render() {
    const w = this.words, cfg = loadConfig(), p = cfg.provider;
    let h = '<div class="back"><div class="card" role="dialog" aria-modal="true" aria-labelledby="ais-title">';
    h += '<h2 id="ais-title">' + esc(w.title) + '</h2>';
    h += '<p class="muted">' + esc(w.intro) + '</p>';
    if (this.needed && !activeTarget(cfg)) h += '<p class="need">' + esc(w.needed) + '</p>';
    h += '<label id="ais-which">' + esc(w.which) + '</label><div class="seg" role="group" aria-labelledby="ais-which">';
    for (const id of PROVIDER_IDS) {
      const name = id === 'custom' ? (this.opts.lang === 'zh' ? '其他 AI' : PROVIDERS.custom.name) : PROVIDERS[id].name;
      h += '<button type="button" data-provider="' + id + '" aria-pressed="' + (p === id) + '">' + esc(name) + '</button>';
    }
    h += '</div>';
    if (p) {
      const prov = PROVIDERS[p], name = this.nameOf(p);
      if (p === 'custom') {
        h += '<label for="ais-url">' + esc(w.url) + '</label><input id="ais-url" data-field="url" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://…/v1/chat/completions">';
        h += '<div class="muted hint">' + esc(w.urlHint) + '</div>';
      }
      h += '<label for="ais-key">' + esc(w.key) + '</label><input id="ais-key" data-field="key" type="password" autocomplete="off" spellcheck="false" placeholder="' + esc(w.keyHint) + '">';
      if (prov.keyPage) h += '<div class="muted hint"><a href="' + esc(prov.keyPage) + '" target="_blank" rel="noopener noreferrer">' + esc(fill(w.getKey, { name })) + '</a></div>';
      h += '<label for="ais-model">' + esc(w.model) + '</label><input id="ais-model" data-field="model" type="text" autocomplete="off" spellcheck="false" placeholder="' + esc(prov.model) + '">';
      h += '<div class="muted hint">' + esc(prov.model ? fill(w.modelHint, { model: prov.model }) : w.modelHintCustom) + '</div>';
      h += '<div class="status" role="status" aria-live="polite"></div>';
      if (cfg.keys[p]) h += '<button type="button" class="link" data-act="forget">' + esc(w.forget) + '</button>';
    }
    h += '<div class="row">' + (p ? '<button type="button" class="main" data-act="test">' + esc(w.test) + '</button>' : '') +
      '<button type="button" class="end" data-act="done">' + esc(w.done) + '</button></div>';
    h += '</div></div>';

    this.wrap.querySelector('.back')?.remove();
    this.wrap.insertAdjacentHTML('beforeend', h);
    const back = this.wrap.querySelector('.back') as HTMLElement;
    // Values are set as properties, never written into the markup.
    const set = (field: string, value: string) => { const el = back.querySelector('[data-field="' + field + '"]') as HTMLInputElement | null; if (el) el.value = value; };
    if (p) { set('key', cfg.keys[p] || ''); set('model', cfg.models[p] || ''); set('url', cfg.customUrl); }
    this.showStatus();

    back.addEventListener('click', e => { if (e.target === back) this.close(); });
    back.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); this.close(); } });
    back.querySelectorAll<HTMLButtonElement>('[data-provider]').forEach(b => b.addEventListener('click', () => {
      const c = loadConfig(); c.provider = b.dataset.provider as ProviderId; saveConfig(c);
      this.status = { kind: '', text: '' };
      this.render(); this.refreshFab();
      this.wrap.querySelector<HTMLElement>('[data-provider="' + c.provider + '"]')?.focus();
    }));
    back.querySelectorAll<HTMLInputElement>('[data-field]').forEach(input => input.addEventListener('input', () => this.saveField(input)));
    back.querySelector('[data-act="test"]')?.addEventListener('click', () => this.test());
    back.querySelector('[data-act="done"]')?.addEventListener('click', () => this.close());
    back.querySelector('[data-act="forget"]')?.addEventListener('click', () => {
      const c = loadConfig(); if (c.provider) delete c.keys[c.provider]; saveConfig(c);
      this.status = { kind: 'ok', text: this.words.forgotten };
      this.render(); this.refreshFab();
    });
  }

  private nameOf(p: ProviderId) {
    if (p !== 'custom') return PROVIDERS[p].name;
    try { return new URL(loadConfig().customUrl).hostname; } catch { return this.opts.lang === 'zh' ? '这个 AI' : 'this AI'; }
  }

  /** Saves as the user types, without redrawing, so the cursor stays put and a click on Test still lands. */
  private saveField(input: HTMLInputElement) {
    const c = loadConfig(), p = c.provider;
    if (!p) return;
    const v = input.value.trim();
    if (input.dataset.field === 'key') { if (v) c.keys[p] = v; else delete c.keys[p]; }
    if (input.dataset.field === 'model') { if (v) c.models[p] = v; else delete c.models[p]; }
    if (input.dataset.field === 'url') c.customUrl = v;
    saveConfig(c);
    this.status = { kind: '', text: '' };
    this.showStatus();
    this.refreshFab();
  }

  private showStatus() {
    const el = this.wrap.querySelector('.status');
    if (!el) return;
    el.className = 'status' + (this.status.kind === 'ok' ? ' ok' : this.status.kind === 'err' ? ' err' : '');
    el.textContent = this.status.text;
    if (this.status.detail) {
      const d = document.createElement('span');
      d.className = 'detail'; d.setAttribute('translate', 'no'); d.textContent = this.status.detail;
      el.appendChild(d);
    }
  }

  /** Message for a failure `code`, in the panel's language. */
  explain(code: string, p: ProviderId): string {
    const w = this.words as unknown as Record<string, string>;
    return fill(w[code] || this.words.other, { name: this.nameOf(p), code });
  }

  async test() {
    const cfg: Config = loadConfig(), p = cfg.provider;
    if (!p) return;
    const t = targetFor(cfg, p);
    if (!('target' in t)) { this.status = { kind: 'err', text: this.explain('missing_' + t.missing, p) }; this.showStatus(); return; }
    this.testing?.abort();
    const ctl = this.testing = new AbortController();
    this.status = { kind: 'busy', text: fill(this.words.testing, { name: this.nameOf(p) }) };
    this.showStatus();
    try {
      await makeSample(t.target, this.opts.fetch)('Reply with only the word OK.', { signal: ctl.signal });
      this.status = { kind: 'ok', text: fill(this.words.ok, { name: this.nameOf(p) }) };
      this.needed = false;
    } catch (e) {
      if (ctl.signal.aborted) return;
      const code = isAIError(e) ? e.code : 'network';
      this.status = { kind: 'err', text: this.explain(code, p), detail: isAIError(e) ? e.detail : '' };
    }
    if (this.testing === ctl) this.testing = null;
    this.showStatus();
    this.refreshFab();
  }
}
