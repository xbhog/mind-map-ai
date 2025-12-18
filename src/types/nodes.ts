export type NodeType = 'root' | 'keyword' | 'url';
export type PoolStatus = 'seed' | 'active' | 'done' | 'hold';

export type SeoMetrics = {
  vol?: number;
  kd?: number;
  [key: string]: unknown;
};

export type ViewData = {
  transform?: {
    scaleX?: number;
    scaleY?: number;
    shear?: number;
    rotate?: number;
    translateX?: number;
    translateY?: number;
    originX?: number;
    originY?: number;
    translateZ?: number;
    scaleZ?: number;
    rotateX?: number;
    rotateY?: number;
    rotateZ?: number;
  };
  state?: {
    scale?: number;
    x?: number;
    y?: number;
  };
  [key: string]: unknown;
};

export type NodeRow = {
  id: string;
  created_at: string;
  updated_at: string;
  content: string;
  type: NodeType;
  parent_id: string | null;
  root_id: string | null;
  rank_index: number | null;
  is_in_pool: boolean | null;
  pool_status: PoolStatus | null;
  seo_metrics: SeoMetrics | null;
  note: string | null;
  source_origin_id: string | null;
  view_data: ViewData | null;
};

export type NodePatch = Partial<
  Pick<
    NodeRow,
    | 'content'
    | 'type'
    | 'note'
    | 'seo_metrics'
    | 'is_in_pool'
    | 'pool_status'
    | 'parent_id'
    | 'root_id'
    | 'rank_index'
    | 'source_origin_id'
  >
>;

export type NodeUpsert = Pick<NodeRow, 'id' | 'content' | 'type' | 'parent_id' | 'root_id' | 'rank_index'> &
  Partial<Pick<NodeRow, 'source_origin_id' | 'seo_metrics' | 'note' | 'is_in_pool' | 'pool_status'>>;
