# Plan

## The project

A toolkit that lets classmates' apps made for Claude on claude.ai work with another AI (DeepSeek, Grok, any OpenAI-compatible service) outside claude.ai, with each user's own API key. It grew out of 词汇本, which already has its own AI setting (设置 → AI 模型); most classmates' projects have no way to change the AI, and this gives them one.

## Done

- 2026-11-27 First version: `ai-switch.js`, a stand-in `window.claude` plus an "AI" button and panel (choose, key, test), with 10 tests. Tried on 词汇本's claude.ai page: with no AI set up, the panel opens on its own; a fake DeepSeek key reaches DeepSeek and the panel explains the error.
- 2026-11-27 Tried with a real DeepSeek key on 词汇本's page: it works.
- 2026-11-27 GUIDE.md for classmates (steps, what works outside claude.ai, keys and safety, Test messages, China, and a paragraph to paste to their own AI) and examples/hello.html, a small page written the way a claude.ai artifact asks Claude. Checked in the browser: the example's "no AI set up" path opens the panel. Tried the example with a real DeepSeek key: it explained the word.

- 2026-12-06 Public on GitHub (github.com/Eason-Tam/ai-switch). Classmates download `ai-switch.js` from the latest release; GUIDE.md links to it.

## Next

1. More providers: OpenAI, Gemini and the Claude API by name (they work now through "Other AI" if they accept OpenAI-style requests).
2. A "check my prompts" view: the page's questions answered by the new AI next to the old one.
3. Later: an assistant mode that asks short questions first when a request is vague.

## Decisions

- 2026-11-27 **Switcher and toolkit as one project; a drop-in stand-in for `window.claude`.** The API-key switcher and the classmate toolkit were merged. Claude's choice: rather than asking classmates to change their code, the script fills in the same calls their claude.ai pages already make, so adding one line is the whole change. Questions stay as the page's author wrote them; only who answers changes.
- 2026-11-27 **API keys only, no subscription logins.** Chat subscriptions don't include API access, and having a program drive the chat websites, or read answers off them, breaks the providers' terms and puts users' accounts at risk.
- 2026-11-27 Claude's choices, not asked for: the first providers are DeepSeek and Grok, plus "Other AI" for any OpenAI-compatible address (https only, except localhost); the panel lives in a shadow root so it can't clash with the page's styles; the panel's language follows the browser.

## Problems

- 2026-11-27 **Claude pages can hang in mainland China on their Google Fonts link.** A page waits for its stylesheets before showing anything, and Google is blocked there. The 词汇本 test page now switches the font link on only once it loads (scripts/try-vocab.mjs). Classmates' pages will have the same problem, so the guide should tell them how to avoid it (or the script could do it for them).
- 2026-11-27 Checked which servers the 词汇本 test page contacts: its own files, 词汇本's local helper on 127.0.0.1, Google Fonts, and the chosen AI. No request goes to Claude or Anthropic; the claude.ai address in the page is only a link.
