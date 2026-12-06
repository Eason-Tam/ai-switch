/*
 * ai-switch: one script tag that lets a page made for Claude on claude.ai use DeepSeek, Grok or another AI anywhere else.
 *
 *   <script src="ai-switch.js"></script>      ← before the page's own scripts
 *
 * On claude.ai, where the real `window.claude` exists, it does nothing. Anywhere else it puts a stand-in `window.claude`
 * in place, whose `use('sample')` and `complete()` send the page's questions to the AI the user picked in the small "AI"
 * button's panel. Other capabilities (db, user, downloads…) answer `not_granted`, so pages fall back as they would when
 * a viewer declines them.
 *
 * Optional attributes on the script tag: data-corner="bottom-left" (or top-right, top-left; default bottom-right) and
 * data-lang="zh" or "en" (default: the browser's language).
 */
import { activeTarget } from './config';
import { Panel, type Corner } from './panel';
import { PROVIDERS, fail, makeSample, type AskOptions, type Prompt, type Sample } from './providers';
import { pickLang } from './strings';

export interface Installed {
  /** The AI that will answer: its name, or '' when none is set up. */
  name(): string;
  /** Opens the panel, e.g. from the page's own settings. */
  open(): void;
}

type Win = Window & { claude?: unknown; aiSwitch?: Installed };

const CORNERS: Corner[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];

/** Puts the stand-in in place, unless the real claude.ai one is there. Returns what it installed, or null. */
export function install(win: Win = window as Win, script: HTMLOrSVGScriptElement | null = document.currentScript): Installed | null {
  if (win.claude) return null;   // on claude.ai: leave the real Claude alone

  const data = (script && 'dataset' in script ? script.dataset : {}) as DOMStringMap;
  const corner = CORNERS.includes(data.corner as Corner) ? (data.corner as Corner) : 'bottom-right';
  let panel: Panel | null = null;
  const showPanel = (needed = false) => {
    if (!panel) panel = new Panel({ lang: pickLang(data.lang), corner });
    panel.open(needed);
  };

  // The sample is looked up again on every question, so a change in the panel takes effect without reloading the page.
  let made: { sig: string; sample: Sample } | null = null;
  function current(): Sample {
    const active = activeTarget();
    if (!active) { showPanel(true); throw fail('not_configured', 'No AI is set up for this page yet.'); }
    const sig = JSON.stringify(active);
    if (!made || made.sig !== sig) made = { sig, sample: makeSample(active.target) };
    return made.sample;
  }
  const sample = (async (prompt: Prompt, options?: AskOptions) => current()(prompt, options)) as Sample;
  sample.json = async (prompt, options) => current().json(prompt, options);

  win.claude = {
    async use(name: string) {
      if (name === 'sample') return sample;
      throw fail('not_granted', '"' + name + '" is only available on claude.ai.');
    },
    async complete(prompt: Prompt) { return (await sample(prompt)).text; },
  };

  const installed: Installed = {
    name() { const a = activeTarget(); return !a ? '' : a.id === 'custom' ? new URL(a.target.url).hostname : PROVIDERS[a.id].name; },
    open() { showPanel(); },
  };
  win.aiSwitch = installed;

  const mount = () => { if (!panel) panel = new Panel({ lang: pickLang(data.lang), corner }); };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount, { once: true });
  return installed;
}
