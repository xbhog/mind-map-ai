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
      <div className="mb-2 text-xs text-zinc-500">双击行或点 🚀 启动 开始新的飞轮。</div>

      <div className="flex-1 overflow-auto rounded-md border border-zinc-200 bg-white">
        <table className="w-full table-auto border-collapse text-sm">
          <thead className="sticky top-0 bg-zinc-50 text-xs text-zinc-600">
            <tr>
              <th className="px-3 py-2 text-left font-medium">关键词</th>
              <th className="px-3 py-2 text-left font-medium">流量</th>
              <th className="px-3 py-2 text-left font-medium">状态</th>
              <th className="px-3 py-2 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {nodes.map((row) => {
              const vol = typeof row.seo_metrics?.vol === 'number' ? row.seo_metrics.vol : '';
              const status = (row.pool_status ?? 'seed') as PoolStatus;
              const isPivoting = pivotingId === row.id;

              return (
                <tr
                  key={row.id}
                  onDoubleClick={async () => {
                    setPivotingId(row.id);
                    try {
                      await onPivot(row);
                    } finally {
                      setPivotingId(null);
                    }
                  }}
                  className="cursor-default border-t border-zinc-100 hover:bg-zinc-50"
                >
                  <td className="px-3 py-2">
                    <div className="line-clamp-2 break-words">{row.content}</div>
                  </td>
                  <td className="px-3 py-2 text-zinc-700">{vol}</td>
                  <td className="px-3 py-2">
                    <select
                      value={status}
                      onChange={async (e) => {
                        const next = e.target.value as PoolStatus;
                        await setPoolStatus(row.id, next);
                        queryClient.invalidateQueries({ queryKey: ['pool'] });
                      }}
                      className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-sm outline-none focus:border-zinc-400"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        setPivotingId(row.id);
                        try {
                          await onPivot(row);
                        } finally {
                          setPivotingId(null);
                        }
                      }}
                      disabled={isPivoting}
                      className="rounded-md border border-zinc-200 bg-white px-3 py-1 text-sm hover:bg-zinc-50 disabled:opacity-50"
                    >
                      {isPivoting ? '启动中...' : '🚀 启动'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}