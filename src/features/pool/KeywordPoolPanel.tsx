'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchPoolNodes, setPoolStatus } from '@/features/nodes/nodesApi';
import type { NodeRow, PoolStatus } from '@/types/nodes';

const STATUS_OPTIONS: Array<{ value: PoolStatus; label: string }> = [
  { value: 'seed', label: '🆕 待挖掘' },
  { value: 'active', label: '🏃 进行中' },
  { value: 'done', label: '✅ 已完成' },
  { value: 'hold', label: '🍂 搁置' },
];

type Props = {
  onPivot: (node: NodeRow) => Promise<void>;
};

export function KeywordPoolPanel({ onPivot }: Props) {
  const queryClient = useQueryClient();
  const [pivotingId, setPivotingId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['pool'],
    queryFn: fetchPoolNodes,
  });

  const nodes = data ?? [];

  if (isLoading) {
    return <div className="text-sm text-zinc-500">加载词池中...</div>;
  }

  if (error) {
    return <div className="text-sm text-red-600">词池加载失败</div>;
  }

  if (!nodes.length) {
    return <div className="text-sm text-zinc-500">还没有入库的关键词。选中节点按 Alt+S 入库。</div>;
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 text-xs text-zinc-500">双击卡片或点击 🚀 按钮开始新的飞轮</div>

      <div className="flex-1 space-y-2 overflow-auto">
        {nodes.map((row) => {
          const vol = typeof row.seo_metrics?.vol === 'number' ? row.seo_metrics.vol : null;
          const status = (row.pool_status ?? 'seed') as PoolStatus;
          const isPivoting = pivotingId === row.id;
          const statusLabel = STATUS_OPTIONS.find((opt) => opt.value === status)?.label ?? '🆕 待挖掘';

          return (
            <div
              key={row.id}
              onDoubleClick={async () => {
                setPivotingId(row.id);
                try {
                  await onPivot(row);
                } finally {
                  setPivotingId(null);
                }
              }}
              className="group cursor-pointer rounded-lg border border-zinc-200 bg-white p-3 transition-all hover:border-zinc-300 hover:shadow-sm"
            >
              {/* 关键词 + 流量 */}
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="break-words text-sm font-medium text-zinc-900 leading-snug">
                    {row.content}
                  </div>
                </div>
                {vol !== null && (
                  <div className="shrink-0 rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                    {vol.toLocaleString()}
                  </div>
                )}
              </div>

              {/* 状态选择器 + 启动按钮 */}
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <select
                    value={status}
                    onChange={async (e) => {
                      e.stopPropagation();
                      const next = e.target.value as PoolStatus;
                      await setPoolStatus(row.id, next);
                      queryClient.invalidateQueries({ queryKey: ['pool'] });
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs outline-none transition-colors focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    setPivotingId(row.id);
                    try {
                      await onPivot(row);
                    } finally {
                      setPivotingId(null);
                    }
                  }}
                  disabled={isPivoting}
                  className="shrink-0 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPivoting ? '启动中' : '🚀 启动'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}