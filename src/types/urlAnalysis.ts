/**
 * URL分析数据表类型定义
 * 对应数据库表: url_analysis
 */
export type UrlAnalysis = {
  node_id: string;
  normalized_url: string;
  is_analyzed: boolean;
  note: string | null;
  created_at: string;
  updated_at: string;
};

/**
 * URL分析数据更新类型
 * 用于 upsert 操作
 */
export type UrlAnalysisPatch = {
  is_analyzed?: boolean;
  note?: string | null;
};

/**
 * URL分析数据插入类型
 * 包含必填的 normalized_url
 */
export type UrlAnalysisInsert = {
  node_id: string;
  normalized_url: string;
  is_analyzed?: boolean;
  note?: string | null;
};
