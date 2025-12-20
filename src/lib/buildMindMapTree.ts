import type { MindMapData } from '@/types/mindmap';
import type { NodeRow } from '@/types/nodes';
import { detectUrlType } from './urlUtils';

function buildTags(row: NodeRow): Array<string | { text: string; style?: { fill: string; color: string } }> {
  const tags: Array<string | { text: string; style?: { fill: string; color: string } }> = [];

  if (row.type === 'url') {
    const urlType = detectUrlType(row.content ?? '');
    if (urlType === 'homepage') {
      tags.push({ text: '首页', style: { fill: '#16a34a', color: '#ffffff' } });
    } else if (urlType === 'innerpage') {
      tags.push({ text: '内页', style: { fill: '#71717a', color: '#ffffff' } });
    } else {
      tags.push('🌐');
    }
  }

  if (row.is_in_pool) tags.push('⭐');

  // 显示 Volume
  const vol = typeof row.seo_metrics?.vol === 'number' ? row.seo_metrics.vol : undefined;
  if (typeof vol === 'number') {
    tags.push({ text: `V: ${vol.toLocaleString()}`, style: { fill: '#3b82f6', color: '#ffffff' } });
  }

  // 显示 KD
  const kd = typeof row.seo_metrics?.kd === 'number' ? row.seo_metrics.kd : undefined;
  if (typeof kd === 'number') {
    tags.push({ text: `K: ${kd}`, style: { fill: '#f59e0b', color: '#ffffff' } });
  }

  // 显示评估状态
  // const evaluation = row.seo_metrics?.evaluation;
  // if (evaluation === 'valuable') {
  //   tags.push({ text: '🏁', style: { fill: '#16a34a', color: '#ffffff' } });
  // } else if (evaluation === 'useless') {
  //   tags.push({ text: '🚩', style: { fill: '#ef4444', color: '#ffffff' } });
  // }

  return tags;
}

export function buildMindMapTree(nodes: NodeRow[], rootId: string): MindMapData {
  const byId = new Map<string, NodeRow>();
  for (const row of nodes) byId.set(row.id, row);

  const root = byId.get(rootId) ?? nodes.find((n) => n.type === 'root') ?? nodes[0];
  if (!root) {
    return {
      data: { text: '空白画布', expand: true },
      children: [],
    };
  }

  const childrenByParent = new Map<string, NodeRow[]>();
  for (const row of nodes) {
    if (!row.parent_id) continue;
    const list = childrenByParent.get(row.parent_id) ?? [];
    list.push(row);
    childrenByParent.set(row.parent_id, list);
  }

  const build = (row: NodeRow): MindMapData => {
    const children = childrenByParent.get(row.id) ?? [];
    children.sort((a, b) => (a.rank_index ?? 0) - (b.rank_index ?? 0));

    const data: any = {
      uid: row.id,
      text: row.content ?? '',
      expand: true,
      tag: buildTags(row),
      nodeType: row.type,
      isInPool: Boolean(row.is_in_pool),
      // 关键：保留这些属性，防止同步时丢失
      seo_metrics: row.seo_metrics,
      note: row.note,
      is_in_pool: row.is_in_pool,
      pool_status: row.pool_status,
    };

    // 视觉优化：根据 Evaluation 状态改变节点样式
    const evaluation = row.seo_metrics?.evaluation;
    if (evaluation === 'valuable') {
      data.backgroundColor = '#dcfce7'; // 浅绿色背景 (green-100)
      data.borderColor = '#16a34a';     // 绿色边框 (green-600)
      data.borderWidth = 3;             // 加粗边框强调
    } else if (evaluation === 'useless') {
      data.backgroundColor = '#f3f4f6'; // 浅灰色背景 (zinc-100) 降低存在感
      data.borderColor = '#ef4444';     // 红色边框 (red-500)
      data.borderWidth = 1;             // 正常边框
      // data.color = '#9ca3af';        // 可选：文字变灰
    }

    return {
      data,
      children: children.map(build),
    };
  };

  return build(root);
}
