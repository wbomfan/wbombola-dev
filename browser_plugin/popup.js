import { lookup, parse, taxonomy, admins } from './lookup.js';

const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const q = $('#q');
const COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>';
const OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
let current = {};
let seq = 0;
let timer;
let toastTimer;
const HINT = '<b>Got a link or an ID?</b>Paste it. An article link gives its IDs. One or two numbers give the page.';

$$('[data-copy]').forEach(b => (b.innerHTML = COPY));
$$('[data-open]').forEach(b => (b.innerHTML = OPEN));
$$('[data-special]').forEach(a => a.insertAdjacentHTML('beforeend', OPEN));
$('#empty').innerHTML = HINT;

function field(key) {
  return $(`.field[data-key="${key}"]`);
}

const h = (tag, props, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
};
const TAX = [
  ['main_vertical', 'vertical'],
  ['main_entity_type', 'entity type'],
  ['franchises', 'franchise'],
  ['genres', 'genres'],
];
const loaded = {};

function tags(v) {
  return [v].flat().slice(0, 3).map(t => h('span', {
    className: 'tag',
    title: `${Math.round(t.confidence * 100)}% confidence`,
    textContent: t.value,
  }));
}

function group(title, data) {
  const rows = TAX.filter(([k]) => data?.[k]).flatMap(([k, label]) => [h('dt', { textContent: label }), h('dd', {}, ...tags(data[k]))]);
  return rows.length && h('div', { className: 'group' }, h('span', { className: 'label', textContent: title }), h('dl', {}, ...rows));
}

const MSG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';

function person(a) {
  const link = h('a', { className: 'person', href: a.profile, target: '_blank', title: 'Open profile' },
    h('i', { textContent: a.name[0].toUpperCase() }),
    h('span', {}, h('b', { textContent: a.name }), h('small', { textContent: `active ${a.active}` })));
  const msg = h('a', { className: 'icon', href: a.talk, target: '_blank', title: 'Message on talk page', innerHTML: MSG });
  return h('li', {}, link, msg);
}

const LAZY = {
  async taxonomy(r) {
    const { site, page } = await taxonomy(r.wikiId, r.articleId);
    const groups = [r.articleId && group('Article', page), group('Wiki', site)].filter(Boolean);
    return groups.length ? groups : [h('p', { className: 'note', textContent: 'No taxonomy for this wiki yet.' })];
  },
  async contact(r) {
    const list = await admins(r.base);
    return [
      h('span', { className: 'label section', textContent: `Admins · ${list.length}` }),
      list.length
        ? h('ul', { className: 'people' }, ...list.slice(0, 5).map(person))
        : h('p', { className: 'note', textContent: 'This wiki has no admins.' }),
    ];
  },
};

function lazyError(name, e) {
  if ([401, 403].includes(e.status)) return `The ${name} service refused the request (${e.status}). Turn on VPN and try again.`;
  if (e.name === 'TimeoutError') return `The ${name} service did not answer in time.`;
  if (e instanceof TypeError) return `Can't reach the ${name} service. Check your connection or VPN.`;
  return `Loading ${name} failed: ${e.message}`;
}

async function loadLazy(name) {
  const key = `${current.wikiId}:${current.articleId}`;
  if (!LAZY[name] || loaded[name] === key) return;
  loaded[name] = key;
  const box = $(`[data-panel="${name}"]`);
  box.replaceChildren(h('p', { className: 'note', textContent: 'Loading…' }));
  try {
    const kids = await LAZY[name](current);
    if (loaded[name] === key) box.replaceChildren(...kids);
  } catch (e) {
    if (loaded[name] !== key) return;
    loaded[name] = null;
    box.replaceChildren(h('p', { className: 'error', textContent: lazyError(name, e) }));
  }
}

function showTab(name) {
  $$('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name));
  $$('.panel').forEach(p => (p.hidden = p.dataset.panel !== name));
  loadLazy(name);
}

function toast() {
  q.classList.remove('shake');
  void q.offsetWidth;
  q.classList.add('shake');
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2200);
}

function pick(key) {
  $$('.chips button').forEach(b => b.setAttribute('aria-checked', b.dataset.key === key));
  $('#more input').value = current[key] ?? '';
}

const CHIPS = { ids: ['title', 'dbname', 'sql', 'excel'], url: ['title', 'dbname', 'name'] };
const MAIN = { ids: ['wikiId', 'articleId'], url: ['url'] };

function render(r) {
  current = r.wikiId ? {
    ...r,
    sql: `where wiki_id=${r.wikiId}${r.articleId ? ` and article_id=${r.articleId}` : ''}`,
    excel: [r.wikiId, r.articleId].filter(Boolean).join(' '),
  } : r;
  for (const key of ['url', 'wikiId', 'articleId']) {
    const on = MAIN[r.kind]?.includes(key) && !!r[key];
    field(key).hidden = !on;
    field(key).querySelector('input, textarea').value = on ? r[key] : '';
  }
  $$('.chips button').forEach(b => (b.hidden = !CHIPS[r.kind]?.includes(b.dataset.key) || !current[b.dataset.key]));
  $('#more').hidden = !r.base;
  if (r.base) pick(CHIPS[r.kind].find(k => current[k]));
  $('#result').hidden = !r.wikiId;
  $('#empty').hidden = !$('#result').hidden || !!r.error;
  $('#error').hidden = !r.error;
  $('#error').textContent = r.error ?? '';
  $$('.tabs [data-tab]:not([data-tab="ids"])').forEach(b => (b.disabled = !r.base || !r.wikiId));
  $$('[data-special]').forEach(a => (a.href = r.base ? `${r.base}/wiki/Special:${a.dataset.special}` : ''));
  if (!r.base) showTab('ids');
  else loadLazy($('.tabs [aria-selected="true"]').dataset.tab);
}

async function run(loud = true) {
  clearTimeout(timer);
  const input = q.value;
  const id = ++seq;
  if (!input.trim()) return render({});
  $('#empty').hidden = false;
  $('#empty').innerHTML = '<b>Looking it up</b>One moment.';
  let r;
  try {
    r = await lookup(input);
  } catch (e) {
    r = { error: e.name === 'TimeoutError' ? 'Fandom did not answer in time. Try again.' : `Lookup failed: ${e.message}` };
  }
  if (id !== seq) return;
  $('#empty').innerHTML = HINT;
  if (r.invalid) {
    if (loud) toast();
    return render({});
  }
  render(r);
}

async function readClipboard() {
  try {
    return await navigator.clipboard.readText();
  } catch {
    q.value = '';
    q.focus();
    document.execCommand('paste');
    return q.value;
  }
}

async function copy(text, btn) {
  if (btn.classList.contains('done')) return;
  await navigator.clipboard.writeText(text);
  const old = btn.innerHTML;
  btn.classList.add('done');
  if (btn.classList.contains('icon')) btn.innerHTML = CHECK;
  else btn.textContent = 'Copied';
  setTimeout(() => {
    btn.classList.remove('done');
    btn.innerHTML = old;
  }, 900);
}

$('#paste').onclick = async () => {
  q.value = (await readClipboard()).trim();
  run();
};
$$('[data-copy]').forEach(b => (b.onclick = () => copy(b.closest('.field').querySelector('input, textarea').value, b)));
$('[data-open]').onclick = () => window.open(current.url, '_blank');
$$('.tabs button').forEach(b => (b.onclick = () => showTab(b.dataset.tab)));
$$('.chips button').forEach(b => (b.onclick = () => pick(b.dataset.key)));
q.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(() => run(false), 300);
});
q.addEventListener('keydown', e => e.key === 'Enter' && run());

(globalThis.browser ?? globalThis.chrome)?.tabs?.query({ active: true, currentWindow: true }).then(([tab]) => {
  if (!tab?.url || !parse(tab.url)?.base || q.value) return;
  q.value = tab.url;
  q.setSelectionRange(0, 0);
  run(false);
});
