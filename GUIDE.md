# Use your claude.ai app with another AI

Your app was made on claude.ai, so its AI features ask Claude, and they only work on claude.ai. **ai-switch** lets the same app run anywhere else, with the AI answered by DeepSeek, Grok or another service, using the user's own API key. You add one line to your page. Your app's code and questions stay the same.

Two ways to do it:
- **By hand:** follow the steps below. Takes about five minutes.
- **With your AI assistant** (Claude Code, Cursor, …): paste the paragraph in [Let your AI do it](#let-your-ai-do-it).

## What you need

- **Your app as an HTML file.** On claude.ai, open your artifact and download it, or copy its code into a file such as `index.html`.
  - If the artifact is a React component (`.jsx` or `.tsx`) rather than an HTML page, ask your AI to turn it into one standalone HTML file first.
- **`ai-switch.js`.** Download it from https://github.com/Eason-Tam/ai-switch/releases/latest/download/ai-switch.js, or build it from this project: `npm install`, then `npm run build`, which writes `dist/ai-switch.js`.
- **An API key** from the AI your users will use, for trying it yourself. Each user enters their own.

## Steps

**1. Put `ai-switch.js` in the same folder as your HTML file.**

**2. Add one line inside `<head>`, before any other `<script>`:**

```html
<script src="ai-switch.js"></script>
```

It has to come first, because your app looks for `window.claude` when it starts.

**3. Open the page.**
- Double-clicking the file usually works.
- If your page loads other files, such as data in a `data/` folder, run a small local server in that folder instead, then open http://localhost:8000:

```bash
python3 -m http.server 8000
```

**4. Set up the AI.**
1. Tap the round **AI** button in the bottom-right corner.
2. Choose **DeepSeek**, **Grok** or **Other AI**.
3. Paste your key and press **Test**. You should see "Working: … answered."

**5. Try your app's AI feature.** It now answers with the AI you chose.

If the page asks for AI before one is set up, the panel opens by itself and says so.

## What works and what doesn't

| Your app uses | Outside claude.ai |
|---|---|
| `window.claude.complete(prompt)` | ✅ Answered by the chosen AI |
| `claude.use('sample')`, `sample(...)` and `sample.json(...)`, including streaming with `onText` | ✅ Answered by the chosen AI |
| Anything else claude.ai provides (saved data, user info, downloads, …) | ❌ Answers `not_granted` |

**If your app saves data through claude.ai, it needs a fallback** for when that isn't available, such as saving in the browser's `localStorage`. Without one, that part of the app won't save outside claude.ai. Ask your AI to add the fallback.

**On claude.ai, the script does nothing.** Claude answers as before, so you can keep one version of the page for both.

**Your app's wording may still say "Claude".** The script can't change your app's text. To show the right name, use `window.aiSwitch.name()`, which returns the chosen AI's name (`''` if none is set up). To open the panel from your own settings screen, call `window.aiSwitch.open()`.

## Keys, cost and safety

- **Each user uses their own key.** It's saved only in their browser, and is sent only to the AI it belongs to.
- **Never put a key in your code,** in a file you share, or on GitHub. Anyone who sees it can spend your money.
- **Never paste a key into a chat** with an AI or a person. If you did, delete it on the provider's website and make a new one.
- **The AI providers charge per use.** Short requests usually cost a tiny fraction of a cent, but check the provider's pricing page.

## If Test shows a problem

| Message | What to do |
|---|---|
| The key is wrong or no longer valid | Copy the key again from the provider's website. Make sure you copied the whole key. |
| … has no credit left | Add money to your account on the provider's website. |
| Can't reach … | Check the internet connection. Some AIs are blocked in some countries; Grok, for example, in mainland China. For **Other AI**, the service may not accept requests from web pages. |
| … refused the request. The model name may be wrong | Look up a current model name on the provider's website, type it into **Model**, and test again. |
| Too many requests | Wait a minute and try again. |

## Using it in mainland China

Claude and Grok are blocked there; use **DeepSeek**. Also check your page for files loaded from Google (Google Fonts is common). Browsers wait for stylesheets before showing a page, so a blocked one can leave the page blank. Ask your AI to make such links non-blocking, or remove them.

## Let your AI do it

Paste this to your AI assistant, in the folder with your app:

> My app was made as a claude.ai artifact and uses `window.claude` for its AI features. I want it to work outside claude.ai with ai-switch, a script that provides a stand-in `window.claude` (`complete()`, `use('sample')` with `sample()` and `sample.json()`) answered by an AI the user picks, with their own API key. Other `claude.use(...)` capabilities reject with `{ code: 'not_granted' }`.
>
> 1. If my app isn't a standalone HTML file yet (for example a React `.jsx` artifact), turn it into one, keeping how it looks and works.
> 2. Put `ai-switch.js` next to it (I'll give you the file) and add `<script src="ai-switch.js"></script>` inside `<head>`, before any other script.
> 3. Check every place the app uses `window.claude`. If it uses anything besides `complete` or `sample`, such as saved data, add a fallback that works without it (e.g. `localStorage`), and tell me what changed.
> 4. Don't change the app's questions to the AI, and never put an API key in the code.
> 5. Tell me how to open the page and test it.
