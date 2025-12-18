import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import type { NodePatch, NodeRow, NodeType, NodeUpsert, PoolStatus } from '@/types/nodes';

export function detectNodeType(content: string): Exclude<NodeType, 'root'> {
  const trimmed = content.trim();
  const isUrl = /(^https?:\/\/)|\bwww\.|\.(com|net|org|io|cn|co)(\/|$)/i.test(trimmed);
  return isUrl ? 'url' : 'keyword';
}

export async function fetchNode(id: string): Promise<NodeRow> {
  const supabase = getSupabaseBrowserClient();

  const { data, error } = await supabase.from('nodes').select('*').eq('id', id).single();
  if (error) throw error;
  return data as NodeRow;
}

export async function fetchGraphNodes(rootId: string): Promise<NodeRow[]> {
  const supabase = getSupabaseBrowserClient();

  const { data, error } = await supabase
    .from('nodes')
    .select('*')
    .eq('root_id', rootId)
    .order('rank_index', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as NodeRow[];
}

export async function fetchPoolNodes(): Promise<NodeRow[]> {
  const supabase = getSupabaseBrowserClient();

  const { data, error } = await supabase
    .from('nodes')
    .select('*')
    .eq('is_in_pool', true)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as NodeRow[];
}

export async function updateNode(id: string, patch: NodePatch): Promise<NodeRow> {
  const supabase = getSupabaseBrowserClient();

  const { data, error } = await supabase
    .from('nodes')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as NodeRow;
}

export async function upsertGraphNodes(rows: NodeUpsert[], viewData?: any): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  if (!rows.length) return;

  // 1. 先检查URL节点是否有重复
  const urlNodes = rows.filter(row => row.type === 'url' && row.content);
  if (urlNodes.length > 0) {
    for (const urlNode of urlNodes) {
      const duplicate = await checkUrlDuplicate(urlNode.content!, urlNode.id);
      if (duplicate) {
        throw new Error(
          `URL重复: "${urlNode.content}" 已存在于节点 "${duplicate.content.slice(0, 50)}..."`
        );
      }
    }
  }

  // 2. 保存到nodes表
  const { error } = await supabase.from('nodes').upsert(rows, { onConflict: 'id' });
  if (error) throw error;

  // 3. 如果提供了 viewData，更新根节点的 view_data 字段
  if (viewData) {
    const rootNode = rows.find(row => row.type === 'root');
    if (rootNode) {
      const { error: viewError } = await supabase
        .from('nodes')
        .update({ view_data: viewData })
        .eq('id', rootNode.id);

      if (viewError) console.warn('Failed to save view data:', viewError);
    }
  }

  // 4. 为URL节点创建url_analysis记录
  if (urlNodes.length > 0) {
    for (const urlNode of urlNodes) {
      try {
        await upsertUrlAnalysis(urlNode.id!, urlNode.content!, {
          is_analyzed: false,
          note: null,
        });
      } catch (err) {
        // 这里不应该再有重复错误,因为已经提前检测了
        console.warn('Failed to upsert url_analysis for node:', urlNode.id, err);
      }
    }
  }
}

export async function deleteNodesByIds(ids: string[]): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!ids.length) return;

  const { error } = await supabase.from('nodes').delete().in('id', ids);
  if (error) throw error;
}

export async function toggleNodeInPool(id: string, next?: boolean): Promise<NodeRow> {
  const supabase = getSupabaseBrowserClient();

  const { data: current, error: currentError } = await supabase
    .from('nodes')
    .select('id,is_in_pool')
    .eq('id', id)
    .single();

  if (currentError) throw currentError;

  const isInPool = Boolean((current as { is_in_pool: boolean | null }).is_in_pool);
  const desired = typeof next === 'boolean' ? next : !isInPool;

  const { data, error } = await supabase
    .from('nodes')
    .update({ is_in_pool: desired })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as NodeRow;
}

export async function setPoolStatus(id: string, status: PoolStatus): Promise<NodeRow> {
  return updateNode(id, { pool_status: status });
}

export async function createRootNode(
  content: string,
  sourceOriginId?: string | null,
  seo_metrics?: any,
  note?: string | null
): Promise<NodeRow> {
  const supabase = getSupabaseBrowserClient();

  const { data: inserted, error: insertError } = await supabase
    .from('nodes')
    .insert({
      content,
      type: 'root',
      parent_id: null,
      root_id: null,
      is_in_pool: false,
      pool_status: 'seed',
      seo_metrics: seo_metrics ?? {},
      note: note ?? null,
      source_origin_id: sourceOriginId ?? null,
    })
    .select('*')
    .single();

  if (insertError) throw insertError;

  const id = (inserted as NodeRow).id;

  const { data: updated, error: updateError } = await supabase
    .from('nodes')
    .update({ root_id: id })
    .eq('id', id)
    .select('*')
    .single();

  if (updateError) throw updateError;

  return updated as NodeRow;
}

export async function cloneFirstLevelChildrenToNewRoot(params: {
  sourceNodeId: string;
  newRootId: string;
}): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  const { data: children, error } = await supabase
    .from('nodes')
    .select('*')
    .eq('parent_id', params.sourceNodeId)
    .order('rank_index', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw error;

  const clones: NodePatch[] = (children ?? []).map((child) => {
    const nextType: NodeType = detectNodeType((child as NodeRow).content ?? '');
    return {
      content: (child as NodeRow).content,
      type: nextType,
      parent_id: params.newRootId,
      root_id: params.newRootId,
      rank_index: (child as NodeRow).rank_index ?? 0,
      is_in_pool: false,
      pool_status: 'seed',
      seo_metrics: {},
      note: null,
      source_origin_id: (child as NodeRow).id,
    };
  });

  if (!clones.length) return;

  // 检查URL节点是否有重复
  const urlClones = clones.filter(clone => clone.type === 'url' && clone.content);
  if (urlClones.length > 0) {
    for (const urlClone of urlClones) {
      const duplicate = await checkUrlDuplicate(urlClone.content!);
      if (duplicate) {
        throw new Error(
          `URL重复: "${urlClone.content}" 已存在于节点 "${duplicate.content.slice(0, 50)}..."`
        );
      }
    }
  }

  const { data: insertedNodes, error: insertError } = await supabase
    .from('nodes')
    .insert(clones)
    .select('*');
  if (insertError) throw insertError;

  // 为URL节点创建url_analysis记录
  const urlNodes = (insertedNodes ?? []).filter(
    (node: NodeRow) => node.type === 'url' && node.content
  );
  if (urlNodes.length > 0) {
    for (const urlNode of urlNodes) {
      try {
        await upsertUrlAnalysis(urlNode.id, urlNode.content!, {
          is_analyzed: false,
          note: null,
        });
      } catch (err) {
        console.warn('Failed to upsert url_analysis for cloned node:', urlNode.id, err);
      }
    }
  }
}

export async function upsertNodeContentWithAutoType(id: string, content: string): Promise<NodeRow> {
  const nextType = detectNodeType(content);
  return updateNode(id, { content, type: nextType });
}

export async function fetchAllRootNodes(): Promise<NodeRow[]> {
  const supabase = getSupabaseBrowserClient();

  const { data, error } = await supabase
    .from('nodes')
    .select('*')
    .eq('type', 'root')
    .is('parent_id', null)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as NodeRow[];
}

export async function deleteRootNode(rootId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();

  // 1. 获取所有需要删除的节点 ID
  // 包含：属于该 root_id 的子节点，以及 rootId 本身（防止 rootId 自己的 root_id 为 null 的情况）
  const { data: nodes, error: fetchError } = await supabase
    .from('nodes')
    .select('id')
    .or(`root_id.eq.${rootId},id.eq.${rootId}`);

  if (fetchError) throw fetchError;

  const ids = nodes?.map(n => n.id) || [];
  if (ids.length === 0) return;

  // 2. 先删除 url_analysis 中的关联数据 (手动级联删除)
  const { error: urlError } = await supabase
    .from('url_analysis')
    .delete()
    .in('node_id', ids);

  if (urlError) {
    console.warn('Failed to clean up url_analysis:', urlError);
    // 不阻断，继续尝试删除节点
  }

  // 3. 删除节点
  const { error: deleteError } = await supabase
    .from('nodes')
    .delete()
    .in('id', ids);

  if (deleteError) throw deleteError;
}

export async function updateRootNodeTitle(rootId: string, newTitle: string): Promise<NodeRow> {
  return updateNode(rootId, { content: newTitle });
}

// ============================================
// URL分析相关API函数
// ============================================

import type { UrlAnalysis, UrlAnalysisPatch, UrlAnalysisInsert } from '@/types/urlAnalysis';
import { normalizeUrl } from '@/lib/urlUtils';

/**
 * 检查URL是否重复
 * @param url - 原始URL字符串
 * @param excludeNodeId - 排除的节点ID (用于编辑场景)
 * @returns 如果URL已存在,返回重复的节点信息;否则返回null
 */
export async function checkUrlDuplicate(
  url: string,
  excludeNodeId?: string
): Promise<NodeRow | null> {
  const supabase = getSupabaseBrowserClient();
  const normalized = normalizeUrl(url);

  let query = supabase
    .from('url_analysis')
    .select('node_id')
    .eq('normalized_url', normalized);

  if (excludeNodeId) {
    query = query.neq('node_id', excludeNodeId);
  }

  const { data: urlAnalysisData, error: urlError } = await query.maybeSingle();
  if (urlError) throw urlError;
  if (!urlAnalysisData) return null;

  const { data: nodeData, error: nodeError } = await supabase
    .from('nodes')
    .select('*')
    .eq('id', urlAnalysisData.node_id)
    .single();

  if (nodeError) throw nodeError;
  return nodeData as NodeRow;
}

/**
 * 获取URL节点的分析数据
 * @param nodeId - 节点ID
 * @returns URL分析数据,如果不存在返回null
 */
export async function fetchUrlAnalysis(nodeId: string): Promise<UrlAnalysis | null> {
  const supabase = getSupabaseBrowserClient();

  const { data, error } = await supabase
    .from('url_analysis')
    .select('*')
    .eq('node_id', nodeId)
    .maybeSingle();

  if (error) throw error;
  return data as UrlAnalysis | null;
}

/**
 * 插入或更新URL分析数据
 * @param nodeId - 节点ID
 * @param url - URL字符串 (用于生成 normalized_url)
 * @param patch - 要更新的字段
 */
export async function upsertUrlAnalysis(
  nodeId: string,
  url: string,
  patch?: UrlAnalysisPatch
): Promise<UrlAnalysis> {
  const supabase = getSupabaseBrowserClient();
  const normalized = normalizeUrl(url);

  const upsertData: UrlAnalysisInsert = {
    node_id: nodeId,
    normalized_url: normalized,
    is_analyzed: patch?.is_analyzed ?? false,
    note: patch?.note ?? null,
  };

  const { data, error } = await supabase
    .from('url_analysis')
    .upsert(upsertData, { onConflict: 'node_id' })
    .select('*')
    .single();

  if (error) throw error;
  return data as UrlAnalysis;
}
