'use client';

import { useState, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useWorkbenchStore } from '@/store/workbenchStore';
import { fetchAllRootNodes, createRootNode, deleteRootNode } from '@/features/nodes/nodesApi';
import type { NodeRow } from '@/types/nodes';

const LAST_ROOT_KEY = 'mindmap:last_root_id';

export function MapListDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const activeRootId = useWorkbenchStore((s) => s.activeRootId);
  const setActiveRootId = useWorkbenchStore((s) => s.setActiveRootId);

  // 查询所有根节点
  const { data: allMaps = [], isLoading } = useQuery({
    queryKey: ['all-root-nodes'],
    queryFn: fetchAllRootNodes,
    staleTime: 30_000, // 30秒缓存
  });

  // 当前导图名称
  const currentMap = allMaps.find((m) => m.id === activeRootId);
  const currentTitle = currentMap?.content ?? '未命名导图';

  // 最近打开的导图（前5个，排除当前）
  const recentMaps = allMaps.filter((m) => m.id !== activeRootId).slice(0, 5);

  // 过滤导图列表
  const filteredMaps = searchQuery
    ? allMaps.filter((m) =>
        m.content?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : allMaps;

  // 点击外部关闭
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSwitchMap = (rootId: string) => {
    setActiveRootId(rootId);
    window.localStorage.setItem(LAST_ROOT_KEY, rootId);
    setIsOpen(false);
    queryClient.invalidateQueries({ queryKey: ['graph', rootId] });
  };

  const handleCreateNew = async () => {
    try {
      const newRoot = await createRootNode('新建导图');
      queryClient.invalidateQueries({ queryKey: ['all-root-nodes'] });
      handleSwitchMap(newRoot.id);
    } catch (err) {
      console.error(err);
      alert('创建导图失败：' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  const handleDelete = async (rootId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('确定删除这个导图吗？此操作不可恢复。')) return;

    try {
      await deleteRootNode(rootId);
      queryClient.invalidateQueries({ queryKey: ['all-root-nodes'] });

      // 如果删除的是当前导图，切换到第一个
      if (rootId === activeRootId) {
        const remaining = allMaps.filter((m) => m.id !== rootId);
        if (remaining.length > 0) {
          handleSwitchMap(remaining[0].id);
        } else {
          handleCreateNew();
        }
      }
    } catch (err) {
      console.error(err);
      alert('删除失败：' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50"
      >
        <span className="max-w-[200px] truncate">{currentTitle}</span>
        <span className="text-zinc-400">▼</span>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[320px] rounded-lg border border-zinc-200 bg-white shadow-lg">
          {/* 最近打开 */}
          {recentMaps.length > 0 && (
            <div className="border-b border-zinc-100 p-2">
              <div className="px-2 py-1 text-xs font-medium text-zinc-500">📌 最近打开</div>
              {recentMaps.map((map) => (
                <button
                  key={map.id}
                  type="button"
                  onClick={() => handleSwitchMap(map.id)}
                  className="flex w-full items-center justify-between rounded px-2 py-2 text-left text-sm hover:bg-zinc-50"
                >
                  <span className="flex-1 truncate text-zinc-800">{map.content}</span>
                  <span className="text-xs text-zinc-400">
                    {formatTimeAgo(map.updated_at)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* 所有导图 */}
          <div className="max-h-[300px] overflow-y-auto p-2">
            <div className="flex items-center justify-between px-2 py-1">
              <div className="text-xs font-medium text-zinc-500">
                📋 所有导图 ({allMaps.length})
              </div>
              <input
                type="text"
                placeholder="搜索..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded border border-zinc-200 px-2 py-0.5 text-xs"
              />
            </div>

            {isLoading ? (
              <div className="py-4 text-center text-xs text-zinc-400">加载中...</div>
            ) : filteredMaps.length === 0 ? (
              <div className="py-4 text-center text-xs text-zinc-400">
                {searchQuery ? '没有匹配的导图' : '暂无导图'}
              </div>
            ) : (
              filteredMaps.map((map) => (
                <div
                  key={map.id}
                  className="group flex items-center justify-between rounded px-2 py-2 hover:bg-zinc-50"
                >
                  <button
                    type="button"
                    onClick={() => handleSwitchMap(map.id)}
                    className="flex-1 truncate text-left text-sm"
                  >
                    {map.id === activeRootId && <span className="mr-1 text-green-600">✓</span>}
                    <span className={map.id === activeRootId ? 'font-medium text-zinc-900' : 'text-zinc-700'}>
                      {map.content}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(map.id, e)}
                    className="ml-2 opacity-0 transition-opacity group-hover:opacity-100"
                    title="删除"
                  >
                    🗑️
                  </button>
                </div>
              ))
            )}
          </div>

          {/* 创建新导图 */}
          <div className="border-t border-zinc-100 p-2">
            <button
              type="button"
              onClick={handleCreateNew}
              className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm font-medium text-blue-600 hover:bg-blue-50"
            >
              <span>➕</span>
              <span>创建新导图</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function formatTimeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  const now = Date.now();
  const diff = now - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return '今天';
  if (days === 1) return '昨天';
  if (days < 7) return `${days}天前`;
  if (days < 30) return `${Math.floor(days / 7)}周前`;
  return `${Math.floor(days / 30)}个月前`;
}
