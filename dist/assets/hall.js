import { dayKey, icon, loadCatalog, mountChrome, notice, readLocal, resourceLink, resourceStatus, writeLocal } from './common.js';

const main = document.querySelector('#main');
const storageKey = 'opportunity-radar:daily-pack:v1';
const dailyLimit = 10;
const packs = {
  events: { name: '活动卡包', icon: 'calendar', browse: '/', label: '看看活动' },
  careers: { name: '职业卡包', icon: 'briefcase', browse: '/?view=careers', label: '捞捞实习' },
};
const pools = {};
const memory = {};
let kind = new URLSearchParams(location.search).get('pack') === 'careers' ? 'careers' : 'events';
let today = dayKey();
let stageRequest = 0;

mountChrome('hall');

function checkDate() {
  const current = dayKey();
  if (current === today) return false;
  today = current;
  delete memory.events;
  delete memory.careers;
  return true;
}

function dailyRecords() {
  const stored = readLocal(storageKey, {})?.[today] || {};
  return Object.fromEntries(Object.keys(packs).map((key) => {
    const value = stored[key] || memory[key];
    return [key, Array.isArray(value) ? value : value?.ids ? [value] : []];
  }));
}

function remainingDraws(records = dailyRecords()) {
  return Math.max(0, dailyLimit - Object.values(records).flat().length);
}

function recordedDraw(rounds, index) {
  const draw = rounds[index ?? rounds.length - 1];
  if (!draw || !Array.isArray(draw.ids) || !Array.isArray(draw.revealed) || new Set(draw.ids).size !== 3 || draw.ids.length !== 3) return null;
  return draw;
}

function findDraw(key, index) {
  const draw = recordedDraw(dailyRecords()[key], index);
  const deck = pools[key]?.byId;
  if (!draw || !deck || !draw.ids.every((id) => deck.has(id))) return null;
  return { ...draw, cards: draw.ids.map((id) => deck.get(id)) };
}

function updateDraw(key, index, updates) {
  const records = dailyRecords();
  records[key][index] = { ...records[key][index], ...updates };
  memory[key] = records[key];
  const success = writeLocal(storageKey, { [today]: records });
  if (!success) notice('本次抽卡仅在当前页面保存');
  updatePackLabels();
}

function drawThree(key, rounds) {
  const available = pools[key].resources.filter((resource) => {
    const status = resourceStatus(resource, today);
    return !['已结束', '报名截止', '仅限受邀', '开放待核对', '资料入口'].includes(status)
      && !resource.access?.includes('受邀') && (!resource.deadline || resource.deadline >= today);
  });
  if (available.length < 3) return [];
  const seen = new Set(rounds.flatMap((round) => round.ids));
  return Array.from({ length: 3 }, () => {
    const unseen = available.filter((resource) => !seen.has(resource.id));
    const tier = unseen.length ? unseen : available;
    const [chance] = crypto.getRandomValues(new Uint32Array(1));
    const resource = tier[chance % tier.length];
    available.splice(available.indexOf(resource), 1);
    return resource;
  });
}

function displayCard(resource) {
  return {
    id: resource.id,
    name: resource.title,
    role: resource.category,
    grade: resource.organization,
    major: resource.city || resource.region || '',
    track: resource.field || resource.format || '',
  };
}

function attachStage(key) {
  const pack = packs[key];
  const mount = document.querySelector('#stage-root');
  const rounds = dailyRecords()[key];
  if (!rounds.length && !remainingDraws()) {
    mount.innerHTML = '<section class="empty panel"><h2>今天的 10 次开包已用完</h2><p>切换卡包可以查看刚才的卡片。北京时间零点恢复次数。</p></section>';
    return;
  }
  let roundIndex = rounds.length - 1;
  const frame = document.createElement('iframe');
  frame.className = 'opportunity-stage';
  frame.title = `${pack.name}撕卡展台`;
  frame.dataset.scope = `opportunity-radar:${key}`;
  frame.dataset.kind = key;
  frame.dataset.heading = pack.name;
  frame.dataset.pool = `${pools[key].resources.length} 条${key === 'events' ? '活动' : '职业'}资源`;
  frame.dataset.enrollLabel = pack.label;
  frame.enroll = () => location.assign(pack.browse);
  const openRound = () => {
    checkDate();
    if (!frame.isConnected) throw new Error('卡包已切换，请从当前卡包继续。');
    const records = dailyRecords();
    if (!remainingDraws(records)) throw new Error('今天的 10 次开包已用完，零点恢复次数。');
    const cards = drawThree(key, records[key]);
    if (cards.length !== 3) throw new Error('当前可抽取的资源少于三条，请稍后再试。');
    roundIndex = records[key].length;
    updateDraw(key, roundIndex, { ids: cards.map((resource) => resource.id), revealed: [], skins: [] });
    return cards.map(displayCard);
  };
  frame.drawTeammates = async () => navigator.locks ? navigator.locks.request(storageKey, openRound) : openRound();
  frame.remainingDraws = () => remainingDraws();
  frame.getTodayHand = () => {
    const draw = findDraw(key, roundIndex);
    return draw ? { cards: draw.cards.map(displayCard), skins: draw.skins, revealed: draw.revealed } : null;
  };
  frame.recordSkins = (skins) => updateDraw(key, roundIndex, { skins });
  frame.onResourceReveal = (id) => {
    const draw = findDraw(key, roundIndex);
    if (draw?.ids.includes(id) && !draw.revealed.includes(id)) updateDraw(key, roundIndex, { revealed: [...draw.revealed, id] });
  };
  frame.openTeammate = (id) => {
    const draw = findDraw(key, roundIndex);
    const resource = draw?.revealed.includes(id) && draw.cards.find((entry) => entry.id === id);
    if (!resource) return false;
    location.assign(resourceLink(resource, 'hall'));
    return true;
  };
  frame.src = '/pack/stage/index.html';
  mount.replaceChildren(frame);
}

async function showStage(key) {
  const request = ++stageRequest;
  checkDate();
  updatePackLabels();
  if (!pools[key]) {
    const mount = document.querySelector('#stage-root');
    mount.innerHTML = '<p class="empty loading" role="status">正在装填卡包…</p>';
    try {
      const resources = await loadCatalog(key);
      pools[key] ??= { resources, byId: new Map(resources.map((resource) => [resource.id, resource])) };
    } catch {
      if (request === stageRequest) {
        mount.innerHTML = '<section class="empty panel"><h2>卡池暂时无法读取</h2><button class="button accent" type="button" data-reload>重新加载</button></section>';
      }
      return;
    }
    if (request !== stageRequest) return;
    checkDate();
    updatePackLabels();
  }
  attachStage(key);
}

function updatePackLabels() {
  const records = dailyRecords();
  document.querySelector('#pack-date').textContent = today.replaceAll('-', '.');
  document.querySelector('#daily-count').textContent = `今日剩余 ${remainingDraws(records)} / ${dailyLimit} 次`;
  document.querySelectorAll('[data-pack]').forEach((button) => {
    const key = button.dataset.pack;
    const draw = recordedDraw(records[key]);
    const deck = pools[key]?.byId;
    button.setAttribute('aria-pressed', key === kind);
    button.querySelector('.pack-drawn').hidden = !draw || Boolean(deck && !draw.ids.every((id) => deck.has(id)));
  });
}

main.addEventListener('click', (event) => {
  if (event.target.closest('[data-reload]')) { showStage(kind); return; }
  const button = event.target.closest('[data-pack]');
  if (!button) return;
  const advanced = checkDate();
  if (kind === button.dataset.pack && !advanced) return;
  kind = button.dataset.pack;
  history.replaceState(null, '', kind === 'careers' ? '?pack=careers' : location.pathname);
  showStage(kind);
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && checkDate()) {
    showStage(kind);
  }
});

window.addEventListener('storage', (event) => {
  if (event.key !== storageKey || !document.querySelector('#daily-count')) return;
  updatePackLabels();
  document.querySelector('.opportunity-stage')?.refreshDailyActions?.();
});

main.innerHTML = `<header class="hall-bar"><div class="hall-label"><h1>佛系大厅</h1><span id="pack-date"></span></div>
  <div class="pack-switch" role="group" aria-label="选择卡包">${Object.entries(packs).map(([key, pack]) => `<button type="button" data-pack="${key}">${icon(pack.icon)} ${pack.name}<span class="pack-drawn" hidden>${icon('check')}</span></button>`).join('')}</div>
  <p class="hall-rules"><span id="daily-count" role="status"></span><span class="per-pack"> · 每包 3 张</span></p></header>
  <div id="stage-root"></div>`;
showStage(kind);
