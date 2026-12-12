"""Generate the six interactive gallery scenes from the local challenge snapshot."""
from pathlib import Path
from collections import Counter
from math import sin, cos, tau, pi, ceil, log2, exp, sqrt, degrees
import html, statistics, json
base = Path(__file__).resolve().parents[2] / 'data/process/official_data'

def records(dataset):
    with (base / dataset / 'events.jsonl').open(encoding='utf8') as source:
        for row in source:
            yield json.loads(row)
A = sorted(records('MC1'), key=lambda e: e['timestamp'])
(hours, act, kind, edges) = (Counter(), Counter(), Counter(), Counter())
dates = set()
scenes = {}

def group(**attrs):
    """Attach stable interaction keys to groups instead of relying on SVG order."""
    add('<g ' + ' '.join((f'data-{k}="{html.escape(str(v), quote=True)}"' for (k, v) in attrs.items())) + '>')

def close():
    add('</g>')

def mark(**attrs):
    s[-1] = s[-1].replace(' ', ' ' + ' '.join((f'data-{k}="{html.escape(str(v), quote=True)}"' for (k, v) in attrs.items())) + ' ', 1)

def name(x):
    return x.split(':')[-1].replace('_', ' ').title()
for e in records('MC2'):
    a = e['actor_id'] or ''
    t = e['event_type']
    d = e['timestamp'][:10]
    dates.add(d)
    g = 0 if 'file' in t else 2 if 'task' in t else 3 if t in ('check_in', 'check_access', 'enter_room') else 4 if 'post' in t else 1
    hours[d, int(e['timestamp'][11:13]), g] += 1
    if ':agent:' not in a:
        continue
    a = name(a)
    act[a] += 1
    k = 0 if 'file' in t else 1 if 'task' in t else 2 if 'email' in t or t in ('sent', 'received') else 3
    kind[a, d, k] += 1
    for r in e['relationships']:
        if r['relation'] == 'queue_target_person':
            edges[a, name(r['entity_id'])] += 1
ds = sorted(dates)
names = [a for a, _ in act.most_common(5)]
C = '#62e4d1'
B = '#75abff'
V = '#b79aff'
Y = '#ffc071'
R = '#ff7866'
W = '#e8f2fd'
M = '#91a9c3'
G = '#25384c'
bg = '#091421'

def add(v):
    s.append(v)

def tx(x, y, v, c=W, z=15, h='start', w=450):
    add(f'<text x="{x}" y="{y}" fill="{c}" font-size="{z}" text-anchor="{h}" font-weight="{w}">{html.escape(str(v))}</text>')

def path(d, c, w=1, f='none', o=1):
    add(f'<path d="{d}" stroke="{c}" stroke-width="{w}" fill="{f}" opacity="{o}"/>')

def ln(x, y, u, v, c=G, w=1, o=1):
    path(f'M{x} {y}L{u} {v}', c, w, 'none', o)

def dot(x, y, r, c, o=1):
    add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" opacity="{o}"/>')

def box(x, y, w, h, c=G, r=5, o=1, stroke='none'):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" opacity="{o}" stroke="{stroke}"/>')

def ring(x, y, r, c, w=1, o=1):
    add(f'<circle cx="{x}" cy="{y}" r="{r}" stroke="{c}" stroke-width="{w}" fill="none" opacity="{o}"/>')

def init(h):
    global s
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="{h}" viewBox="0 0 1500 {h}" font-family="PingFang SC,Arial" style="font-variant-numeric:tabular-nums"><defs><radialGradient id="bg"><stop stop-color="#12283a"/><stop offset="1" stop-color="#08121e"/></radialGradient>']
    for (i, c) in enumerate([C, B, V, R, Y]):
        add(f'<linearGradient x2="0" y2="1" id="g{i}"><stop stop-color="{c}" stop-opacity=".7"/><stop offset="1" stop-color="{c}" stop-opacity=".04"/></linearGradient>')
    add('</defs>')
    box(0, 0, 1500, h, 'url(#bg)', 0)
    tech()

def finish(key, **data):
    add('</svg>')
    scenes[key] = dict(svg=''.join(s), **data)

def line(p, c, w=1, o=1):
    path('M' + ' L'.join((f'{x:.2f} {y:.2f}' for (x, y) in p)), c, w, 'none', o)

def center(x, y, t, c=W, z=15):
    tx(x, y, t, c, z, 'middle', 550)

def tech():
    add('<defs>\n <pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="#91deff" opacity=".16"/></pattern>\n <linearGradient id="metal" x1="0" y1="0" x2=".4" y2="1"><stop stop-color="#fff"/><stop offset=".38" stop-color="#b2d0e4"/><stop offset=".74" stop-color="#53738e"/><stop offset="1" stop-color="#22435b"/></linearGradient>\n <linearGradient id="glass" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="#315a76"/><stop offset=".44" stop-color="#0b2036"/><stop offset="1" stop-color="#030c1b"/></linearGradient>\n <radialGradient id="halo"><stop stop-color="#37eddd" stop-opacity=".27"/><stop offset="1" stop-color="#209ddf" stop-opacity="0"/></radialGradient>\n <filter id="glow" x="-90%" y="-90%" width="280%" height="280%"><feGaussianBlur stdDeviation="3"/></filter>\n </defs>')
    box(0, 0, 1500, 1050, 'url(#grid)', 0)

def ticks(x, y, r, n, c):
    for j in range(n):
        t = tau * j / n
        h = r + (7 if j % 5 == 0 else 3)
        ln(x + r * cos(t), y + r * sin(t), x + h * cos(t), y + h * sin(t), c, 1.4 if j % 5 == 0 else 1, 0.58 if j % 5 == 0 else 0.22)

def ico(x, y, r, i, bot=True):
    c = [C, B, V, Y, '#fc98a3', '#9feaff', '#8fe5ad'][i % 7]
    i = i % 7
    dot(x, y, r * 1.8, 'url(#halo)')
    dot(x, y, r + 2, bg)
    ring(x, y, r + 2, c, 1, 0.6)
    dot(x, y, r, c, 0.12)
    add(f'<g transform="translate({x},{y}) scale({r / 32})" stroke-linecap="round" stroke-linejoin="round">')
    if bot:
        if i in (0, 3, 5):
            ln(0, -12, 0, -24, c, 2)
            dot(0, -24, 3, c)
            dot(0, -24, 6, c, 0.24)
        for k in [-1, 1]:
            if i in (1, 2, 4, 6):
                path(f'M{k * 12} -10 L{k * 21} -22 L{k * 19} -4Z', c, 1, 'url(#metal)')
            box(k * 21 - 3, -5, 6, 13, c, 3)
            box(k * 21 - 2, -3, 4, 8, W, 2, 0.5)
        box(-21, -16, 42, 35, 'url(#metal)', [15, 9, 8, 12, 16, 10, 13][i], 1, '#c5e9f5')
        box(-18, -11, 36, 24, 'url(#glass)', 10, 1, '#42657d')
        path('M-14 -5 Q-9 -12 8 -8', W, 1, 'none', 0.4)
        for k in [-1, 1]:
            x1 = k * 7
            if i in [0, 4]:
                box(x1 - 2.3, -4, 4.6, 10, c, 2.3)
            elif i in (1, 5):
                path(f'M{x1 - 4} 3 q4 -8 8 0', c, 2.7)
            elif i == 2:
                ln(x1 - 3, 0 - 2 * k, x1 + 3, 0 + 2 * k, c, 3)
            elif i == 3:
                ring(x1, 0, 4, c, 2)
                dot(x1, 0, 1.1, W)
            else:
                dot(x1, 0, 3, c)
            dot(x1, 1, 7, c, 0.12)
        if i != 2:
            path('M-2 6 Q0 8 2 6', c, 1.2)
        box(-6, 15, 12, 2, c, 1)
    else:
        dot(0, -7, 10, 'url(#metal)')
        path('M-18 17Q-17 5 0 5Q17 5 18 17Q0 29 -18 17', 'none', 0, c)
    add('</g>')

def legend(x, y, t, c):
    dot(x, y - 5, 5, c)
    tx(x + 12, y, t, M, 15)
peak = sorted(ds, key=lambda d: -sum((hours[d, h, g] for h in range(24) for g in range(5))))[:3]
reg = [d for d in ds if d not in peak]


# 贡献羽谱
init(805)
tx(33, 44, '09', V, 18)
tx(75, 45, '五位智能体贡献羽谱', W, 21)
tx(1460, 45, '羽长为组内占比，中心为五人合计', M, 16, 'end')
for (j, t) in enumerate(['文件操作', '任务派发', '其他操作']):
    legend(481 + j * 147, 94, t, [Y, V, C][j])
ln(480, 106, 567, 106, Y, 2)
ln(750, 155, 750, 535)
vals = []
for (idx, period) in enumerate([peak, reg]):
    x = 392 + idx * 717
    y = 331
    data = [[sum((kind[a, d, k] for d in period for k in ks)) for ks in [(0,), (1,), (2, 3)]] for a in names[:5]]
    vals.append(data)
    sums = list(map(sum, zip(*data)))
    ticks(x, y, 164, 100, M)
    dot(x, y, 245, 'url(#halo)')
    ring(x, y, 47, C, 1, 0.47)
    for f in [0, 0.2, 0.4, 0.6, 0.8, 1]:
        ring(x, y, 50 + 113 * f, G)
        center(x, y + 54 + 113 * f, str(int(f * 50)) + '%' if f else '', M, 11)
    center(x, y - 2, f'{sum(sums):,}', W, 25)
    center(x, y + 21, ['峰值 3 天', '常规 67 天'][idx], M)
    for (i, a) in enumerate(names[:5]):
        t = i * tau / 5 - pi / 2
        u = x + 207 * cos(t)
        v = y + 207 * sin(t)
        ln(x + 172 * cos(t), y + 172 * sin(t), u, v, C, 1, 0.55)
        group(agent=i)
        ico(u, v, 29, i)
        center(u + 76 * (i == 0), v + 50 - 50 * (i == 0), a.split()[0], Y if i == 3 else W, 14)
        center(u + 76 * (i == 0), v + 66 - 50 * (i == 0), a.split()[1], M, 12)
        close()
        for (j, c) in enumerate([Y, V, C]):
            group(feather=i, metric=j, period=idx)
            q = t + (j - 1) * 0.209
            h = 226 * data[i][j] / max(1, sums[j])
            add(f'<g transform="translate({x} {y}) rotate({degrees(q) + 90})">')
            path(f'M-5 -51 C-12 {-51 - h * 0.7} -9 {-51 - h * 0.92} 0 {-51 - h} Q15 {-51 - h * 0.86} 5 -51Z', c, 0.9, 'url(#g' + str([4, 2, 0][j]) + ')', 1) if h > 1 else dot(0, -51, 1, c)
            ln(0, -51, 0, -51 - h, c, 0.9, 0.9)
            for n in range(1, int(h / 6)):
                a = -51 - n * 6
                w = 6 * sin(n * 6 * pi / h) ** 0.55
                for side in [-1, 1]:
                    ln(0, a, w * side, a - 4, c, 0.65, 0.67)
            add('</g>')
            close()
for selected in range(5):
    group(panel=selected)
    box(0, 591, 1500, 214, '#112136')
    tx(42, 625, names[selected] + '    /    同位对照', W, 19)
    ln(0, 644, 1500, 644)
    ln(750, 644, 750, 805)
    for (j, data) in enumerate(vals):
        x = j * 750 + 47
        ico(x, 681, 17, selected)
        tx(x + 33, 688, ['峰值期', '常规期'][j], C, 18)
        for (k, t) in enumerate(['文件操作', '任务派发', '其他操作']):
            u = x + 230 * k
            tx(u, 725, t, M)
            tx(u, 756, f'{data[selected][k]:,}', W, 21)
            tx(u, 781, '组内占比  %.1f%%' % (100 * data[selected][k] / max(1, sum((row[k] for row in data)))), M, 13)
    close()
finish('plumes', names=names[:5], values=vals)


# 信息河
init(680)

def river(t, k):
    a = 0.59 + (0.5 - t) * 6.5
    if t <= 0.5:
        return (427 + (235 + 13 * k) * cos(a), 205 + (145 + 13 * k) * sin(a))
    a = pi + 0.59 + (t - 0.5) * 6.39
    return (427 + 680 * cos(0.59) + (445 - 13 * k) * cos(a), 205 + 422 * sin(0.59) + (277 - 13 * k) * sin(a))
pal = [C, R, Y, '#8fb7ff', V, '#67c1ad', '#f2a673', M]
dates1 = sorted(set((e['timestamp'][:10] for e in A)))
batches = [dates1[:3], dates1[3:6], dates1[6:9], dates1[9:12], dates1[12:-1]]
groups = [[e for e in A if e['timestamp'][:10] in group] for group in batches] + [[e for e in A if e['timestamp'][:10] == dates1[-1] and a <= int(e['timestamp'][11:13]) < b] for (a, b) in [(0, 12), (12, 17), (17, 24)]]
messages = []
for k in range(12):
    line([river(i / 500, k) for i in range(501)], M, 0.85, 0.44)
at = 0
for (j, g) in enumerate(groups):
    l = (len(g) / len(A) + 0.077) / 1.616
    c = pal[j]
    lab = batches[j][0][5:] if j < 5 else ['06-05 上午', '12:00', '17:00'][j - 5]
    for k in range(12):
        dot(*river(at, k), 4.2, c)
        line([river(at + l * 0.19 * (0.6 + 0.4 * sin(k * 3)) * q / 12, k) for q in range(13)], c, 3, 0.7)
    for (n, e) in enumerate(g):
        messages.append([e['timestamp'], e['raw']['agent_label'], e['raw']['content'], e['source_record_id'], e['event_type']])
        dot(*river(at + l * (0.05 + 0.93 * (n // 12) / max(1, ceil(len(g) / 12))), n % 12), 2.1, c, 0.9)
        mark(msg=len(messages) - 1, stage=j)
    (x, y) = river(at, 0 if at < 0.5 else 11)
    center(x - (26 if j == 7 else 0) + (14 if j == 0 else 0), y + (-17 if at < 0.5 else 26), lab, c, 14)
    group(phase=j)
    legend(130 + j * 164, 647, lab + ' · ' + str(len(g)), c)
    close()
    at += l
ticks(439, 194, 87, 60, M)
dot(439, 194, 128, 'url(#halo)')
center(439, 206, '信 息 河', C, 42)
center(439, 246, f'MC1   ·   {len(A)} 条消息', M, 17)
ln(356, 222, 524, 222, C)
roles = Counter((e['raw']['agent_label'] for e in A))
for (j, ((agent, n), (x, y))) in enumerate(zip(roles.most_common(), [(132, 516), (292, 541), (453, 560), (615, 535), (800, 72), (1042, 55), (1267, 82)])):
    group(role=agent)
    ico(x, y, 30, j)
    ticks(x, y, 38, 40, M)
    center(x, y + 60, agent.replace('-Agent', '') + '   ' + str(n), W, 14)
    close()
(x, y) = (1010, 432)
dot(x, y, 170, 'url(#halo)')
for i in range(6):
    add(f'<ellipse cx="1010" cy="{510 + i * 6}" rx="{97 - i * 9}" ry="{15 - i}" fill="none" stroke="{C}" opacity="{0.6 - 0.08 * i}"/>')
path('M930 410 L956 512 H1064 L1090 410Z', 'none', 0, 'url(#g0)', 0.15)
for sign in [-1, 1]:
    for j in range(4):
        u = sign * (111 + 16 * j)
        v = y - 60 + 31 * j
        path(f'M1010 {y}h{u * 0.6}L{1010 + u * 0.85} {v}H{1010 + u}', C, 1, 'none', 0.43)
        dot(1010 + u, v, 2.6, C)
group(crisis=1)
ico(1010, 430, 61, 0)
ticks(1010, 430, 70, 80, C)
center(1010, 575, f'06.05    /    危机日    ·    {sum(map(len,groups[5:]))} 条消息', W, 16)
close()
finish('river', messages=messages)


# 七日走势
init(652)
ln(0, 2, 1500, 2, V, 3)
ico(51, 43, 19, 1)
tx(90, 55, '七日走势总览', W, 28)
tx(32, 85, '每小时文件操作数减去任务派发数   ·   UTC', M)
for (j, t) in enumerate(['文件更多', '任务更多']):
    legend(1240 + 120 * j, 55, t, [B, R][j])
tx(32, 118, '共用游标', W)
mark(field='time')
dates3 = ds[5:12]

def diff(d):
    return [hours[d, h, 0] - hours[d, h, 2] for h in range(24)]
lim = ceil(max((abs(v) for d in dates3 for v in diff(d))) / 10) * 10
vs = []
for j in range(8):
    x = 30 + j % 4 * 363
    y = 137 + j // 4 * 237
    box(x, y, 350, 224, '#102134' if j < 7 else '#233052', 5, 1, V if j == 0 else G)
    if j == 7:
        tx(x + 19, y + 61, '文件操作更多', M)
        mark(field='summary')
        tx(x + 19, y + 116, str(sum((v > 0 for v in vs))), V, 46)
        mark(field='positive')
        tx(x + 60, y + 115, '/ 7 天', W, 20)
        ln(x + 20, y + 136, x + 330, y + 136, M)
        for (k, t) in enumerate(['文件多', '持平', '任务多']):
            tx(x + 20 + k * 100, y + 170, t, M)
            tx(x + 20 + k * 100, y + 198, sum(((v > 0) - (v < 0) == 1 - k for v in vs)), W, 20)
            mark(count=k)
        break
    d = dates3[j]
    v = diff(d)
    vs.append(v[10])
    tx(x + 13, y + 29, d[5:], W, 18)
    tx(x + 13, y + 52, '文件 − 任务', M, 13)
    tx(x + 335, y + 43, f'{v[10]:+} 条', C, 17, 'end')
    mark(day=j)
    u = x + 53
    z = y + 121
    box(u, z - 50, 273, 50, B, 0, 0.09)
    box(u, z, 273, 50, R, 0, 0.07)
    for k in [-1, 0, 1]:
        tx(u - 6, z + k * 50 + 4, -k * lim, M, 11, 'end')
    ln(u, z, u + 273, z, M, 0.6)
    ln(u + 118.7, z - 51, u + 118.7, z + 52, V, 1)
    mark(cursor=j)
    for (h, val) in enumerate(v):
        px = u + h * 273 / 23
        py = z - val * 50 / lim
        co = B if val >= 0 else R
        if h:
            ln(*last, px, py, co, 2)
        dot(px, py, 4 if h == 10 else 2.2, co)
        mark(hour=h)
        last = (px, py)
    box(u - 6, z - 55, 285, 110, 'transparent')
    mark(trend=j)
    tx(u, y + 187, '00', M, 11)
    tx(u + 274, y + 187, '23', M, 11, 'end')
    tx(x + 14, y + 212, '全天差额', M, 13)
    tx(x + 330, y + 212, f'{sum(v):+} 条', W, 14, 'end')
tx(32, 635, '各日共用纵轴和小时刻度   ·   竖线对应同一小时', M)
finish('week', days=dates3, series=[diff(d) for d in dates3])


# 活动地形
init(1015)
tx(36, 62, '文件与任务 · 活动地形', W, 28)
ln(36, 96, 1465, 96)
ln(36, 141, 1465, 141)
tx(1460, 125, '05-12  UTC', M, 16, 'end')
for (i, t) in enumerate(['文件操作', '任务派发']):
    legend(42 + i * 146, 176, t, [B, R][i])
    ico(1210 + i * 142, 50, 20, i)
    tx(1242 + i * 142, 55, t, [B, R][i])
v = diff(ds[4])[2:18]

def val(t):
    """Shape-preserving Hermite interpolation between observed hourly differences."""
    i = min(14, int(t))
    r = t - i

    def slope(j):
        if j <= 0 or j >= 15:
            return 0
        (a, b) = (v[j] - v[j - 1], v[j + 1] - v[j])
        return 2 * a * b / (a + b) if a * b > 0 else 0
    return v[i] + (v[i + 1] - v[i]) * r * r * (3 - 2 * r) + r * (1 - r) * ((1 - r) * slope(i) - r * slope(i + 1))

def pt(t, k, z=0):
    return (147 + 71 * t + 150 * k, 505 + 8 * t - 182 * k - z * 0.079)

def poly(p, c, o=1):
    path('M' + 'L'.join((f'{x:.1f} {y:.1f}' for (x, y) in p)) + 'Z', c, 0.6, c, o)
group(surface=1)
corn = [pt(t, k) for (t, k) in [(0, 0), (15, 0), (15, 1), (0, 1)]]
poly(corn, '#132c42', 0.9)
for i in range(16):
    ln(*pt(i, 0), *pt(i, 1), '#365979', 0.7)
for i in range(11):
    ln(*pt(0, i / 10), *pt(15, i / 10), '#365979', 0.7)
for j in range(0, 3001, 500):
    (x, y) = pt(0, 0, j)
    tx(x - 14, y, j, M, 13, 'end')
    ln(x, y, x + 7, y, M)
ln(*pt(0, 0), *pt(0, 0, 3000), M)

def surf(t, k):
    """Only the centre ridge is quantitative. Depth tapers toward both edges."""
    return pt(t, k, abs(val(t)) * sin(pi * k) ** 1.38)

def curve(k):
    return 'M' + 'L'.join(('%.2f %.2f' % surf(j / 16, k) for j in range(241)))
add('<defs><linearGradient id="heat" gradientUnits="userSpaceOnUse" x1="222" y1="414" x2="1287" y2="414">')
for i in range(151):
    t = i / 10
    z = val(t)
    weights = [exp(-((t - m) * 1.65) ** 2) for m in range(16)]
    f = 0.18 + 0.82 * sum((w for (w, delta) in zip(weights, v) if delta > 0)) / sum(weights)
    g = min(1, abs(z) / max(1,max(map(abs,v))))
    rgb = [round((1 - f) * a + f * (b * (1 - g) + d * g)) for (a, b, d) in zip((248, 123, 121), (44, 117, 213), (82, 250, 223))]
    add(f'<stop offset="{i / 150:.5f}" stop-color="rgb({rgb[0]},{rgb[1]},{rgb[2]})"/>')
add('</linearGradient></defs>')
for j in range(120, -1, -1):
    k = j / 120
    p = curve(k)
    d = p + ' L' + '%.2f %.2f' % pt(15, 0) + ' L147 505Z'
    add(f'<defs><linearGradient id="h{j}" href="#heat" gradientTransform="translate({150 * (k - 0.5)},0)"/></defs>')
    path(d, 'none', 0, f'url(#h{j})')
    path(d, 'none', 0, '#071633', 0.26 + 0.62 * abs(2 * k - 1) ** 1.15)
    if j % 4 == 0:
        path(p, '#b0f2ff', 0.8, 'none', 0.17)
group(mesh=1)
for t in [i / 3 for i in range(46)]:
    line([surf(t, j / 100) for j in range(51)], '#bdfffe', 0.65, 0.22)
close()
path(curve(0.5), '#b9ffff', 2.3)
for t in range(16):
    dot(*surf(t, 0.5), 4.5, bg)
    dot(*surf(t, 0.5), 3.1, C if v[t] > 0 else R)
    if t % 3 == 0:
        (x, y) = pt(t, 0)
        center(x, y + 24, f'{t + 2:02}:00', M, 14)
close()
idx = 7
for i in range(16):
    group(slice=i)
    line([surf(i, j / 100) for j in range(51)], Y, 2.5)
    (x, y) = surf(i, 0.5)
    dot(x, y, 12, Y, 0.22)
    dot(x, y, 5, Y)
    close()
ln(35, 704, 1465, 704)
ln(35, 795, 1465, 795)
for (x, t, val1) in [(35, '当前时刻', '09:00'), (315, '文件操作 / 任务派发', f'{hours[ds[4], 9, 0]:,}   /   {hours[ds[4], 9, 2]:,}'), (760, '当前差额', f'{v[idx]:+,}'), (1220, '差额峰值', f'{max(v):+,} 条')]:
    tx(x, 738, t, M)
    tx(x, 775, val1, C, 22)
    mark(reading=x)
tx(35, 834, '差额时间轴', M)
p = [(44 + i * 94, 927 - v[i] * 0.028) for i in range(16)]
poly([(44, 927)] + [(44 + j * 94 / 16, 927 - val(j / 16) * 0.028) for j in range(241)] + [(1454, 927)], B, 0.15)
line([(44 + j * 94 / 16, 927 - val(j / 16) * 0.028) for j in range(241)], B, 2)
for (i, (x, y)) in enumerate(p):
    dot(x, y, 3, B)
    if i % 3 == 0:
        center(x, 966, f'{i + 2:02}:00', M, 13)
ln(p[idx][0], 840, p[idx][0], 942, Y)
mark(needle=1)
tx(35, 998, '高度表示每小时操作次数差的绝对值，颜色表示差额方向。', M, 14)
finish('terrain', hours=[[hours[ds[4], h, g] for g in (0, 2)] for h in range(2, 18)])


# 任务双环
init(664)
aa = Counter()
pp = Counter()
for ((a, b), n) in edges.items():
    aa[a] += n
    pp[b] += n

def layout(keys, rx, ry):
    return {a: (750 + rx * cos(tau * (j + 0.5) / len(keys)), 320 + ry * sin(tau * (j + 0.5) / len(keys))) for (j, a) in enumerate(keys)}
outer = layout([a for (a, v) in aa.most_common(22)], 676, 236)
inner = layout(sorted(pp), 379, 132)
for ((a, b), n) in sorted(edges.items(), key=lambda q: q[1]):
    if a in outer:
        (x, y) = outer[a]
        (u, z) = inner[b]
        path(f'M{x} {y}Q{(x + u) / 2} {(y + z) / 2 - 29} {u} {z}', C if n > 20 else B, min(4, 0.55 + sqrt(n) * 0.05), 'none', 0.53 if n > 20 else 0.14)
        mark(sender=a, recipient=b, total=n)
for (ix, items) in enumerate([outer, inner]):
    for (j, (a, (x, y))) in enumerate(items.items()):
        group(node=a, side=ix)
        r = 28 - ix * 6
        ico(x, y, r, j, not ix)
        if abs(y - 320) < (108 if not ix else 58):
            tx(x + (r + 8) * (1 if x < 750 else -1), y + 5, a.split()[0], W, 14, 'start' if x < 750 else 'end')
        else:
            center(x, y + r + 19 if not ix or y > 320 else y - r - 9, a.split()[0], M, 14)
        close()
center(750, 646, '外环   派发量前 22 位 Agent       /       内环   17 位任务接收人       /       连线   明确的任务目标关系', M, 15)
finish('rings')



# 雨云与累计分布
def rain(metric):
    init(840)
    tx(153, 24, '完整 UTC 日   68 / 70', M)
    box(2, 43, 1496, 775, '#102032', 6)
    samples = []
    ico(45, 68, 17, 4)
    tx(77, 74, '曲线越高，该范围内的小时越集中', M)
    legend(1150, 75, '峰值期', V)
    legend(1270, 75, '常规期', C)

    def sx(x):
        return 774 + 126 * x
    for i in [-7, -4, -1, 2, 5, 7]:
        x = 80 + (i + 7) * 1370 / 14
        ln(x, 112, x, 741, M if i == 0 else G, 1, 0.6)
        center(x, 770, 2 ** (i + 7) - 1, M)
    for (j, period) in enumerate([peak, reg[1:-1]]):
        rows = sorted([(sum((hours[d, h, k] for k in range(5))) if metric == 'all' else hours[d, h, int(metric)], d, h) for d in period for h in range(24)])
        samples.append(rows)
        q = [log2(1 + r[0]) - 7 for r in rows]
        n = len(q)
        c = [V, C][j]
        y = 212 + 216 * j
        tx(22, y - 67, ['A  峰值期', 'B  常规期'][j], W, 20)
        tx(160, y - 67, f'有效 {n:,} 小时', M)
        tx(1470, y - 67, '中位数  %.2f' % statistics.median([2 ** (t + 7) - 1 for t in q]), M, 15, 'end')
        sx = lambda x: 774 + 126 * x

        def fx(x):
            return 80 + (x + 7) * 1370 / 14
        z = [sum((exp(-0.5 * ((x - fx(v)) / 30) ** 2) for v in q)) for x in range(80, 1451, 4)]
        p = [(80 + i * 4, y - 64 * v / max(z)) for (i, v) in enumerate(z)]
        path(f'M80 {y} ' + ' '.join((f'L{x} {h}' for (x, h) in p)) + f'L1450 {y}Z', 'none', 0, 'url(#g' + str([2, 0][j]) + ')')
        line(p, c, 2)
        ln(80, y, 1450, y, c)
        ln(fx(q[0]), y + 11, fx(q[-1]), y + 11, c, 1, 0.55)
        (lo, mid, hi) = statistics.quantiles(q, n=4)
        box(fx(lo), y - 6, fx(hi) - fx(lo), 12, c, 4, 0.4)
        ln(fx(mid), y - 11, fx(mid), y + 11, c, 3)
        clusters = Counter()
        for k in range(min(n, 130)):
            x = round(fx(q[int(k * n / min(n, 130))]) / 9) * 9
            u = min(range(x - 45, x + 46, 9), key=lambda v: abs(x - v) + clusters[v] * 7)
            dot(u, y + 22 + clusters[u] * 7, 2.7, c, 0.72)
            mark(sample=int(k * n / min(n, 130)), period=j)
            clusters[u] += 1
        p = [(80, 741)]
        for (i, v) in enumerate(q):
            p.extend([(fx(v), p[-1][1]), (fx(v), 741 - 151 * (i + 1) / n)])
        p.append((1450, 590))
        poly(p + [(1450, 741)], c, 0.12)
        line(p, c, 2)
    tx(30, 557, '累计    ECDF', M)
    for j in range(3):
        tx(66, 745 - j * 75, str(50 * j) + '%', M, 13, 'end')
        ln(80, 741 - j * 75, 1450, 741 - j * 75, M, 0.5, 0.4)
    tx(1466, 794, '每小时日志量（条，log₂ 刻度）', M, 15, 'end')
    tx(22, 832, '每点代表一个小时，单组最多展示 130 个分位样本。分布按全部小时统计。', M, 14)
    finish('rain-' + metric, samples=samples)
for metric in ['all', '0', '1', '2', '3', '4']:
    rain(metric)
