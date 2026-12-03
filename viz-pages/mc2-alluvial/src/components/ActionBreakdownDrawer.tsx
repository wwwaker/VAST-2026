import type { AlluvialData } from "../types/alluvial";
import {
  actionLabel,
  formatNumber,
  formatPercent,
} from "../utils/labels";

type Props = {
  family: string | null;
  data: AlluvialData;
  onClose: () => void;
};

export function ActionBreakdownDrawer({ family, data, onClose }: Props) {
  if (!family) {
    return null;
  }
  const familyLabel = data.meta.familyLabels[family] ?? family;
  const rows = data.rawActions
    .filter((row) => row.family === family)
    .sort((a, b) => b.total - a.total);
  const maxTotal = Math.max(1, ...rows.map((row) => row.total));
  const familyTotal = rows.reduce((sum, row) => sum + row.total, 0);

  return (
    <aside
      className="action-drawer"
      role="dialog"
      aria-label={`${familyLabel}原始操作细分`}
    >
      <header className="drawer-head">
        <div>
          <h3>
            {familyLabel}
            <span> · {rows.length} 类原始操作</span>
          </h3>
          <p>
            {formatNumber(familyTotal)} 条事件 ·{" "}
            {formatPercent((familyTotal / data.meta.totalEvents) * 100)} 全量
          </p>
        </div>
        <button
          type="button"
          className="drill-close"
          onClick={onClose}
          aria-label="关闭行为族细分"
        >
          ×
        </button>
      </header>

      <div className="breakdown-table">
        <div className="breakdown-row breakdown-head">
          <span>原始操作</span>
          <span>峰值</span>
          <span>常规</span>
          <span>未归属</span>
          <span>合计</span>
        </div>
        {rows.map((row) => {
          const peakWidth = (row.peak / maxTotal) * 100;
          const normalWidth = (row.normal / maxTotal) * 100;
          const unattributedWidth = (row.unattributed / maxTotal) * 100;

          return (
            <div
              className="breakdown-row"
              key={row.action}
            >
              <span className="breakdown-name">
                {actionLabel(row.action)}
                <small>{row.action}</small>
                <span className="mini-track">
                  <i
                    className="mini-peak"
                    style={{ width: `${peakWidth}%` }}
                  />
                  <i
                    className="mini-normal"
                    style={{ width: `${normalWidth}%` }}
                  />
                  <i
                    className="mini-unattributed"
                    style={{ width: `${unattributedWidth}%` }}
                  />
                </span>
              </span>
              <span className="num">{formatNumber(row.peak)}</span>
              <span className="num">{formatNumber(row.normal)}</span>
              <span className="num is-warn">
                {formatNumber(row.unattributed)}
              </span>
              <span className="num is-strong">{formatNumber(row.total)}</span>
            </div>
          );
        })}
      </div>

      <footer className="drawer-foot">
        峰值 = Top 3 UTC 日；常规 = 其余 67 日；未归属 = actor_id 为空。
        横向条按该行为族内的最大操作量归一化。
      </footer>
    </aside>
  );
}
