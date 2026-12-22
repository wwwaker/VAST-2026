const params = new URLSearchParams(location.search);
const workspace = params.has('mc1') ? 'mc1' : params.has('mc2') ? 'mc2' : null;
const rules = {
  mc1: params.has('answer') ? `
    .app .compact-header, .app > .global-controls > :is(.check,.gc-label,.gc-compare-toggle,.gc-counts) {display:none!important}
    .app .answer-note {display:flex;align-items:center;gap:20px;justify-content:space-between;color:#d7e8f6;background:#102337;padding:10px 16px;font-size:14px;line-height:1.6;border-left:3px solid #4dd5cb}
    .answer-channels,.answer-channels span {display:flex;align-items:center;gap:8px}
    .answer-channels {flex-wrap:wrap;gap:20px;margin:12px 0;font-size:13px;color:#d7e8f6}
    .answer-channels i {display:inline-block;height:8px;min-width:2px;border-radius:2px}
    .answer-note strong {color:#70e4db}
    .answer-note button {white-space:nowrap}
  ` : `
    .app .compact-header, .app .heatmap-section,
    .app > .global-controls > :is(.check,.gc-label),
    .app > .global-controls > button[title^="热力图 / 网络并排"] { display:none !important }
    .app .network-card :is(.provenance-note,.nv-head-left),
    .app .global-controls > .gc-counts { display:none !important }
    .app .compare-row { display:block; }
    .app .network-section { margin-top:12px; }
  `,
  mc2: `
    .w-app .compact-header, .w-app .global-controls > .gc-counts,
    .w-app .mc2-activity-card > .mc2-note,
    .w-app .mc2-activity-card .w-kicker,
    .w-app .global-controls > :is(.check,.gc-label,.gc-compare-toggle),
    .w-app .mc2-main > .mc2-card:not(.mc2-activity-card),
    .w-app .mc2-activity-card .w-selection-notice > button:has(svg) { display:none !important }
  `,
};

if (workspace) {
  if (workspace === 'mc1' && params.has('answer')) document.documentElement.dataset.theme = 'dark';
  function install() {
    const root = document.querySelector('[data-testid="' + workspace + '-reference"]')?.shadowRoot;
    if (!root) return false;
    const style = document.createElement('style');
    style.textContent = rules[workspace];
    const theme = document.createElement('link');
    theme.rel = 'stylesheet';
    theme.href = '/lab/theme.css?rev=atlas1';
    root.append(style,theme);
    return true;
  }

  if (!install()) {
    // The lazy-loaded workspace creates its own ShadowRoot after mounting.
    const observer = new MutationObserver(() => { if (install()) observer.disconnect(); });
    observer.observe(document.querySelector('#root'), {childList:true, subtree:true});
  }
}
