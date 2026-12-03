import type {
  AlluvialColumn,
  AlluvialLayout,
  AlluvialPath,
  ColumnKey,
  PathBand,
  PositionedNode,
  PositionedPath,
} from "../types/alluvial";

export type FloorLayoutOptions = {
  availableHeight: number;
  minNodeHeight?: number;
  nodeGap?: number;
};

/**
 * Solve one column's node heights with a hard visual floor.
 *
 * The raw data has 3-event and 322-event nodes next to 133,745-event nodes.
 * Pure linear scaling would make the small nodes disappear. We use sqrt(count)
 * as the visual weight, clamp every node to minNodeHeight, then binary-search a
 * scale that preserves the available column height. A final residual pass keeps
 * the column exactly aligned with its ribbons.
 */
function fitColumnHeights(
  counts: number[],
  availableHeight: number,
  minNodeHeight: number,
  nodeGap: number,
): number[] {
  const count = counts.length;
  if (count === 0) {
    return [];
  }
  const gapTotal = nodeGap * (count - 1);
  const target = Math.max(0, availableHeight - gapTotal);
  if (target <= minNodeHeight * count) {
    return counts.map(() => target / count);
  }

  const raw = (scale: number) =>
    counts.reduce(
      (sum, value) => sum + Math.max(minNodeHeight, Math.sqrt(value) * scale),
      0,
    );

  let low = 0;
  let high = 1;
  while (raw(high) < target) {
    high *= 2;
  }
  for (let index = 0; index < 64; index += 1) {
    const mid = (low + high) / 2;
    if (raw(mid) < target) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const heights = counts.map((value) =>
    Math.max(minNodeHeight, Math.sqrt(value) * high),
  );
  const heightTotal = heights.reduce((sum, value) => sum + value, 0);
  if (heightTotal <= 0) {
    return counts.map(() => target / count);
  }
  const residual = target - heightTotal;

  return heights.map(
    (value) => value + residual * (value / heightTotal),
  );
}

export function layoutAlluvial(
  columns: AlluvialColumn[],
  paths: AlluvialPath[],
  options: FloorLayoutOptions,
): AlluvialLayout {
  const minNodeHeight = options.minNodeHeight ?? 14;
  const nodeGap = options.nodeGap ?? 12;
  const availableHeight = Math.max(
    1,
    options.availableHeight,
  );

  const positionedColumns = {} as Record<ColumnKey, PositionedNode[]>;
  const pathIndex = new Map(paths.map((path, index) => [path.id, index]));

  for (const column of columns) {
    const heights = fitColumnHeights(
      column.nodes.map((node) => node.count),
      availableHeight,
      minNodeHeight,
      nodeGap,
    );
    let cursor = 0;
    positionedColumns[column.key] = column.nodes.map((node, index) => {
      const height = heights[index];
      const positioned: PositionedNode = {
        ...node,
        columnKey: column.key,
        y0: cursor,
        y1: cursor + height,
        height,
      };
      cursor += height + nodeGap;

      return positioned;
    });
  }

  const pathsByNode = new Map<string, AlluvialPath[]>();
  for (const path of paths) {
    for (const key of ["temporal", "actor", "action", "fate"] as const) {
      const nodeId = path[key];
      const mapKey = `${key}|${nodeId}`;
      if (!pathsByNode.has(mapKey)) {
        pathsByNode.set(mapKey, []);
      }
      pathsByNode.get(mapKey)!.push(path);
    }
  }

  const positionedPaths: PositionedPath[] = paths.map((path) => ({
    ...path,
    bands: {} as Record<ColumnKey, PathBand>,
  }));
  const positionedById = new Map(
    positionedPaths.map((path) => [path.id, path]),
  );

  for (const column of columns) {
    for (const node of positionedColumns[column.key]) {
      const attached = [...(pathsByNode.get(`${column.key}|${node.id}`) ?? [])];
      attached.sort(
        (a, b) => (pathIndex.get(a.id) ?? 0) - (pathIndex.get(b.id) ?? 0),
      );
      const totalWeight = attached.reduce(
        (sum, path) => sum + Math.sqrt(path.count),
        0,
      );
      let cursor = node.y0;
      for (const path of attached) {
        const weight =
          totalWeight > 0
            ? Math.sqrt(path.count) / totalWeight
            : 1 / Math.max(1, attached.length);
        const height = node.height * weight;
        const positioned = positionedById.get(path.id);
        if (positioned) {
          positioned.bands[column.key] = {
            nodeId: node.id,
            y0: cursor,
            y1: cursor + height,
            height,
          };
        }
        cursor += height;
      }
    }
  }

  return {
    columns: positionedColumns,
    paths: positionedPaths,
    availableHeight,
    minNodeHeight,
  };
}
