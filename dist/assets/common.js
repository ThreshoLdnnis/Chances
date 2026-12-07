export const siteName = '机会喵';

const paths = {
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7M12 3v2m0 14v2M3 12h2m14 0h2"/><circle cx="8" cy="15" r="1" fill="currentColor"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h2m3 0h2m3 0h1m-11 3h2m3 0h2"/>',
  briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12a18 18 0 0 0 18 0m-9 2v3"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pin: '<path d="M20 10c0 6-8 11-8 11s-8-5-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  award: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4zm0 1H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 2h8"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-8l1-8Z"/>',
  building: '<path d="M3 21h18M6 21V8l6-4 6 4v13M9 11h1m4 0h1m-6 4h1m4 0h1m-4 6v-3h2v3"/>',
  museum: '<path d="m3 9 9-5 9 5H3zm2 11h14M7 10v7m5-7v7m5-7v7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  spark: '<path d="M12 2c.8 6 3 8.2 9 9-6 .8-8.2 3-9 9-.8-6-3-8.2-9-9 6-.8 8.2-3 9-9Zm8 14v5m-2.5-2.5h5"/>',
  link: '<path d="M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-6-6l-2 2m2 5a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 6 6l2-2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 12 12M8 16 20 4"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m7 0v6H5V6h6"/>',
  filter: '<path d="M4 6h16M7 12h10m-7 6h4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};

export function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
}

export function escape(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export const categories = {
  赛事: ['award', 'violet', 'COMPETITION'], 活动: ['calendar', 'green', 'EVENT'],
  展会: ['museum', 'orange', 'EXHIBITION'], 闭门会: ['lock', 'pink', 'ROUNDTABLE'],
  黑客松: ['bolt', 'purple', 'HACKATHON'], 企业参访: ['building', 'blue', 'COMPANY VISIT'],
  实习: ['briefcase', 'violet', 'INTERNSHIP'], 工作: ['briefcase', 'green', 'JOBS'],
  团队项目: ['layers', 'orange', 'TEAM PROJECT'],
};

export function categoryFor(resource) {
  return categories[resource.category] || categories.活动;
}

const shanghaiDate = new Intl.DateTimeFormat('en', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function dayKey(date = new Date()) {
  const parts = shanghaiDate.formatToParts(date);
  const part = (type) => parts.find((entry) => entry.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function resourceStatus(resource, today = dayKey()) {
  if ((resource.end && resource.end < today) || (!resource.end && !resource.start && resource.deadline && resource.deadline < today)) return '已结束';
  if (resource.verification?.includes('尚未逐条核对')) return resource.type === 'portal' ? '资料入口' : '开放待核对';
  if (resource.type === 'portal') return '长期入口';
  if (resource.access === '仅限受邀') return '仅限受邀';
  if (resource.start && resource.start <= today && (!resource.end || today <= resource.end)) return '进行中';
  if (resource.deadline) return resource.deadline >= today ? '报名中' : '报名截止';
  return resource.start ? '即将开始' : '查看官网';
}

export function dateLabel(date) {
  if (!date) return '以官网为准';
  const [year, month, day] = date.split('-').map(Number);
  return `${year}年${month}月${day}日`;
}

export function resourceDates(resource) {
  if (!resource.start) return resource.end ? dateLabel(resource.end) : '以官网为准';
  if (!resource.end || resource.start === resource.end) return dateLabel(resource.start);
  const [startYear] = resource.start.split('-');
  const [endYear, month, day] = resource.end.split('-');
  return `${dateLabel(resource.start)} – ${startYear === endYear ? `${Number(month)}月${Number(day)}日` : dateLabel(resource.end)}`;
}

export function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

export function writeLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

const savesKey = 'opportunity-radar:saves:v1';
let saved = readSaved();
let noticeTimer;

function readSaved() {
  const stored = readLocal(savesKey, []);
  return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
}

export function savedIds() { return saved; }
export function isSaved(id) { return saved.includes(id); }

export function notice(message) {
  const region = document.querySelector('#notice');
  clearTimeout(noticeTimer);
  region.textContent = message;
  region.classList.add('shown');
  noticeTimer = setTimeout(() => region.classList.remove('shown'), 2800);
}

export function saveButton(resource, compact = false) {
  const active = isSaved(resource.id);
  return `<button class="save-button${compact ? ' icon-only' : ''}" type="button" data-save="${escape(resource.id)}" aria-pressed="${active}" aria-label="${active ? '取消收藏' : '收藏'} ${escape(resource.title)}" title="${active ? '取消收藏' : '收藏'}" data-title="${escape(resource.title)}">${icon('bookmark')}${compact ? '' : `<span>${active ? '已收藏' : '收藏'}</span>`}</button>`;
}

export function updateSaves() {
  document.querySelectorAll('[data-save]').forEach((element) => {
    const active = isSaved(element.dataset.save);
    const action = active ? '取消收藏' : '收藏';
    element.setAttribute('aria-pressed', active);
    element.setAttribute('aria-label', `${action} ${element.dataset.title}`);
    element.title = action;
    const label = element.querySelector('span');
    if (label) label.textContent = active ? '已收藏' : '收藏';
  });
  const count = document.querySelector('#saved-count');
  if (count) {
    count.hidden = !saved.length;
    count.textContent = saved.length;
  }
}

export function resourceLink(resource, from = '') {
  const origin = from ? `&from=${encodeURIComponent(from)}` : '';
  const catalog = ['events', 'careers'].includes(resource.kind) ? `&catalog=${resource.kind}` : '';
  return `/?resource=${encodeURIComponent(resource.id)}${origin}${catalog}`;
}

export function mountChrome(active) {
  document.querySelector('#top').innerHTML = `<div class="header-inner">
    <a href="/" class="brand"><img src="/assets/chances-cat-pink.png" width="37" height="37" alt=""><span>${siteName}<small>CHANCES</small></span></a>
    <nav aria-label="主导航" class="main-nav">
      ${[["events", "/", "calendar", "看看活动"], ["careers", "/?view=careers", "briefcase", "捞捞实习"], ["hall", "/hall/index.html", "layers", "佛系大厅"], ["saved", "/?view=saved", "bookmark", "收藏抽屉"]].map(([view, href, mark, label]) => `<a href="${href}" ${view === active ? 'aria-current="page"' : ''}>${icon(mark)}<span>${label}</span>${view === 'saved' ? '<b id="saved-count" hidden></b>' : ''}</a>`).join('')}
    </nav>
    <button type="button" id="developer-open" class="developer-button" aria-label="开发者" title="开发者">${icon('code')}</button>
  </div>`;
  document.querySelector('#footer').innerHTML = `<div class="footer-inner"><span><strong>${siteName}</strong><span class="footer-divider"></span>活动与职业机会共享平台</span><span>报名及申请信息以官方页面为准</span></div>`;
  const dialog = document.querySelector('#developer');
  dialog.innerHTML = `<header class="dialog-head"><h2 id="developer-title">开发者</h2><button type="button" id="developer-close" class="plain-icon" aria-label="关闭开发者介绍">${icon('close')}</button></header>
    <div class="dialog-body"><img class="developer-avatar" src="/assets/developer-avatar.jpg" width="88" height="88" loading="lazy" alt=""><h3>ZhuFeiyang(Timofey)</h3><p>Vibe Coding殿堂级玩家,股市游龙-主业香港量化研究，AI保姆-副业AI产品开发.唯一宗主-蔡徐坤.</p>
    <a class="button accent" href="https://github.com/ThreshoLdnnis" target="_blank" rel="noopener noreferrer">访问开发者仓库 ${icon('external')}</a>
    <a class="profile-link" href="https://blog.lingozm.cn/" target="_blank" rel="noopener noreferrer">个人博客 · https://blog.lingozm.cn/</a></div>`;
  dialog.setAttribute('aria-labelledby', 'developer-title');
  document.querySelector('#developer-open').addEventListener('click', () => dialog.showModal());
  dialog.querySelector('#developer-close').onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    }
  };
  updateSaves();
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-save]');
  if (!button) return;
  const id = button.dataset.save;
  const remove = isSaved(id);
  saved = remove ? saved.filter((entry) => entry !== id) : [id, ...saved];
  const persisted = writeLocal(savesKey, saved);
  updateSaves();
  document.dispatchEvent(new Event('radar:saves'));
  notice(persisted ? (remove ? '已移出收藏抽屉' : '已放入收藏抽屉') : '当前浏览器仅能暂存收藏');
});

window.addEventListener('storage', (event) => {
  if (event.key !== savesKey && event.key !== null) return;
  saved = readSaved();
  updateSaves();
  document.dispatchEvent(new Event('radar:saves'));
});

const catalogRequests = new Map();

export function loadCatalog(kind) {
  if (!catalogRequests.has(kind)) {
    const request = fetchCatalog(kind).catch((error) => {
      catalogRequests.delete(kind);
      throw error;
    });
    catalogRequests.set(kind, request);
  }
  return catalogRequests.get(kind);
}

async function fetchCatalog(kind) {
  const imports = kind === 'events' ? ['imported-events'] : ['imported-careers-a', 'imported-careers-b'];
  const batches = await Promise.all([kind, ...imports].map(async (name) => {
    const response = await fetch(`/data/${name}.json`);
    if (response.status === 404 && name !== kind) return [];
    if (!response.ok) throw new Error(`Catalog unavailable: ${name}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error(`Invalid catalog: ${name}`);
    return data;
  }));
  const keys = new Set();
  return batches.flat().flatMap((resource) => {
    let url;
    try { url = new URL(resource.url); } catch { return []; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];
    const normalizedUrl = `${url.host.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}${url.search}`.toLowerCase();
    const title = resource.title.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}]/gu, '');
    const identity = kind === 'events' && (resource.start || resource.end)
      ? `${title}/${resource.start || ''}/${resource.end || ''}`
      : `${title}/${normalizedUrl}`;
    if (keys.has(identity)) return [];
    keys.add(identity);
    return [{ ...resource, kind }];
  });
}
