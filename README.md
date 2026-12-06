# ai-switch

One script tag that lets a page made for Claude on claude.ai use **DeepSeek, Grok or another AI** anywhere else, with the user's own API key. The page's code doesn't change.

```html
<script src="ai-switch.js"></script>   <!-- before the page's own scripts -->
```

**Download:** [ai-switch.js](https://github.com/Eason-Tam/ai-switch/releases/latest/download/ai-switch.js) from the latest release, and put it next to the page.

- **On claude.ai** it does nothing, and Claude answers as before.
- **Anywhere else** it provides a stand-in `window.claude`:
  - `claude.use('sample')`, `sample.json(...)` and `claude.complete(prompt)` send the page's questions to the AI the user chose.
  - Other capabilities (`db`, `user`, `downloads`, …) answer `not_granted`, so the page falls back the way it does when a viewer declines them.
- **A small "AI" button** in a corner opens a panel. There the user chooses DeepSeek, Grok or another OpenAI-compatible service, pastes a key and presses **Test**. The panel says what to fix if something is wrong.
- **The key stays in that browser** (localStorage, `ai-switch`). It is sent only to the AI it belongs to.

Optional attributes on the script tag:
- `data-corner="bottom-left"` (also `top-right`, `top-left`; the default is `bottom-right`)
- `data-lang="zh"` or `"en"` (the default is the browser's language)

The page can also call `window.aiSwitch.open()` to open the panel from its own settings, and `window.aiSwitch.name()` to show which AI answers.

**For classmates adding it to their app:** see [GUIDE.md](GUIDE.md). [examples/hello.html](examples/hello.html) is a small page written the way a claude.ai artifact asks Claude, with the one line added.

## Commands

```bash
npm install          # once
npm test             # tests (vitest)
npm run build        # dist/ai-switch.js, the file pages load
```

### Trying it on 词汇本

```bash
npm run try-vocab    # 词汇本's claude.ai page + this script, in try/vocab/ (and the example in try/vocab/hello/)
npx vite try/vocab --port 5190
```

Then open http://localhost:5190 for 词汇本, or http://localhost:5190/hello/ for the example.

Run `npm run artifact` in the 词汇本 project first. If 词汇本 isn't next to this folder, pass its folder: `npm run try-vocab -- /path/to/it`.
