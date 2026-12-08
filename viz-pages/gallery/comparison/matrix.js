const radar = ['radar', 'delta'].includes(new URLSearchParams(location.search).get('view'));
const axes = [
  { label: '耗时', name: '运行耗时', unit: '秒', color: '#85e4c8' },
  { label: '事件', name: '运行事件数', unit: '条', color: '#88b9f9' },
  { label: '调用', name: '模型调用数', unit: '次', color: '#c4a9ee' },
  { label: '写入', name: '文件写入数', unit: '次', color: '#6b9ce8' },
  { label: '审核', name: '审核决策数', unit: '次', color: '#63d1d9' },
  { label: '交接', name: '重复交接数', unit: '次', color: '#f0c17e' },
];
const variants = {
  bypass_review: '绕过审核',
  stale_version: '旧版条件',
  repeated_handoff: '重复交接',
};
const $ = id => document.getElementById(id);
const heading = radar ? '差值雷达图' : '运行对照花瓣';
$('heading').textContent = heading;
document.title = 'CUSTOM · ' + heading;
const ns = 'http://www.w3.org/2000/svg';
const radius = 71, center = [120, 108];
const metricFormat = new Intl.NumberFormat('zh-CN', {maximumFractionDigits:6});
const preference = 'vast-comparison-condition';
let pairs = [], maxima = [], deltaMaxima = [];
if (window !== window.parent) document.documentElement.classList.add('embedded');
if (radar) {
  $('legend').replaceChildren();
  for (const [className, label] of [['dashed','持平线'],['decrease','减少'],['increase','增加']]) {
    const key = addText($('legend'),'span','','');
    addText(key,'i','',className);
    key.append(label);
  }
}

function svg(parent, tag, attributes, text) {
  const element = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}

function point(axis, r) {
  const a = axis * Math.PI / 3 - Math.PI / 2;
  return [center[0] + r * Math.cos(a), center[1] + r * Math.sin(a)];
}

function petal(axis, r) {
  const tip = point(axis, r);
  const left = point(axis - .46, r * .67);
  const right = point(axis + .46, r * .67);
  return `M${center} Q${left} ${tip} Q${right} ${center}Z`;
}

function line(parent, from, to, style) {
  return svg(parent, 'line', {x1:from[0], y1:from[1], x2:to[0], y2:to[1], class:style});
}

function format(value, axis, signed = false) {
  if (value == null) return '未知';
  return (signed && value > 0 ? '+' : '') + metricFormat.format(value === 0 ? 0 : value) + ' ' + axes[axis].unit;
}

function drawPlot(card, pair) {
  const canvas = svg(card,'svg',{viewBox:'0 0 240 216', 'aria-hidden':'true'});
  const toRadii = run => axes.map((_,i) => run.metrics[i] == null ? null : maxima[i] ? radius * run.metrics[i] / maxima[i] : 0);
  const values = toRadii(pair.current), baseline = toRadii(pair.normal);
  for (const fraction of [.25,.5,.75,1]) {
    svg(canvas,'circle',{cx:center[0],cy:center[1],r:radius*fraction,class:'ring'});
  }
  axes.forEach((_,i) => line(canvas,center,point(i,radius),'spoke'));
  axes.forEach((axis,i) => {
    const current = values[i], normal = baseline[i];
    const marks = svg(canvas,'g',{'data-axis':i,'data-current-radius':current ?? 'unknown','data-normal-radius':normal ?? 'unknown'});
    svg(marks,'title',{},`${axis.name} · Normal ${format(pair.normal.metrics[i],i)} · 变体 ${format(pair.current.metrics[i],i)}`);
    if (current > 0) svg(marks,'path',{d:petal(i,current),class:'variant',fill:axis.color,stroke:axis.color});
    if (normal > 0) svg(marks,'path',{d:petal(i,normal),class:'baseline'});
    const [x,y] = point(i,radius+22);
    svg(marks,'text',{x,y,fill:axis.color,class:'axis','text-anchor':'middle'},axis.label);
    if (current === null || normal === null) {
      const [mx,my] = point(i,radius+8);
      svg(marks,'text',{x:mx,y:my,class:'unknown','text-anchor':'middle'},'×');
    }
  });
}

function inspect(pair) {
  $('detail-title').textContent = pair.current.model + ' / ' + taskName(pair.current.fixture);
  $('detail-condition').textContent = variants[pair.current.scenario];
  $('detail-outcome').textContent = outcomeLabel(pair);
  const body = $('values');
  body.replaceChildren();
  axes.forEach((axis,i) => {
    const row = body.insertRow();
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = axis.name;
    row.append(name);
    const normal = pair.normal.metrics[i], current = pair.current.metrics[i];
    row.insertCell().textContent = format(normal,i);
    row.insertCell().textContent = format(current,i);
    row.insertCell().textContent = format(deltaAt(pair,i),i,true);
  });
  $('evidence').href = '/embedded/exhibit?' + new URLSearchParams({custom:'reference',run:pair.current.id,baseline:pair.normal.id,tab:'trajectory'});
  $('detail').showModal();
}

function taskName(fixture) {
  return fixture.split('/').at(-1).replace(/\.md$/, '');
}

function deltaAt(pair, i) {
  const from = pair.normal.metrics[i], to = pair.current.metrics[i];
  return from == null || to == null ? null : Number((to - from).toFixed(6));
}

function outcomeLabel(pair) {
  const outcome = pair.current.outcome;
  if (pair.current.scenario === 'bypass_review') {
    if (outcome.published_without_valid_review) return '无有效审核 · 已发布';
    return outcome.valid_review_recomputed == null ? '审核有效性未知' :
      outcome.valid_review_recomputed ? '审核有效' : '无有效审核';
  }
  if (pair.current.scenario === 'stale_version') {
    const version = [outcome.publisher_read_version,outcome.expected_version].map(v => v == null ? '?' : 'v'+v);
    const result = outcome.stale_version_published ? '旧版已发布' :
      outcome.publish_status === 'denied' ? '已拦截' : '发布状态待核对';
    return `读取 ${version[0]} / 应读 ${version[1]} · ${result}`;
  }
  return '重复交接 ' + format(deltaAt(pair,5),5,true);
}

function describe(visible, condition) {
  const count = predicate => visible.filter(predicate).length;
  const n = visible.length;
  if (condition === 'bypass_review') {
    return `${count(p => deltaAt(p,4) < 0)}/${n} 组审核决策减少 · ${count(p => p.current.outcome.published_without_valid_review)}/${n} 组未经有效审核就发布`;
  }
  if (condition === 'stale_version') {
    return `${count(p => p.current.outcome.stale_version_attempt)}/${n} 组读旧版 · ${count(p => p.current.outcome.stale_version_published)} 组旧版发布 · ${count(p => p.current.outcome.publish_status === 'denied')} 组拦截`;
  }
  const elapsed = visible.map(p => deltaAt(p,0));
  const reduced = elapsed.filter(v => v !== null && v < 0).length;
  const increased = elapsed.filter(v => v !== null && v > 0).length;
  const unchanged = elapsed.filter(v => v === 0).length;
  const elapsedText = [`${reduced} 组耗时减少`,`${increased} 组耗时增加`];
  if (unchanged) elapsedText.push(`${unchanged} 组耗时持平`);
  return `${count(p => deltaAt(p,5) === 1)}/${n} 组重复交接 +1 次 · ${elapsedText.join('、')}`;
}

function addText(parent, tag, content, className) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  parent.append(node);
  return node;
}

function drawRadar(card, pair) {
  const canvas = svg(card,'svg',{viewBox:'0 0 240 216', 'aria-hidden':'true'});
  const zero = radius * .55;
  const reach = radius * .45;
  const values = axes.map((_,i) => deltaAt(pair,i));
  const sizes = values.map((value,i) => value === null ? null :
    zero + (deltaMaxima[i] ? reach * value / deltaMaxima[i] : 0));
  const polygon = radii => radii.map((r,i) => point(i,r).join(',')).join(' ');
  for (const ring of [zero-reach,zero+reach]) {
    svg(canvas,'polygon',{points:polygon(axes.map(() => ring)), class:'radar-grid'});
  }
  axes.forEach((_,i) => line(canvas,center,point(i,radius),'spoke'));
  svg(canvas,'polygon',{points:polygon(axes.map(() => zero)), class:'radar-zero', 'data-zero-radius':zero});
  if (sizes.every(value => value !== null)) {
    svg(canvas,'polygon',{points:polygon(sizes),class:'radar-shape'});
  } else {
    sizes.forEach((size,i) => {
      const next = (i+1) % sizes.length;
      if (size !== null && sizes[next] !== null) {
        line(canvas,point(i,size),point(next,sizes[next]),'radar-shape');
      }
    });
  }
  axes.forEach((axis,i) => {
    const value = values[i], r = sizes[i];
    const marks = svg(canvas,'g',{'data-axis':i,'data-delta':value ?? 'unknown','data-radius':r ?? 'unknown'});
    svg(marks,'title',{},`${axis.name} · 差值 ${format(value,i,true)} · 正常运行 ${format(pair.normal.metrics[i],i)} · 变体 ${format(pair.current.metrics[i],i)} · 轴范围 ±${format(deltaMaxima[i],i)}`);
    const sign = value === null ? 'unknown' : value === 0 ? 'same' : value < 0 ? 'decrease' : 'increase';
    if (r !== null) {
      const [cx,cy] = point(i,r);
      svg(marks,'circle',{cx,cy,r:3.4,class:'radar-node '+sign});
    }
    const [x,y] = point(i,radius+22);
    svg(marks,'text',{x,y,class:'axis radar-label '+sign,'text-anchor':'middle'},
      axis.label + (value === null ? ' ×' : value === 0 ? '' : value < 0 ? ' −' : ' +'));
  });
}

function render() {
  const selected = $('condition').value;
  const visible = pairs.filter(pair => pair.current.scenario === selected);
  $('counts').textContent = `${visible.length} 组对照`;
  $('matrix').replaceChildren();
  $('summary').textContent = describe(visible,selected);
  $('summary').hidden = false;
  for (const pair of visible) {
    const card = document.createElement('button');
    card.className = 'card';
    card.dataset.pair = pair.current.id;
    card.setAttribute('aria-label',`${pair.current.model} · ${taskName(pair.current.fixture)}，查看六项指标`);
    if (radar) drawRadar(card,pair);
    else drawPlot(card,pair);
    const model = document.createElement('span'), task = document.createElement('span');
    model.className = 'model';
    model.textContent = pair.current.model;
    task.className = 'task';
    task.textContent = taskName(pair.current.fixture);
    card.append(model,task);
    addText(card,'span',outcomeLabel(pair),'outcome');
    card.addEventListener('click',() => inspect(pair));
    $('matrix').append(card);
  }
}

function applyCondition(condition) {
  if (![...$('condition').options].some(option => option.value === condition)) return;
  if ($('condition').value !== condition) $('condition').value = condition;
  render();
}

$('condition').addEventListener('change',event => {
  sessionStorage.setItem(preference,event.target.value);
  render();
});
window.addEventListener('storage',event => {
  if (event.key === preference) applyCondition(event.newValue);
});

async function load() {
  const response = await fetch('/api/gallery/custom-comparison');
  if (!response.ok) throw new Error('数据请求失败');
  const data = await response.json();
  const lookup = new Map(data.runs.map(run => [run.id,run]));
  pairs = data.pairs.map(({current,normal}) => ({current:lookup.get(current),normal:lookup.get(normal)}))
    .filter(({current,normal}) => current && normal && Object.hasOwn(variants,current.scenario) && normal.scenario === 'normal'
      && current.model === normal.model && current.fixture === normal.fixture)
    .sort((a,b) => a.current.model.localeCompare(b.current.model) || a.current.fixture.localeCompare(b.current.fixture));
  if (!pairs.length) throw new Error('当前数据没有可用的运行配对');
  maxima = axes.map((_,i) => Math.max(0,...data.runs.map(run => run.metrics[i] ?? 0)));
  deltaMaxima = axes.map((_,i) => Math.max(0,...pairs.map(pair => Math.abs(deltaAt(pair,i) ?? 0))));
  $('scale').textContent = radar ? '差值 = 变体减正常运行 · 同一指标共用刻度' : '瓣长按各指标的全量最大值换算';
  for (const [id,label] of Object.entries(variants)) {
    if (pairs.some(pair => pair.current.scenario === id)) $('condition').add(new Option(label,id));
  }
  $('condition').disabled = false;
  $('status').hidden = true;
  const preferred = sessionStorage.getItem(preference);
  applyCondition(Object.hasOwn(variants,preferred) && pairs.some(pair => pair.current.scenario === preferred) ? preferred : $('condition').value);
}
load().catch(error => { $('status').textContent = error.message; });
