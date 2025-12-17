import type { MindMapData } from '@/types/mindmap';
import type { NodeRow } from '@/types/nodes';
import { detectUrlType } from './urlUtils';

function buildTags(row: NodeRow): Array<string | { text: string; style?: { fill: string; color: string } }> {
  const tags: Array<string | { text: string; style?: { fill: string; color: string } }> = [];

  if (row.type === 'url') {
    const urlType = detectUrlType(row.content ?? '');
    if (urlType === 'homepage') {
      // 使用更深的绿色背景和白色文字，增加对比度
      tags.push({ text: '首页', style: { fill: '#16a34a', color: '#ffffff' } });
    } else if (urlType === 'innerpage') {
      // 使用深灰色背景和白色文字
      tags.push({ text: '内页', style: { fill: '#71717a', color: '#ffffff' } });
    } else {
      tags.push('🌐');
    }
  }

  if (row.is_in_pool) tags.push('⭐');

  const kd = typeof row.seo_metrics?.kd === 'number' ? row.seo_metrics.kd : undefined;
  if (typeof kd === 'number') tags.push({ text: `KD ${kd}` });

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

    return {
      data: {
        uid: row.id,
        text: row.content ?? '',
        expand: true,
        tag: buildTags(row),
        nodeType: row.type,
        isInPool: Boolean(row.is_in_pool),
      },
      children: children.map(build),
    };
  };

  return build(root);
}
