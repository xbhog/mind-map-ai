'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { hasSupabasePublicEnv } from '@/lib/supabaseClient';
import MindMapWrapper from '@/components/MindMapWrapper';
import { buildMindMapTree } from '@/lib/buildMindMapTree';
import {
  cloneFirstLevelChildrenToNewRoot,
  createRootNode,
  deleteNodesByIds,
  fetchGraphNodes,
  toggleNodeInPool,
  upsertGraphNodes,
} from '@/features/nodes/nodesApi';
import { useWorkbenchStore } from '@/store/workbenchStore';
import type { MindMapData, MindMapInstance } from '@/types/mindmap';
import { collectUidsFromTree, ensureRootUid, ensureTreeUidsAreUuid, extractRootTree, flattenMindMapTreeToUpserts } from '@/lib/mindmapSync';
import { InspectorPanel } from '@/features/inspector/InspectorPanel';
import { KeywordPoolPanel } from '@/features/pool/KeywordPoolPanel';
import type { NodeRow } from '@/types/nodes';

const LAST_ROOT_KEY = 'mindmap:last_root_id';

function classNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

export default function Workbench() {
  const queryClient = useQueryClient();
  const supabaseAvailable = hasSupabasePublicEnv();

  const [fallbackRootId] = useState(() => crypto.randomUUID());

  const rightTab = useWorkbenchStore((s) => s.rightTab);
  const setRightTab = useWorkbenchStore((s) => s.setRightTab);

  const isRightPanelCollapsed = useWorkbenchStore((s) => s.isRightPanelCollapsed);
  const toggleRightPanel = useWorkbenchStore((s) => s.toggleRightPanel);

  const activeRootId = useWorkbenchStore((s) => s.activeRootId);
  const setActiveRootId = useWorkbenchStore((s) => s.setActiveRootId);

  const setSelectedNodeId = useWorkbenchStore((s) => s.setSelectedNodeId);

  const mindMapRef = useRef<MindMapInstance | null>(null);
  const isTextEditingRef = useRef(false);
  const isUpdatingUidsRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const deleteQueueRef = useRef<Set<string>>(new Set());
  const savingRef = useRef(false);
  const saveQueueRef = useRef<boolean>(false);

  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseAvailable) {
      setBootError('未配置 Supabase：请在 .env.local 中设置 NEXT_PUBLIC_SUPABASE_URL 和 NEXT_PUBLIC_SUPABASE_ANON_KEY');
      setActiveRootId(fallbackRootId);
      return;
    }

    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(LAST_ROOT_KEY) : null;
    if (stored) {
      setActiveRootId(stored);
      return;
    }

    (async () => {
      try {
        const root = await createRootNode('新建导图');
        window.localStorage.setItem(LAST_ROOT_KEY, root.id);
        setActiveRootId(root.id);
      } catch (err) {
        console.error(err);
        setBootError('Supabase 未配置或连接失败，请检查 NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY');
      }
    })();
  }, [setActiveRootId]);

  const graphQuery = useQuery({
    queryKey: ['graph', activeRootId],
    queryFn: () => fetchGraphNodes(activeRootId as string),
    enabled: supabaseAvailable && Boolean(activeRootId),
  });

  const graphNodes = (graphQuery.data ?? []) as NodeRow[];

  const mindMapData: MindMapData = useMemo(() => {
    if (!supabaseAvailable) {
      return {
        data: { text: '新建导图（未连接数据库）', expand: true, uid: fallbackRootId },
        children: [],
      };
    }

    if (!activeRootId) {
      return { data: { text: '加载中...', expand: true, uid: crypto.randomUUID() }, children: [] };
    }

    if (!graphNodes.length) {
      return { data: { text: '空白画布', expand: true, uid: activeRootId }, children: [] };
    }

    return buildMindMapTree(graphNodes, activeRootId);
  }, [activeRootId, graphNodes, supabaseAvailable, fallbackRootId]);

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);

    saveTimerRef.current = window.setTimeout(() => {
      saveNowRef.current?.();
    }, 500);
  }, []);

  const saveNowRef = useRef<(() => Promise<void>) | null>(null);

  const saveNow = useCallback(async () => {
    if (!supabaseAvailable) return;
    const rootId = activeRootId;
    const mindMap = mindMapRef.current as any;

    if (!rootId || !mindMap) return;

    // 如果正在保存，标记"需要再次保存"
    if (savingRef.current) {
      saveQueueRef.current = true;
      return;
    }

    savingRef.current = true;

    try {
      const getDataResult = mindMap.getData?.(true) ?? mindMap.getData?.() ?? null;
      if (!getDataResult) return;

      let tree = extractRootTree(getDataResult);
      tree = ensureRootUid(tree, rootId);

      // 删除队列中的节点
      const deleteIds = Array.from(deleteQueueRef.current);
      deleteQueueRef.current.clear();
      if (deleteIds.length) {
        await deleteNodesByIds(deleteIds);
      }

      // 保存所有节点
      const upserts = flattenMindMapTreeToUpserts(tree, rootId);
      await upsertGraphNodes(upserts);

      window.localStorage.setItem(LAST_ROOT_KEY, rootId);
    } catch (err) {
      console.error('保存失败:', err);
      setBootError('保存失败：' + (err instanceof Error ? err.message : '请检查 Supabase 连接与表结构'));
    } finally {
      savingRef.current = false;

      // 保存完成后，检查是否有新的编辑
      if (saveQueueRef.current) {
        saveQueueRef.current = false;
        scheduleSave(); // 触发下一次保存
      }
    }
  }, [activeRootId, scheduleSave]);

  saveNowRef.current = saveNow;

  const handleInstanceReady = useCallback(
    (instance: MindMapInstance) => {
      mindMapRef.current = instance;

      const anyMap = instance as any;

      try {
        anyMap.extendNodeDataNoStylePropList?.(['nodeType', 'isInPool']);
      } catch {
        // ignore
      }

      instance.on?.('before_show_text_edit', () => {
        isTextEditingRef.current = true;
      });

      instance.on?.('hide_text_edit', () => {
        isTextEditingRef.current = false;
      });

      instance.on?.('data_change', () => {
        // 防止 updateData 触发的递归
        if (isUpdatingUidsRef.current) return;

        const mindMap = mindMapRef.current as any;
        if (!mindMap) return;

        // 阶段 1：立即同步 UUID
        const currentTree = extractRootTree(mindMap.getData?.(true) ?? mindMap.getData?.());
        const ensured = ensureTreeUidsAreUuid(currentTree);

        if (ensured.changed) {
          isUpdatingUidsRef.current = true;
          try {
            mindMap.updateData?.(ensured.tree);
          } catch (err) {
            console.error('更新 UUID 失败:', err);
          } finally {
            isUpdatingUidsRef.current = false;
          }
          // ⚠️ 注意：这里不 return，继续执行保存
        }

        // 阶段 2：防抖保存
        scheduleSave();
      });

      instance.on?.('data_change_detail', (arr: any[]) => {
        for (const item of arr ?? []) {
          if (item?.type !== 'delete') continue;
          const ids = collectUidsFromTree(item.data as MindMapData);
          ids.forEach((id) => deleteQueueRef.current.add(id));
        }
        scheduleSave();
      });

      instance.keyCommand?.addShortcut?.('Space', async () => {
        if (!supabaseAvailable) return;
        if (isTextEditingRef.current) return;
        const selected = useWorkbenchStore.getState().selectedNodeId;
        if (!selected) return;

        try {
          await toggleNodeInPool(selected);
          queryClient.invalidateQueries({ queryKey: ['pool'] });
          setRightTab('pool');
        } catch (err) {
          console.error(err);
        }
      });
    },
    [queryClient, scheduleSave, setRightTab, setSelectedNodeId]
  );

  const handlePivot = useCallback(
    async (node: NodeRow) => {
      if (!supabaseAvailable) return;
      await saveNow();

      const newRoot = await createRootNode(node.content, node.id);
      await cloneFirstLevelChildrenToNewRoot({ sourceNodeId: node.id, newRootId: newRoot.id });

      window.localStorage.setItem(LAST_ROOT_KEY, newRoot.id);

      setActiveRootId(newRoot.id);
      setSelectedNodeId(newRoot.id);
      setRightTab('inspector');

      queryClient.invalidateQueries({ queryKey: ['graph', newRoot.id] });
    },
    [queryClient, saveNow, setActiveRootId, setRightTab, setSelectedNodeId]
  );

  return (
    <div className="flex min-h-screen bg-zinc-50 font-sans">
      <div className={classNames('flex flex-1 flex-col', isRightPanelCollapsed ? 'mr-2' : '')}>
        <header className="border-b border-zinc-200 bg-white px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold text-zinc-900">SEO 找词飞轮工作台</h1>
              <div className="text-xs text-zinc-500">左图右库 · Tab/Enter/Delete/Space</div>
            </div>
            <div className="text-xs text-zinc-500">
              Root: <span className="font-mono">{activeRootId?.slice(0, 8) ?? '—'}</span>
            </div>
          </div>
        </header>

        {bootError ? (
          <div className="border-b border-red-200 bg-red-50 px-6 py-3 text-sm text-red-700">{bootError}</div>
        ) : null}

        <div className="flex-1 p-4">
          <div className="h-[calc(100vh-130px)] rounded-lg border border-zinc-200 bg-[linear-gradient(to_right,#f4f4f5_1px,transparent_1px),linear-gradient(to_bottom,#f4f4f5_1px,transparent_1px)] bg-[size:24px_24px]">
            <MindMapWrapper
              data={mindMapData}
              style={{ width: '100%', height: '100%' }}
              className="h-full w-full"
              onNodeClick={(node: any) => {
                const uid = node?.nodeData?.data?.uid ?? node?.data?.uid;
                if (uid) setSelectedNodeId(uid);
              }}
              onInstanceReady={handleInstanceReady}
            />
          </div>
        </div>
      </div>

      {!isRightPanelCollapsed ? (
        <aside className="flex w-[420px] flex-col border-l border-zinc-200 bg-white">
          <header className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRightTab('inspector')}
                className={classNames(
                  'rounded-md px-3 py-1 text-sm',
                  rightTab === 'inspector' ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700'
                )}
              >
                属性
              </button>
              <button
                type="button"
                onClick={() => setRightTab('pool')}
                className={classNames(
                  'rounded-md px-3 py-1 text-sm',
                  rightTab === 'pool' ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700'
                )}
              >
                词池
              </button>
            </div>

            <button
              type="button"
              onClick={toggleRightPanel}
              className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-sm text-zinc-700 hover:bg-zinc-50"
              aria-label="收缩面板"
            >
              ⇥
            </button>
          </header>

          <div className="flex-1 overflow-hidden p-4">
            {!supabaseAvailable ? (
              <div className="text-sm text-zinc-600">
                需要配置 Supabase 才能使用入库、词池、Pivot、持久化等功能。
              </div>
            ) : rightTab === 'inspector' ? (
              <InspectorPanel graphNodes={graphNodes} />
            ) : (
              <KeywordPoolPanel onPivot={handlePivot} />
            )}
          </div>
        </aside>
      ) : (
        <button
          type="button"
          onClick={toggleRightPanel}
          className="self-center mt-4 mb-4 rounded-l-md border border-zinc-200 bg-white p-2 shadow-sm hover:bg-zinc-50"
          aria-label="展开面板"
        >
          ⇤
        </button>
      )}
    </div>
  );
}

