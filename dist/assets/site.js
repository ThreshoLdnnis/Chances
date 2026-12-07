import {
  categoryFor, dateLabel, dayKey, escape, icon, loadCatalog, mountChrome, notice,
  resourceDates, resourceLink, resourceStatus, saveButton, savedIds, siteName, updateSaves,
} from './common.js';

const main = document.querySelector('#main');
const defaultTitle = document.title;
const pageSize = 12;
const catalogKinds = ['events', 'careers'];
const catalogs = new Map();
const resourcesById = new Map();
const orderedCatalogs = new WeakMap();
const searchableText = new WeakMap();
const eventKinds = ['赛事', '活动', '展会', '闭门会', '黑客松', '企业参访'];
const eventThemes = new Map([
  ['AI', ['AI', 'AI Agent', 'AI Agents', 'Agent', '智能体', 'AIGC', '生成式AI', '大模型', '端侧模型', 'AI 安全', 'AI 编程', 'AI Coding', 'AI for Science', 'AI for Good', 'AIGC视频', 'LLM', 'NLP', 'RAG', 'MCP']],
  ['软件开发', ['软件开发', 'Web', '应用开发', '开发者', 'API', 'Vibe Coding', '工具开发', '编程语言', '浏览器扩展', '开发者工具', 'DevOps', 'Python SDK']],
  ['硬件与机器人', ['硬件', '智能硬件', '软硬件', '机器人', '具身智能', '智能制造', '嵌入式', 'IoT', '物联网', '消费电子', '芯片', '半导体']],
  ['创业', ['创业', '融资', '投资', '孵化', '出海', '技术转化']],
  ['开源', ['开源', '开源基础软件', '开源软件']],
  ['游戏', ['游戏', '游戏开发']],
  ['设计', ['设计', '产品设计', '文化创意', '文创', '艺术', '摄影', '创意开发']],
  ['公益', ['公益', '社会公益', '社会创新', 'AI for Good', 'Hack4Good']],
  ['学生', ['学生', '大学生', '高校', '青少年', '高中生']],
  ['新手友好', ['新手友好', '入门', '入门友好', 'Beginner Friendly', '零代码']],
]);
const careerKinds = ['实习', '工作', '团队项目'];
const regions = ['中国大陆', '港澳台', '海外', '全球'];
const statuses = ['未结束', '报名中', '进行中', '即将开始', '报名截止', '已结束', '长期入口', '仅限受邀'];
const sheetFields = ['category', 'region', 'city', 'status', 'format', 'topic', 'field', 'kind'];
let view = 'events';
let resourceId;
let from;
let choices = {};
let query = '';
let visible = pageSize;
let catalog = [];
let loadIssues = false;
let navigation = 0;

mountChrome(view);

const navHrefs = { events: '/', careers: '/?view=careers', saved: '/?view=saved', hall: '/hall/index.html' };

function setCurrentNav(active) {
  document.querySelectorAll('.main-nav a').forEach((link) => {
    if (link.getAttribute('href') === navHrefs[active]) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function sortedValues(items) {
  return [...new Set(items.filter(Boolean))].sort((first, second) => first.localeCompare(second, 'zh-CN'));
}

function resourceCities(resource) {
  if (resource.format === '线上') return [resource.city || '线上'];
  if (resource.kind === 'careers' && resource.cities?.length) return resource.cities;
  return (resource.city || '').split(/\s*[／/、]\s*/).filter(Boolean);
}

function renderHero(loading = false) {
  const careers = view === 'careers';
  const count = loading ? '正在读取目录' : `${catalog.length} 条${careers ? '职业' : '活动'}资源`;
  return `<section class="hero ${careers ? 'hero-careers' : ''}" aria-labelledby="title">
    <div class="hero-copy">
      <span class="eyebrow">${icon(careers ? 'briefcase' : 'radar')} <span>${careers ? 'CAREERS' : 'EVENTS'}</span></span>
      <h1 id="title">${careers ? '捞捞实习' : '看看活动'}<i aria-hidden="true">.</i></h1>
      <p>${careers ? '按领域和地区找实习、工作与团队项目。' : '发现国内外赛事、黑客松、展会和企业参访。'}</p>
      <div class="hero-meta"><span><span class="live-dot"></span> <span id="hero-count">${count}</span></span><span class="meta-rule"></span><span>覆盖国内外</span></div>
    </div>
    <div class="hero-art${careers ? '' : ' hero-art-video'}" aria-hidden="true">
      ${careers ? `<div class="career-art">${icon('briefcase')}<span>${icon('spark')}</span>${icon('layers')}</div>` : `<video class="events-hero-video" src="/assets/events-hero-20261207.mp4" poster="/assets/events-hero-poster.jpg" width="1280" height="720" autoplay muted playsinline preload="metadata" disablepictureinpicture disableremoteplayback tabindex="-1"></video>`}
    </div>
  </section>`;
}

function filterRow(name, caption, options, allLabel = '全部', primaryCount = 8) {
  const values = options.map((option) => typeof option === 'string' ? [option, option] : option);
  const primary = values.slice(0, primaryCount);
  const tail = values.slice(primaryCount);
  const select = ([value, label]) => `<button class="chip" type="button" data-filter="${name}" data-value="${escape(value)}" aria-pressed="${choices[name] === value}">${escape(label)}</button>`;
  return `<div class="filter-row" role="group" aria-label="${caption}"><span class="filter-label">${caption}</span><div class="filter-options">
    ${[['', allLabel], ...primary].map(select).join('')}
    ${tail.length ? `<details class="more-filters" ${tail.some(([value]) => value === choices[name]) ? 'open' : ''}><summary>更多${caption}</summary><div class="extra-options">${tail.map(select).join('')}</div></details>` : ''}
  </div></div>`;
}

function renderFilters() {
  const resources = catalog;
  const careers = view === 'careers';
  const cityOptions = sortedValues(resources.flatMap(resourceCities));
  const priorityCities = ['北京', '上海', '深圳', '杭州', '广州', '香港', '新加坡', '线上'];
  const cities = [...priorityCities.filter((city) => cityOptions.includes(city)), ...cityOptions.filter((city) => !priorityCities.includes(city))];
  const themes = [...eventThemes.keys()];
  if (!careers && choices.topic && !eventThemes.has(choices.topic) && resources.some((resource) => resource.tags?.includes(choices.topic))) {
    themes.push(choices.topic);
  }
  return `<section class="filters" aria-label="筛选${careers ? '职业资源' : '活动'}">
    <form id="search-form" class="search-form" role="search">
      <div class="search-field">${icon('search')}<input type="search" name="q" id="search" aria-label="${careers ? '搜索岗位、公司或领域' : '搜索活动、主办方或主题'}" placeholder="${careers ? '搜索岗位、公司、领域…' : '搜索活动、主办方、主题…'}" value="${escape(query)}" autocomplete="off"></div>
      <button class="button accent" type="submit">搜索</button>
    </form>
    <div class="filter-rows">
      ${filterRow('category', '类型', careers ? careerKinds : eventKinds, '全部类型')}
      ${careers ? filterRow('field', '领域', sortedValues(resources.map((resource) => resource.field)), '全部领域', 8) : ''}
      ${filterRow('region', '地区', regions, '全部地区')}
      ${filterRow('city', '城市', cities, '全部城市', 7)}
      ${careers ? '' : `<div class="paired-rows">${filterRow('status', '状态', statuses)}${filterRow('format', '形式', ['线上', '线下', '线上+线下'])}</div>${filterRow('topic', '主题', themes.map((theme) => [theme, `#${theme}`]), '全部主题', themes.length)}`}
    </div>
  </section>`;
}

function renderSaved() {
  return `<section class="saved-hero"><div>${icon('bookmark')}<h1>收藏抽屉<i aria-hidden="true">.</i></h1><p>你收藏的活动和职业机会都在这里。收藏保存在当前浏览器。</p></div></section>
    <div class="saved-filters">${filterRow('kind', '查看', [['events', '活动'], ['careers', '职业']], '全部收藏')}</div>`;
}

function renderList(keepHero = false) {
  const content = `${view === 'saved' ? renderSaved() : renderFilters()}
    ${loadIssues ? '<p class="inline-alert" role="status">部分资源暂时无法加载。<button type="button" data-retry>重试</button></p>' : ''}
    <section id="results" aria-labelledby="results-title"><header class="results-head"><div><h2 id="results-title">${view === 'saved' ? '我的收藏' : '资源列表'}</h2><span id="result-count" role="status"></span></div><button class="text-button" id="reset" type="button" hidden>清除筛选</button></header>
    <div class="resource-grid" id="resource-grid"></div><div id="result-more" class="result-more"></div></section>`;
  if (keepHero) {
    main.querySelector('#hero-count').textContent = `${catalog.length} 条${view === 'careers' ? '职业' : '活动'}资源`;
    main.querySelector('#route-loading').remove();
    main.insertAdjacentHTML('beforeend', content);
  } else main.innerHTML = view === 'saved' ? content : renderHero() + content;
  refreshResults();
}

function cover(resource, extra = '') {
  const [mark, color, word] = categoryFor(resource);
  return `<div class="resource-cover tone-${color} ${extra}" aria-hidden="true"><span class="cover-label">${word}</span>${icon(mark, 'cover-icon')}<span class="cover-dots"></span></div>`;
}

function statusLabel(resource, today) {
  const status = resourceStatus(resource, today);
  const tone = ['报名中', '进行中'].includes(status) ? 'status-live' : status === '已结束' ? 'status-old' : 'status-info';
  return `<span class="resource-status ${tone}">${escape(status)}</span>`;
}

function resourceCard(resource, today) {
  const link = resourceLink(resource, view);
  const locationLabel = resource.city || resource.region;
  const timing = resource.kind === 'events' && (resource.start || resource.end) ? resourceDates(resource) : resource.deadline ? `${dateLabel(resource.deadline)}截止` : '';
  const tags = (resource.tags || []).slice(0, 2);
  return `<article class="resource-card">
    <a class="card-main" href="${link}">
      ${cover(resource)}
      <div class="card-copy"><div class="card-top"><span class="card-category">${escape(resource.category)}</span>${statusLabel(resource, today)}</div>
        <h3>${escape(resource.title)}</h3><p class="organization">${escape(resource.organization)}</p>
        <div class="card-meta">${timing ? `<span>${icon('calendar')}${escape(timing)}</span>` : ''}<span>${icon('pin')}${escape(locationLabel)}</span></div>
        <div class="tag-list">${[resource.field, resource.format, ...tags].filter(Boolean).slice(0, 3).map((tag) => `<span>${escape(tag)}</span>`).join('')}</div>
      </div>
    </a>${saveButton(resource, true)}
  </article>`;
}

function matchResource(resource, today, words, topicTags) {
  if (view === 'saved') return !choices.kind || choices.kind === resource.kind;
  if (choices.status) {
    const status = resourceStatus(resource, today);
    if (choices.status === '未结束' ? status === '已结束' : choices.status !== status) return false;
  }
  if (topicTags && !resource.tags?.some((tag) => topicTags.has(tag))) return false;
  if (choices.city && !resourceCities(resource).includes(choices.city)) return false;
  if (['category', 'region', 'format', 'field'].some((field) => choices[field] && choices[field] !== resource[field])) return false;
  if (!words.length) return true;
  if (!searchableText.has(resource)) {
    const text = [resource.title, resource.organization, resource.city, resource.region, resource.summary, resource.category, resource.field, ...(resource.tags || [])].join(' ');
    searchableText.set(resource, text.normalize('NFKC').toLowerCase());
  }
  return words.every((word) => searchableText.get(resource).includes(word));
}

function sortedResources(resources, today) {
  const cached = orderedCatalogs.get(resources);
  if (cached?.today === today) return cached.resources;
  const keyed = resources.map((resource) => {
    const status = resourceStatus(resource, today);
    let rank = 0;
    if (status === '已结束') rank = 4;
    else if (resource.verification?.includes('尚未逐条核对')) rank = 3;
    else if (resource.type === 'portal') rank = 2;
    else if (resource.kind === 'events' && !resource.start && !resource.end && !resource.deadline) rank = 1;
    const date = rank >= 3
      ? resource.end || resource.deadline || resource.postedAt || resource.start || ''
      : [resource.deadline, resource.start, resource.end].filter((value) => value && value >= today).sort()[0] || '9999';
    return { resource, rank, date };
  });
  keyed.sort((first, second) => first.rank - second.rank || (first.rank >= 3
    ? second.date.localeCompare(first.date)
    : first.date.localeCompare(second.date)));
  const sorted = keyed.map(({ resource }) => resource);
  orderedCatalogs.set(resources, { today, resources: sorted });
  return sorted;
}

function refreshResults() {
  const today = dayKey();
  const words = query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  const topicTags = choices.topic ? new Set(eventThemes.get(choices.topic) || [choices.topic]) : null;
  const candidates = view === 'saved'
    ? savedIds().map((id) => resourcesById.get(id)).filter(Boolean)
    : sortedResources(catalog, today);
  const results = candidates.filter((resource) => matchResource(resource, today, words, topicTags));
  document.querySelector('#result-count').textContent = `${results.length} 条${view === 'saved' ? '收藏' : '资源'}`;
  document.querySelector('#reset').hidden = !query && !Object.values(choices).some(Boolean);
  const grid = document.querySelector('#resource-grid');
  grid.innerHTML = results.length ? results.slice(0, visible).map((resource) => resourceCard(resource, today)).join('') : `<div class="empty panel">${icon(view === 'saved' ? 'bookmark' : 'search')}<h3>${view === 'saved' ? '这里还没有收藏' : '没有符合条件的资源'}</h3><p>${view === 'saved' ? '在任意资源卡片上点一下书签，就能放进来。' : '可以换一个关键词，或清除几项筛选再试。'}</p>${view === 'saved' ? '<a class="button accent" href="/">看看活动</a>' : '<button class="button" data-clear type="button">清除筛选</button>'}</div>`;
  document.querySelector('#result-more').innerHTML = results.length > visible ? `<button type="button" class="button" data-more>加载更多 · 还有 ${results.length - visible} 条</button>` : '';
  updateSaves();
}

function updateUrl() {
  const next = new URLSearchParams();
  if (view !== 'events') next.set('view', view);
  if (query.trim()) next.set('q', query.trim());
  for (const [name, value] of Object.entries(choices)) if (value) next.set(name, value);
  history.replaceState(history.state, '', next.size ? `/?${next}` : '/');
}

function refreshFilters() {
  document.querySelectorAll('[data-filter]').forEach((chip) => chip.setAttribute('aria-pressed', choices[chip.dataset.filter] === chip.dataset.value));
  visible = pageSize;
  updateUrl();
  refreshResults();
}

function clearFilters() {
  query = '';
  for (const name of sheetFields) choices[name] = '';
  const input = document.querySelector('#search');
  if (input) input.value = '';
  refreshFilters();
}

function backLink(resource) {
  const previousPath = history.state?.directoryBack;
  if (previousPath) {
    const previousView = new URL(previousPath, location.origin).searchParams.get('view');
    const label = previousView === 'saved' ? '返回收藏抽屉' : previousView === 'careers' ? '返回实习列表' : '返回活动列表';
    return [previousPath, label];
  }
  if (from === 'hall') return [resource.kind === 'careers' ? '/hall/index.html?pack=careers' : '/hall/index.html', '返回佛系大厅'];
  if (from === 'saved') return ['/?view=saved', '返回收藏抽屉'];
  const careers = from === 'careers' || resource.kind === 'careers';
  if (document.referrer) {
    const previous = new URL(document.referrer);
    const lastView = previous.searchParams.get('view') || 'events';
    if (previous.origin === location.origin && previous.pathname === '/' && !previous.searchParams.has('resource') && lastView === (careers ? 'careers' : 'events')) return [previous.pathname + previous.search, careers ? '返回实习列表' : '返回活动列表'];
  }
  return careers ? ['/?view=careers', '返回实习列表'] : ['/', '返回活动列表'];
}

function renderDetail(resource) {
  document.title = `${resource.title} · ${siteName}`;
  const [back, label] = backLink(resource);
  const event = resource.kind === 'events';
  const linkText = resource.type === 'portal' ? '打开官方入口' : event ? '查看官方活动' : '查看招聘／申请';
  const metadata = [
    [event ? '主办方' : '机构', resource.organization || '以来源为准', 'building'],
    ['地区', [resource.region, resource.city].filter((value, index, all) => value && all.indexOf(value) === index).join(' · '), 'pin'],
    [event ? '活动时间' : '领域', event ? resourceDates(resource) : resource.field || '以来源为准', event ? 'calendar' : 'briefcase'],
    [resource.deadlineLabel || (event ? '报名截止' : '申请截止'), dateLabel(resource.deadline), 'clock'],
  ];
  if (event && resource.format) metadata.push(['活动形式', resource.format, 'globe']);
  if (resource.access) metadata.push(['参与方式', resource.access, 'lock']);
  if (resource.postedAt) metadata.push(['发布日期', dateLabel(resource.postedAt), 'calendar']);
  const checkedDate = resource.checkedAt || resource.verifiedAt;
  const secondarySource = resource.sourceUrl || resource.announcementUrl;
  const sourceUrl = /^https?:\/\//i.test(secondarySource || '') ? secondarySource : '';
  main.innerHTML = `<a class="back-link" href="${escape(back)}">${escape(label)}</a>
    <article aria-labelledby="resource-title"><div class="detail-hero panel">
      ${cover(resource, 'detail-cover')}
      <div class="detail-copy"><div class="detail-top"><span class="card-category">${escape(resource.category)}</span>${statusLabel(resource)}</div>
      <h1 id="resource-title">${escape(resource.title)}</h1><p>${escape(resource.summary)}</p>
      <div class="tag-list">${(resource.tags || []).map((tag) => `<span>${escape(tag)}</span>`).join('')}</div>
      <div class="detail-actions"><a class="button accent" href="${escape(resource.url)}" target="_blank" rel="noopener noreferrer">${resource.provenance ? '打开来源链接' : linkText} ${icon('external')}</a>${saveButton(resource)}<button class="button" type="button" id="share-resource">${icon('link')} 复制链接</button></div></div></div>
      <dl class="facts">${metadata.map(([key, value, mark]) => `<div class="panel"><dt>${icon(mark)}${escape(key)}</dt><dd>${escape(value || '以来源为准')}</dd></div>`).join('')}</dl>
      <p class="source-line">信息来源 · ${escape(resource.sourceName || resource.organization)}${sourceUrl ? ` · <a href="${escape(sourceUrl)}" target="_blank" rel="noopener noreferrer">查看原公告</a>` : ''}${resource.provenance ? ` · ${escape(resource.provenance)}` : ''}${checkedDate ? ` · ${resource.verification?.includes('尚未逐条核对') ? '表中记录 ' : '核查 '}${escape(dateLabel(checkedDate))}` : ''}${resource.verification ? ` · ${escape(resource.verification)}` : ''}</p>
    </article>`;
}

async function getCatalog(kind) {
  if (catalogs.has(kind)) return catalogs.get(kind);
  const resources = await loadCatalog(kind);
  if (!Array.isArray(resources)) throw new Error(`Catalog unavailable: ${kind}`);
  catalogs.set(kind, resources);
  for (const resource of resources) resourcesById.set(resource.id, resource);
  return resources;
}

async function findResource(id, preferred, request) {
  let failed = false;
  for (const kind of new Set([preferred, ...catalogKinds])) {
    if (request !== navigation || resourcesById.has(id)) break;
    try { await getCatalog(kind); }
    catch { failed = true; }
  }
  return { resource: resourcesById.get(id), failed };
}

function savedCatalogsMissing() {
  return catalogs.size < catalogKinds.length && savedIds().some((id) => !resourcesById.has(id));
}

function renderUnavailable(title, retry) {
  main.innerHTML = `<div class="empty panel"><h1>${title}</h1>${retry
    ? '<button class="button accent" type="button" data-retry>重新加载</button>'
    : '<a class="button accent" href="/">返回活动列表</a>'}</div>`;
}

async function renderRoute({ focus = false, restore = false, keepVisible = false } = {}) {
  const request = ++navigation;
  const parameters = new URLSearchParams(location.search);
  const requestedView = parameters.get('view');
  view = ['careers', 'saved'].includes(requestedView) ? requestedView : 'events';
  resourceId = parameters.get('resource');
  const requestedFrom = parameters.get('from');
  const fromList = Object.hasOwn(navHrefs, requestedFrom);
  from = fromList ? requestedFrom : 'events';
  const hint = parameters.get('catalog');
  const preferred = catalogKinds.includes(hint) ? hint : from === 'careers' ? 'careers' : 'events';
  choices = Object.fromEntries(sheetFields.map((name) => [name, parameters.get(name) || '']));
  query = parameters.get('q') || '';
  if (!keepVisible) visible = restore ? history.state?.visible || pageSize : pageSize;
  loadIssues = false;
  document.title = defaultTitle;
  setCurrentNav(resourceId ? (fromList ? from : preferred) : view);

  const loading = resourceId
    ? !resourcesById.has(resourceId) && catalogs.size < catalogKinds.length
    : view === 'saved' ? savedCatalogsMissing() : !catalogs.has(view);
  if (loading) {
    main.setAttribute('aria-busy', 'true');
    const hero = !resourceId && view !== 'saved' ? renderHero(true) : '';
    main.innerHTML = hero + '<p class="inline-alert" id="route-loading" role="status">正在加载资源…</p>';
  }

  try {
    if (resourceId) {
      const { resource, failed } = await findResource(resourceId, preferred, request);
      if (request !== navigation) return;
      if (resource) {
        if (!fromList) setCurrentNav(resource.kind);
        renderDetail(resource);
      } else renderUnavailable(failed ? '暂时无法载入这条资源' : '这条资源找不到了', failed);
    } else if (view === 'saved') {
      const results = loading ? await Promise.allSettled(catalogKinds.map(getCatalog)) : [];
      if (request !== navigation) return;
      loadIssues = results.some((result) => result.status === 'rejected');
      renderList();
    } else {
      const resources = await getCatalog(view);
      if (request !== navigation) return;
      catalog = resources;
      renderList(loading);
    }
  } catch {
    if (request !== navigation) return;
    renderUnavailable('资源暂时无法加载', true);
  } finally {
    if (request === navigation) main.removeAttribute('aria-busy');
  }

  if (focus || restore) {
    window.scrollTo(0, restore ? history.state?.scrollY || 0 : 0);
    const heading = main.querySelector('h1');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
  }
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('#main a[href], #top a[href]');
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  const url = new URL(link.href, location.origin);
  if (url.origin !== location.origin || url.pathname !== '/' || url.hash) return;
  event.preventDefault();
  if (url.href === location.href) return;
  const target = url.pathname + url.search;
  history.replaceState({ ...history.state, scrollY: window.scrollY, visible }, '');
  if (link.classList.contains('back-link') && history.state?.directoryBack === target) {
    history.back();
    return;
  }
  const directoryBack = url.searchParams.has('resource') && !resourceId ? location.pathname + location.search : null;
  history.pushState({ directoryBack }, '', target);
  void renderRoute({ focus: true });
});

window.addEventListener('popstate', () => { void renderRoute({ restore: true }); });

main.addEventListener('submit', (event) => {
  if (event.target.id !== 'search-form') return;
  event.preventDefault();
  query = document.querySelector('#search').value;
  refreshFilters();
});

main.addEventListener('input', (event) => {
  if (event.target.id !== 'search') return;
  query = event.target.value;
  refreshFilters();
});

main.addEventListener('click', async (event) => {
  const filter = event.target.closest('[data-filter]');
  if (filter) {
    const { filter: field, value } = filter.dataset;
    choices[field] = choices[field] === value ? '' : value;
    refreshFilters();
  }
  if (event.target.closest('#reset, [data-clear]')) clearFilters();
  if (event.target.closest('[data-more]')) {
    const existing = visible;
    visible += pageSize;
    refreshResults();
    document.querySelectorAll('.card-main')[existing]?.focus({ preventScroll: true });
  }
  if (event.target.closest('[data-retry]')) void renderRoute({ focus: true, keepVisible: true });
  if (event.target.closest('#share-resource')) {
    const resource = resourcesById.get(resourceId);
    const url = new URL(resourceLink(resource), location.origin).href;
    try { await navigator.clipboard.writeText(url); notice('资源链接已复制'); }
    catch { window.prompt('复制资源链接', url); }
  }
});

document.addEventListener('radar:saves', () => {
  if (view !== 'saved' || resourceId || !document.querySelector('#resource-grid')) return;
  if (savedCatalogsMissing()) void renderRoute({ keepVisible: true });
  else refreshResults();
});

void renderRoute();
