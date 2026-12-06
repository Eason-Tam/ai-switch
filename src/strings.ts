/* The panel's words, in English and Chinese (chosen from the browser's language, or data-lang on the script tag). */

export type Lang = 'en' | 'zh';

const en = {
  button: 'Choose the AI for this page',
  title: 'AI for this page',
  intro: 'This page was made to use Claude. Here you can have another AI answer instead, using your own API key. The key is kept in this browser only.',
  needed: 'This page just asked for an AI. Choose one, paste its key, then try again on the page.',
  which: 'Which AI',
  key: 'API key',
  keyHint: 'Paste the key here.',
  getKey: 'Get a {name} key ↗',
  model: 'Model',
  modelHint: 'Usually leave this empty. Empty uses {model}.',
  modelHintCustom: 'The model name the service gives, e.g. gpt-5-mini.',
  url: 'Address',
  urlHint: 'Its chat completions address, starting with https://. Works with any service that accepts OpenAI-style requests.',
  test: 'Test',
  testing: 'Asking {name}…',
  ok: 'Working: {name} answered.',
  done: 'Done',
  forget: 'Forget this key',
  forgotten: 'Key removed from this browser.',
  saved: 'Saved.',
  missing_key: 'Paste a key first.',
  missing_url: 'Enter an address that starts with https://.',
  missing_model: 'Enter the model name.',
  bad_key: 'The key is wrong or no longer valid. Copy it again from {name}’s website.',
  no_balance: 'Your {name} account has no credit left. Top it up on its website, then test again.',
  network: 'Can’t reach {name}. Check the internet connection. Some AIs are blocked in some countries, and some services don’t accept requests from web pages.',
  bad_request: '{name} refused the request. The model name may be wrong: check it on {name}’s website.',
  rate_limited: 'Too many requests, or the account’s limit is used up. Wait a bit and try again.',
  upstream_error: '{name} had a problem on its side. Try again in a moment.',
  empty_completion: '{name} sent back an empty answer. Try again, or try another model.',
  other: 'Something went wrong ({code}).',
};

const zh: typeof en = {
  button: '选择本页使用的 AI',
  title: '本页使用的 AI',
  intro: '这个页面原本使用 Claude。在这里可以改用其他 AI 回答，用你自己的 API 密钥。密钥只保存在这个浏览器里。',
  needed: '这个页面刚才需要 AI。请选择一个并粘贴密钥，然后回到页面再试一次。',
  which: '使用哪个 AI',
  key: 'API 密钥',
  keyHint: '把密钥粘贴在这里。',
  getKey: '在 {name} 网站创建密钥 ↗',
  model: '模型',
  modelHint: '一般不用改。留空就用 {model}。',
  modelHintCustom: '这个服务给出的模型名称，例如 gpt-5-mini。',
  url: '地址',
  urlHint: '它的 chat completions 地址，以 https:// 开头。适用于接受 OpenAI 格式请求的服务。',
  test: '测试',
  testing: '正在询问 {name}…',
  ok: '可以用了：{name} 已回答。',
  done: '完成',
  forget: '删除这个密钥',
  forgotten: '已从这个浏览器删除密钥。',
  saved: '已保存。',
  missing_key: '请先粘贴密钥。',
  missing_url: '请填写以 https:// 开头的地址。',
  missing_model: '请填写模型名称。',
  bad_key: '密钥不对或已失效。请到 {name} 网站重新复制。',
  no_balance: '{name} 账户余额不足。请到它的网站充值后再测试。',
  network: '连不上 {name}。请检查网络。有些 AI 在部分地区无法访问，也有些服务不接受网页直接发来的请求。',
  bad_request: '{name} 不接受这次请求，可能是模型名称不对。请到 {name} 网站查看。',
  rate_limited: '请求太频繁，或者账户额度用完了。稍等一会儿再试。',
  upstream_error: '{name} 那边出了问题，稍后再试。',
  empty_completion: '{name} 返回了空的回答。请再试一次，或换一个模型。',
  other: '出错了（{code}）。',
};

export type Words = typeof en;
export const WORDS: Record<Lang, Words> = { en, zh };

export function pickLang(wanted?: string | null): Lang {
  const l = (wanted || (typeof navigator !== 'undefined' ? navigator.language : '') || '').toLowerCase();
  return l.startsWith('zh') ? 'zh' : 'en';
}

/** Fills {name}-style blanks. */
export const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, k) => (k in values ? values[k] : all));
