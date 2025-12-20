'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchPoolNodes, setPoolStatus, toggleNodeInPool } from '@/features/nodes/nodesApi';
import type { NodeRow, PoolStatus } from '@/types/nodes';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';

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
            <Card
              key={row.id}
              onDoubleClick={async () => {
                setPivotingId(row.id);
                try {
                  await onPivot(row);
                } finally {
                  setPivotingId(null);
                }
              }}
              className="group cursor-pointer transition-all hover:border-zinc-300 hover:shadow-sm"
            >
              <CardContent className="p-3">
                {/* 关键词 + 流量 */}
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="break-words text-sm font-medium text-zinc-900 leading-snug">
                      {row.content}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {vol !== null && (
                      <div className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-tighter">
                        V: {vol.toLocaleString()}
                      </div>
                    )}
                    {typeof row.seo_metrics?.kd === 'number' && (
                      <div className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-tighter">
                        K: {row.seo_metrics.kd}
                      </div>
                    )}
                  </div>
                </div>

                {/* 状态选择器 + 启动按钮 */}
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <Select
                      value={status}
                      onValueChange={async (next) => {
                        await setPoolStatus(row.id, next as PoolStatus);
                        queryClient.invalidateQueries({ queryKey: ['pool'] });
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs" onClick={(e) => e.stopPropagation()}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    size="sm"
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
                    className="shrink-0 h-8 px-3 text-xs"
                  >
                    {isPivoting ? '启动中' : '🚀 启动'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-zinc-400 hover:text-red-600 hover:bg-red-50"
                    title="移出词池"
                    onClick={async (e) => {
                      e.stopPropagation();
                      // if (!confirm('确定要将该关键词移出词池吗？\n(这也将移除思维导图上的 ⭐ 标记)')) return;
                      await toggleNodeInPool(row.id, false);
                      queryClient.invalidateQueries({ queryKey: ['pool'] });
                      queryClient.invalidateQueries({ queryKey: ['graph'] }); // 刷新导图以移除 ⭐
                    }}
                  >
                    🗑️
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}