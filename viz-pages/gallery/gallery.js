const routes = {
  plumes: '/signals/?view=plumes',
  river: '/signals/?view=river',
  week: '/signals/?view=week',
  terrain: '/signals/?view=terrain',
  rings: '/signals/?view=rings',
  rain: '/signals/?view=rain',

  storyline: '/embedded/storyline',
  alluvial: '/embedded/alluvial',
  roles: '/embedded/exhibit?view=roles',
  chord: '/embedded/exhibit?view=chord',
  'agent-network': '/embedded/exhibit?mc1=reference',
  heatmap: '/embedded/exhibit?mc2=reference',
  petals: '/comparison/?view=petals',
  radar: '/comparison/?view=radar',
};
const captions = {
  plumes: ['贡献羽谱','选中智能体，对照峰值期与常规期的组内贡献。'],
  river: ['信息河','每颗珠点代表一条消息，选择角色或时段可筛选。'],
  week: ['七日走势','拖动游标，同步比较七天内同一小时的操作差额。'],
  terrain: ['活动地形','移动时间截面，比较文件操作与任务派发次数。'],
  rings: ['任务双环','外环为智能体，内环为接收人。点击节点锁定任务关系。'],
  rain: ['雨云分布','比较峰值期与常规期的小时分布，移动游标读取累计占比。'],

  storyline: ['危机故事线','每条线代表一个角色，沿时间排列发言。'],
  alluvial: ['日志流向','色带连接执行者、操作和对象，橙色表示未记录执行者。'],
  roles: ['发言排名','位置表示发言名次，线宽表示公开发言占比。'],
  chord: ['部门邮件往来','带宽表示收件记录数，箭头指向收件方。'],
  'agent-network': ['Agent 沟通网络','实线表示回复，虚线表示正文点名。'],
  heatmap: ['活动热力图','每格是一类操作在一个时段的次数，颜色越深次数越多。'],
  petals: ['运行对照花瓣','瓣越长，数值越大。实色表示变体，虚线表示正常运行。'],
  radar: ['差值雷达图','虚线表示持平。圆点在虚线外表示增加，在虚线内表示减少。'],
};
const links = [...document.querySelectorAll('nav [data-chart]')];
const stage = document.querySelector('#stage');
const external = document.querySelector('#standalone');
const frames = new Map();

function show() {
  const requested = new URLSearchParams(location.search).get('chart');
  const chart = requested === 'delta' ? 'radar' : Object.hasOwn(routes, requested) ? requested : 'storyline';
  for (const link of links) {
    if (link.dataset.chart === chart) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.querySelector('nav [aria-current]')?.scrollIntoView({block:'nearest', inline:'nearest'});
  const [title, guide] = captions[chart];
  document.querySelector('#chart-title').textContent = title;
  document.querySelector('#chart-guide').textContent = guide;
  external.href = routes[chart];
  if (!frames.has(chart)) {
    const frame = document.createElement('iframe');
    frame.title = links.find(link => link.dataset.chart === chart).textContent.trim();
    frame.src = routes[chart];
    if (chart === 'alluvial') {
      frame.addEventListener('load', () => {
        frame.contentWindow.onDrillDownToMarey = postId => {
          if (['373902', '27290', '98591'].includes(String(postId))) {
            window.open('/evidence/marey/?post=' + encodeURIComponent(postId), '_blank', 'noopener');
          }
        };
      });
    }
    frames.set(chart, frame);
    stage.append(frame);
  }
  for (const [key, frame] of frames) frame.hidden = key !== chart;
}

for (const link of links) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.getAttribute('aria-current') !== 'page') history.pushState(null, '', link.href);
    show();
  });
}
window.addEventListener('popstate', show);
show();
