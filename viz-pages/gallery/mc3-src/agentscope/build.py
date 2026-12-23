from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
gallery=Path('../..').resolve()
repo=gallery.parents[1].resolve()
out=repo/'MC3-Submission'
d3=repo/'frontend/node_modules/d3'
def read(p):return Path(p).read_text()
def between(text,start,end):return text[text.index(start):text.index(end,text.index(start))]
matrix=read(gallery/'comparison/matrix.js')
plots=between(matrix,'function svg(','function inspect(')+between(matrix,'function deltaAt','function outcomeLabel')+between(matrix,'function drawRadar','function render()')
plots=plots.replace('未知','N/A').replace('变体','Observed').replace('差值','Delta').replace('正常运行','Control').replace('轴范围','Range')
network=read(gallery/'lab/network.js')
layout=between(network,'const layout = d3.chordDirected()', 'const defs = svg.select("defs")').replace('7 * fraction','6 * fraction').replace('/ 7;', '/ 6;').replace('380,','405,').replace('cy = 309','cy = 315')
lib=gallery/'lab/recurrence/vendor'
scripts=[read(d3/'dist/d3.min.js'),read(out/'assets/runs.js'),read(gallery/'lab/network-art.js')]
scripts += [read(lib/f) for f in ['align_pair_quad.js','pairwise_alignment_dna.js','util.js','SequenceBraiding.js']]
source=read(gallery.parent/'mc1-storyline/app.js')
story=between(source,'function buildSliceStats','function yAt(')+between(source,'function drawBands','function drawAgentLabels')
story=story[:story.index('const baseTitle')]+'const baseTitle=agent.label;'+story[story.index('if (run.length === 1)'):]
story=story.replace('本切片缺席 · 退至外侧固定轨道','inactive')
adapter=read('story.js').replace('/*STORY*/',story)
lab=read(gallery/'lab/lab.js')
source17=between(lab,'function lineage()', 'const links = []')
match=between(source17,'const tokens = seq.map','  const width =')
match=match[:match.index('  if (!S.unit')] + match[match.index('  const weight ='):]
layout17='const width=1450/seq.length;'+between(source17,'const lists = tokens.map','  const h = Math.max').replace('start = 177','start = 152')
links='const '+between(lab,'link = (x, y, u, v)', 'function group(fn)')+between(source17,'function tokenID(t)','  seq.forEach((e, j) =>')
sim='const '+between(source17,'sim = j','    const inspect =').replace(', 132,',', 120,').replace(', 142,',', 130,')
adapter17=read('lineage.js').replace('/*MATCH*/',match).replace('/*LAYOUT*/',layout17).replace('/*LINKS*/',links).replace('/*SIM*/',sim)
scripts.append("(()=>{"+read('../model.js').replace('export ','')+plots+adapter+read('app.js').replace('/*CHORD*/',layout).replace('/*LINEAGE*/',adapter17)+'})();')
html=read('template.html').replace('/*STYLE*/',read('style.css')).replace('<!--JS-->',''.join('<script>'+s.replace('</script','<\\/script')+'\n</script>' for s in scripts))
html=html.replace('<!--LICENSE-->','<!-- D3 7.9.0\n'+read(d3/'LICENSE')+'\nSequence Braiding · Sara Di Bartolomeo · ISC · https://github.com/VisDunneRight/sequence_braiding/tree/47aa70a\n-->')
(out/'AgentScope.html').write_text(html)
