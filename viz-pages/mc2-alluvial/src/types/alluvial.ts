export type ColumnKey = "temporal" | "actor" | "action" | "fate";
export type LensMode = "ecology" | "unattributed" | "peak";

export type TopAction = {
  action: string;
  count: number;
};

export type AlluvialNode = {
  id: string;
  label: string;
  count: number;
  percentTotal: number;
  percentColumn: number;
  accent: string;
  topActions: TopAction[];
  entityCount?: number;
  recordCount?: number;
  sublabel?: string;
  dateRange?: string[];
  dailyAverage?: number;
  peak?: number;
  normal?: number;
  peakDaily?: number;
  normalDaily?: number;
  growth?: number | null;
};

export type AlluvialColumn = {
  key: ColumnKey;
  title: string;
  nodes: AlluvialNode[];
};

export type AlluvialPath = {
  id: string;
  temporal: string;
  actor: string;
  action: string;
  fate: string;
  count: number;
  anomaly: "unattributed" | "cited_publish" | null;
  colorKey: string;
  raw_action_breakdown: Record<string, number>;
};

export type RawAction = {
  action: string;
  family: string;
  peak: number;
  normal: number;
  unattributed: number;
  total: number;
};

export type CitedPublish = {
  eventId: string;
  postId: string;
  timestamp: string;
  contentSource: string;
  fileId: string | null;
  actorId: string | null;
};

export type AlluvialMeta = {
  dataset: string;
  totalEvents: number;
  days: number;
  eventTypes: number;
  entities: number;
  unattributedEvents: number;
  top3Dates: string[];
  top3Events: number;
  top3Percent: number;
  peakEvents: number;
  normalEvents: number;
  fileTracks: number;
  transientFiles: number;
  transientEvents: number;
  persistentEvents: number;
  nonFileEvents: number;
  citedPublishes: number;
  actorTiers: Record<string, number>;
  familyLabels: Record<string, string>;
  tierLabels: Record<string, string>;
  temporalLabels: Record<string, string>;
  fateLabels: Record<string, string>;
};

export type AlluvialData = {
  meta: AlluvialMeta;
  columns: AlluvialColumn[];
  paths: AlluvialPath[];
  rawActions: RawAction[];
  citedPublishes: CitedPublish[];
};

export type PositionedNode = AlluvialNode & {
  columnKey: ColumnKey;
  y0: number;
  y1: number;
  height: number;
};

export type PathBand = {
  nodeId: string;
  y0: number;
  y1: number;
  height: number;
};

export type PositionedPath = AlluvialPath & {
  bands: Record<ColumnKey, PathBand>;
};

export type AlluvialLayout = {
  columns: Record<ColumnKey, PositionedNode[]>;
  paths: PositionedPath[];
  availableHeight: number;
  minNodeHeight: number;
};
