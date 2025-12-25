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
import { SaveStatusIndicator } from '@/features/workbench/SaveStatusIndicator';
import { MapListDropdown } from '@/features/workbench/MapListDropdown';
import type { NodeRow } from '@/types/nodes';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

const LAST_ROOT_KEY = 'mindmap:last_root_id';

const MINDMAP_STYLE = { width: '100%', height: '100%' };
const MINDMAP_OPTIONS = {};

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
  const setIsNodeEditing = useWorkbenchStore((s) => s.setIsNodeEditing);

  const setSaveStatus = useWorkbenchStore((s) => s.setSaveStatus);
  const setLastSaveTime = useWorkbenchStore((s) => s.setLastSaveTime);
  const setSaveError = useWorkbenchStore((s) => s.setSaveError);

  const mindMapRef = useRef<MindMapInstance | null>(null);
  const isTextEditingRef = useRef(false);
  const isUpdatingUidsRef = useRef(false);
  const deleteQueueRef = useRef<Set<string>>(new Set());
  const savingRef = useRef(false);
  const saveQueueRef = useRef<boolean>(false);
  const hasUserEditedRef = useRef<boolean>(false); // 标记用户是否进行过编辑操作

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

  // 切换导图时重置编辑标志
  useEffect(() => {
    hasUserEditedRef.current = false;
  }, [activeRootId]);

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

  // 注释: 已禁用自动保存功能，改为手动保存(Ctrl+S)
  const scheduleSave = useCallback(() => {
    // 自动保存已禁用
    // if (isTextEditingRef.current) return;
    // if (!hasUserEditedRef.current) return;
    // if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    // saveTimerRef.current = window.setTimeout(() => {
    //   saveNowRef.current?.();
    // }, 500);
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
    setSaveStatus('saving');

    try {
      // 先立即处理删除队列，确保删除操作在upsert之前完成
      const deleteIds = Array.from(deleteQueueRef.current);
      deleteQueueRef.current.clear();
      if (deleteIds.length) {
        await deleteNodesByIds(deleteIds);
      }

      const getDataResult = mindMap.getData?.(true) ?? mindMap.getData?.() ?? null;
      if (!getDataResult) return;

      let tree = extractRootTree(getDataResult);
      tree = ensureRootUid(tree, rootId);

      // 提取 view 数据（用于保存根节点位置）
      const viewData = (getDataResult as any)?.view || null;

      // 保存所有节点，但过滤掉已删除的节点
      const upserts = flattenMindMapTreeToUpserts(tree, rootId)
        .filter(node => !deleteIds.includes(node.id));

      if (upserts.length) {
        await upsertGraphNodes(upserts, viewData);
      }

      // 刷新缓存，确保获取最新数据
      queryClient.invalidateQueries({ queryKey: ['graph', rootId] });

      window.localStorage.setItem(LAST_ROOT_KEY, rootId);

      setSaveStatus('saved');
      setLastSaveTime(Date.now());
      setSaveError(null);
    } catch (err) {
      console.error('保存失败:', err);
      setSaveStatus('error');
      setSaveError(err instanceof Error ? err.message : '请检查 Supabase 连接与表结构');

      // 保存失败时,强制刷新思维导图到数据库的正确状态
      try {
        // 1. 重新从数据库获取最新数据
        const freshNodes = await fetchGraphNodes(rootId);
        const freshTree = buildMindMapTree(freshNodes, rootId);

        // 2. 强制更新思维导图
        if (mindMap?.setData) {
          mindMap.setData(freshTree);
        }

        // 3. 刷新缓存
        queryClient.invalidateQueries({ queryKey: ['graph', rootId] });
      } catch (refreshErr) {
        console.error('刷新思维导图失败:', refreshErr);
      }
    } finally {
      savingRef.current = false;

      // 保存完成后，检查是否有新的编辑
      if (saveQueueRef.current) {
        saveQueueRef.current = false;
        scheduleSave(); // 触发下一次保存
      }
    }
  }, [activeRootId, scheduleSave, setSaveStatus, setLastSaveTime, setSaveError]);

  saveNowRef.current = saveNow;

  // Ctrl+S 快捷键保存
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveNowRef.current?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 多 URL 粘贴处理
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      console.log('[Paste] 事件触发');

      // 如果用户正在编辑文本，不拦截粘贴
      if (isTextEditingRef.current) {
        console.log('[Paste] 用户正在编辑文本，跳过');
        return;
      }

      // 检查焦点是否在输入框中
      const activeElement = document.activeElement as HTMLElement | null;
      if (activeElement) {
        const tag = activeElement.tagName;
        console.log('[Paste] 当前焦点元素:', tag);
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || activeElement.isContentEditable) {
          console.log('[Paste] 焦点在输入框中，跳过');
          return;
        }
      }

      // 获取选中节点
      const selectedNodeId = useWorkbenchStore.getState().selectedNodeId;
      console.log('[Paste] 选中节点ID:', selectedNodeId);
      if (!selectedNodeId) {
        console.log('[Paste] 没有选中节点，跳过');
        return;
      }

      // 获取剪贴板文本
      const text = e.clipboardData?.getData('text/plain');
      console.log('[Paste] 剪贴板文本:', text);
      if (!text) {
        console.log('[Paste] 剪贴板为空，跳过');
        return;
      }

      // 解析 URL（按行分隔）
      // 清理零宽字符等不可见 Unicode 字符 (ZWSP, ZWNJ, ZWJ, BOM 等)
      const cleanText = text.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '');
      const lines = cleanText.split(/[\r\n]+/).map((line) => line.trim()).filter(Boolean);
      console.log('[Paste] 解析行数:', lines.length, lines);

      // 检测 URL 的正则表达式
      const urlRegex = /^(https?:\/\/|www\.)[^\s]+$/i;
      const urls = lines.filter((line) => urlRegex.test(line));
      console.log('[Paste] 检测到的URL数量:', urls.length, urls);

      // 如果只有一个 URL 或没有 URL，让默认行为处理
      if (urls.length <= 1) {
        console.log('[Paste] URL数量不足2个，使用默认行为');
        return;
      }

      // 阻止默认粘贴行为
      e.preventDefault();
      console.log('[Paste] 已阻止默认行为');

      const mindMap = mindMapRef.current as any;
      if (!mindMap) {
        console.log('[Paste] mindMap 实例不存在');
        return;
      }
      console.log('[Paste] mindMap 实例:', mindMap);
      console.log('[Paste] execCommand:', mindMap.execCommand);

      // 找到选中节点并激活
      try {
        const renderer = mindMap.renderer;
        console.log('[Paste] renderer:', renderer);
        if (!renderer) {
          console.log('[Paste] renderer 不存在');
          return;
        }

        // 遍历节点找到选中的节点
        const findNodeByUid = (node: any): any => {
          if (node?.nodeData?.data?.uid === selectedNodeId) return node;
          const children = node?.children || [];
          for (const child of children) {
            const found = findNodeByUid(child);
            if (found) return found;
          }
          return null;
        };

        const selectedNode = findNodeByUid(renderer.root);
        console.log('[Paste] 找到的选中节点:', selectedNode);

        if (selectedNode) {
          // 先清除所有激活状态，再激活选中的节点
          mindMap.execCommand('CLEAR_ACTIVE_NODE');
          selectedNode.active?.();
          console.log('[Paste] 已激活节点');
        } else {
          console.log('[Paste] 未找到选中节点，使用根节点');
          // 如果找不到选中节点，使用根节点
          renderer.root?.active?.();
        }
      } catch (err) {
        console.warn('[Paste] 激活节点失败:', err);
      }

      // 使用 INSERT_MULTI_CHILD_NODE 一次性插入多个子节点
      // 参考文档: https://wanglin2.github.io/mind-map-docs/course/course3.html
      console.log('[Paste] 开始创建子节点...');
      try {
        // 构建子节点数据数组
        const childList = urls.map((url) => ({
          data: {
            text: url,
            uid: crypto.randomUUID(),
          },
        }));
        console.log('[Paste] 子节点数据:', childList);

        // 使用 INSERT_MULTI_CHILD_NODE 命令一次性插入多个子节点
        // 参数: (要插入节点的节点数组, 子节点数据数组)
        mindMap.execCommand('INSERT_MULTI_CHILD_NODE', [], childList);
        console.log('[Paste] 子节点创建成功');
      } catch (err) {
        console.error('[Paste] 创建子节点失败:', err);
      }

      // 标记用户已编辑
      hasUserEditedRef.current = true;
      console.log('[Paste] 处理完成');
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const handleInstanceReady = useCallback(
    (instance: MindMapInstance) => {
      mindMapRef.current = instance;

      const anyMap = instance as any;

      try {
        anyMap.extendNodeDataNoStylePropList?.(['nodeType', 'isInPool']);
      } catch {
        // ignore
      }

      // 恢复根节点的 view 数据（位置信息）
      if (activeRootId && graphNodes.length) {
        const rootNode = graphNodes.find(node => node.id === activeRootId && node.type === 'root');
        if (rootNode?.view_data) {
          try {
            // 使用 view.setTransformData 恢复视图位置
            anyMap.view?.setTransformData?.(rootNode.view_data);
          } catch (err) {
            console.warn('Failed to restore view data:', err);
          }
        }
      }

      instance.on?.('before_show_text_edit', () => {
        isTextEditingRef.current = true;
        setIsNodeEditing(true);
      });

      instance.on?.('hide_text_edit', () => {
        isTextEditingRef.current = false;
        setIsNodeEditing(false);
        // 标记用户已编辑
        hasUserEditedRef.current = true;
        // 编辑结束后触发一次保存
        scheduleSave();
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
          const action = item?.action ?? item?.type;
          if (action !== 'delete') continue;
          const ids = collectUidsFromTree(item.data as MindMapData);
          ids.forEach((id) => deleteQueueRef.current.add(id));
        }
        // 标记用户已编辑（添加/删除节点）
        hasUserEditedRef.current = true;
        scheduleSave();
      });

      // 监听视图变化（拖动、缩放等）
      instance.on?.('view_data_change', () => {
        // 标记用户已编辑（拖动视图）
        hasUserEditedRef.current = true;
        scheduleSave();
      });
    },
    [queryClient, scheduleSave, activeRootId, graphNodes]
  );

  const handleSpaceKey = useCallback(async () => {
    console.log('handleSpaceKey called. SupabaseAvailable:', supabaseAvailable);
    if (!supabaseAvailable) return;
    const selected = useWorkbenchStore.getState().selectedNodeId;
    console.log('Selected Node ID:', selected);
    if (!selected) {
      alert('请先选择一个节点'); // 如果未选择节点，给出提示
      return;
    }

    try {
      // 标记用户已编辑（入库操作）
      hasUserEditedRef.current = true;
      await toggleNodeInPool(selected);
      queryClient.invalidateQueries({ queryKey: ['pool'] });
      setRightTab('pool');
    } catch (err) {
      console.error(err);
    }
  }, [supabaseAvailable, queryClient, setRightTab]);

  const handlePivot = useCallback(
    async (node: NodeRow) => {
      if (!supabaseAvailable) return;
      await saveNow();

      const newRoot = await createRootNode(node.content, node.id, node.seo_metrics, node.note);
      await cloneFirstLevelChildrenToNewRoot({ sourceNodeId: node.id, newRootId: newRoot.id });

      window.localStorage.setItem(LAST_ROOT_KEY, newRoot.id);

      setActiveRootId(newRoot.id);
      setSelectedNodeId(newRoot.id);
      setRightTab('inspector');

      queryClient.invalidateQueries({ queryKey: ['graph', newRoot.id] });
    },
    [queryClient, saveNow, setActiveRootId, setRightTab, setSelectedNodeId]
  );

  const handleNodeClick = useCallback(
    (node: any) => {
      const uid = node?.nodeData?.data?.uid ?? node?.data?.uid;
      if (uid) setSelectedNodeId(uid);
    },
    [setSelectedNodeId]
  );

  return (
    <div className="flex min-h-screen bg-zinc-50 font-sans">
      <div className={`flex flex-1 flex-col ${isRightPanelCollapsed ? 'mr-2' : ''}`}>
        <header className="border-b border-zinc-200 bg-white px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold text-zinc-900">飞轮工作台</h1>
              <div className="text-xs text-zinc-500">左图右库 · Tab/Enter/Delete/Alt+1 · Ctrl+S保存</div>
            </div>

            <div className="flex items-center gap-4">
              {supabaseAvailable && <MapListDropdown />}
              {supabaseAvailable && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => saveNowRef.current?.()}
                  className="flex items-center gap-2"
                  title="保存 (Ctrl+S)"
                >
                  <span>💾</span>
                  <span>保存</span>
                </Button>
              )}
              {supabaseAvailable && <SaveStatusIndicator />}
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
              style={MINDMAP_STYLE}
              options={MINDMAP_OPTIONS}
              className="h-full w-full"
              onNodeClick={handleNodeClick}
              onInstanceReady={handleInstanceReady}
              onSpaceKey={handleSpaceKey}
            />
          </div>
        </div>
      </div>

      {!isRightPanelCollapsed ? (
        <aside className="flex w-[420px] flex-col border-l border-zinc-200 bg-white">
          <header className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3">
            <Tabs value={rightTab} onValueChange={(value) => setRightTab(value as 'inspector' | 'pool')}>
              <TabsList>
                <TabsTrigger value="inspector">属性</TabsTrigger>
                <TabsTrigger value="pool">词池</TabsTrigger>
              </TabsList>
            </Tabs>

            <Button
              variant="outline"
              size="sm"
              onClick={toggleRightPanel}
              aria-label="收缩面板"
            >
              ⇥
            </Button>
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
        <Button
          variant="outline"
          onClick={toggleRightPanel}
          className="self-center mt-4 mb-4 rounded-l-md p-2 shadow-sm"
          aria-label="展开面板"
        >
          ⇤
        </Button>
      )}
    </div>
  );
}
