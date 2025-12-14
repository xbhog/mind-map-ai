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

  const { error } = await supabase.from('nodes').upsert(rows, { onConflict: 'id' });
  if (error) throw error;

  // 如果提供了 viewData，更新根节点的 view_data 字段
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

export async function createRootNode(content: string, sourceOriginId?: string | null): Promise<NodeRow> {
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
      seo_metrics: {},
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

  const { error: insertError } = await supabase.from('nodes').insert(clones);
  if (insertError) throw insertError;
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

  const { error } = await supabase
    .from('nodes')
    .delete()
    .eq('root_id', rootId);

  if (error) throw error;
}

export async function updateRootNodeTitle(rootId: string, newTitle: string): Promise<NodeRow> {
  return updateNode(rootId, { content: newTitle });
}
