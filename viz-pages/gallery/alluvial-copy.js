const useChineseUnits = !new URLSearchParams(location.search).has("paper");
const labels = new Map([
  ['全量生态概览', '全部日志'],
  ['聚焦 322 条未归属', '未归属'],
  ['峰值 3 天结构偏移', '最忙的三天'],
  ['时间密度态', '时间'],
  ['执行者层级', '执行者'],
  ['行为族', '操作类型'],
  ['对象归宿', '关联对象'],
  ['未归属执行者', '未归属'],
  ['显式引用发布', '引用文件的帖子'],
]);
const counts = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
function updateLabels() {
  for (const node of document.querySelectorAll('.lens-switch button, .alluvial-svg text')) {
    const before = node.textContent.trim();
    let after = labels.get(before) ?? before;
    if (useChineseUnits && /^\d{2,3}(,\d{3})+$/.test(after)) {
      after = counts.format(Number(after.replaceAll(',','')) / 10000) + '万';
    }
    if (after !== before && node.firstChild?.nodeType === Node.TEXT_NODE && node.childNodes.length === 1) {
      node.firstChild.nodeValue = after;
    }
  }
}
const copyObserver = new MutationObserver(updateLabels);
copyObserver.observe(document.getElementById('root'),{childList:true,subtree:true,characterData:true});
updateLabels();
