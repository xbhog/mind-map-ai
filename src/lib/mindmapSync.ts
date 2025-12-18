import type { MindMapData } from '@/types/mindmap';
import type { NodeType, NodeUpsert } from '@/types/nodes';
import { detectNodeType } from '@/features/nodes/nodesApi';
import { isUuid } from './validators';

export function extractRootTree(getDataResult: unknown): MindMapData {
  const asAny = getDataResult as any;
  return (asAny && typeof asAny === 'object' && 'root' in asAny ? (asAny.root as MindMapData) : (asAny as MindMapData)) as MindMapData;
}

export function ensureTreeUidsAreUuid(tree: MindMapData): {
  tree: MindMapData;
  changed: boolean;
} {
  let changed = false;

  const clone = (node: MindMapData): MindMapData => {
    const uid = node.data?.uid;
    let nextUid = uid;

    if (!nextUid || typeof nextUid !== 'string' || !isUuid(nextUid)) {
      nextUid = crypto.randomUUID();
      changed = true;
    }

    return {
      data: {
        ...node.data,
        uid: nextUid,
      },
      children: node.children?.map(clone) ?? [],
    };
  };

  return { tree: clone(tree), changed };
}

export function ensureTreeUidsAreUuidInPlace(tree: MindMapData): boolean {
  let changed = false;

  const visit = (node: MindMapData) => {
    const uid = node.data?.uid;

    if (!uid || typeof uid !== 'string' || !isUuid(uid)) {
      if (!node.data) {
        node.data = { text: '', uid: crypto.randomUUID() };
      } else {
        node.data.uid = crypto.randomUUID();
      }
      changed = true;
    }

    node.children?.forEach(visit);
  };

  visit(tree);
  return changed;
}

export function ensureRootUid(tree: MindMapData, rootId: string): MindMapData {
  if (tree.data?.uid === rootId) return tree;
  return {
    ...tree,
    data: {
      ...tree.data,
      uid: rootId,
    },
  };
}

export function flattenMindMapTreeToUpserts(tree: MindMapData, rootId: string): NodeUpsert[] {
  const rows: NodeUpsert[] = [];

  const visit = (node: MindMapData, parentId: string | null, index: number) => {
    const id = node.data?.uid;
    if (!id) return;

    const content = (node.data?.text ?? '').toString();

    const type: NodeType = id === rootId ? 'root' : detectNodeType(content);

    rows.push({
      id,
      content,
      type,
      parent_id: parentId,
      root_id: rootId,
      rank_index: index,
      // 恢复保留的属性
      seo_metrics: node.data?.seo_metrics,
      note: node.data?.note,
      is_in_pool: node.data?.is_in_pool,
      pool_status: node.data?.pool_status,
    });

    const children = node.children ?? [];
    children.forEach((child, childIndex) => visit(child, id, childIndex));
  };

  visit(tree, null, 0);
  return rows;
}

export function collectUidsFromTree(tree: MindMapData): string[] {
  const ids: string[] = [];

  const visit = (node: MindMapData) => {
    const id = node.data?.uid;
    if (id) ids.push(id);
    (node.children ?? []).forEach(visit);
  };

  visit(tree);
  return ids;
}