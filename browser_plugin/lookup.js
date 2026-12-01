const DETAILS = 'https://community.fandom.com/wikia.php?controller=WikisApi&method=getDetails&snippet=0&ids=';
const API_PARAMS = 'action=query&format=json&formatversion=2&origin=*';

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} from ${new URL(url).host}`), { status: res.status });
  return res;
}

async function getJson(url) {
  return (await get(url)).json();
}

function parseUrl(text) {
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!/(^|\.)fandom\.com$/i.test(url.hostname)) return null;
  const path = url.pathname.match(/^(\/[^/]+)?\/wiki\/(.+)$/);
  const lang = path?.[1] ?? url.pathname.match(/^(\/[a-z]{2,3}(?:-[a-z]+)?)\/?(?:index\.php)?$/i)?.[1] ?? '';
  return {
    base: `https://${url.hostname}${lang}`,
    title: path ? decodeURIComponent(path[2]) : url.searchParams.get('title'),
    curid: url.searchParams.get('curid'),
  };
}

export function parse(input) {
  const text = input.trim();
  if (/^https?:\/\/|fandom\.com/i.test(text)) return parseUrl(text);
  const nums = text.match(/\d+/g);
  if (!nums || nums.length > 2) return null;
  return { wikiId: nums[0], articleId: nums[1] };
}

function siteinfo(base, params = '') {
  return getJson(`${base}/api.php?${API_PARAMS}&meta=siteinfo&siprop=general|variables${params}`).then(d => d.query);
}

async function fromUrl({ base, title, curid }) {
  const page = curid ? `&pageids=${encodeURIComponent(curid)}` : title ? `&redirects=1&titles=${encodeURIComponent(title)}` : '';
  const query = await siteinfo(base, page && `&prop=info&inprop=url${page}`);
  const r = {
    kind: 'ids',
    base,
    url: `${base}/`,
    name: query.general.sitename,
    dbname: query.general.wikiid,
    wikiId: String(query.variables.find(v => v.id === 'wgCityId')['*']),
  };
  const p = query.pages?.[0];
  if (!p || p.special) return r;
  if (p.missing || p.invalid) return { ...r, error: `No article called "${p.title ?? title}" on this wiki.` };
  return { ...r, articleId: String(p.pageid), title: p.title, url: p.fullurl };
}

async function fromIds({ wikiId, articleId }) {
  const wiki = (await getJson(DETAILS + wikiId)).items?.[wikiId];
  if (!wiki) return { kind: 'url', error: `No wiki has wiki_id ${wikiId}.` };
  const query = await siteinfo(wiki.url, articleId ? `&prop=info&inprop=url&pageids=${articleId}` : '');
  const r = { kind: 'url', base: wiki.url, wikiId, name: wiki.name, dbname: query.general.wikiid, url: `${wiki.url}/` };
  const p = query.pages?.[0];
  if (!p) return r;
  if (p.missing) return { ...r, error: `${wiki.name} has no article_id ${articleId}.` };
  return { ...r, articleId, url: p.fullurl, title: p.title };
}

export async function lookup(input) {
  const parsed = parse(input);
  if (!parsed) return { invalid: true };
  return parsed.wikiId ? fromIds(parsed) : fromUrl(parsed);
}

export async function taxonomy(wikiId, articleId = 0) {
  const js = await (await get(`https://services.fandom.com/taxonomy-delivery/wiki/${wikiId}/${articleId}`)).text();
  const json = js.match(/^window\.fandomTaxonomy=(.*?);window\.dispatchEvent/s)?.[1];
  if (!json) throw new Error('Unexpected taxonomy response');
  const { site, page } = JSON.parse(json);
  return { site, page };
}

export async function admins(base) {
  const d = await getJson(`${base}/wikia.php?controller=CommunityPage&method=getAllAdminsData&format=json`);
  return Object.values(d.allAdminsList ?? {}).sort((a, b) => b.latestRevision - a.latestRevision).map(a => ({
    name: a.userName,
    profile: new URL(a.profileUrl, base).href,
    talk: new URL(a.userContactPage, base).href,
    active: a.timeAgo,
  }));
}
