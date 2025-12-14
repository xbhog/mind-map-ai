'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { detectNodeType, fetchNode, updateNode } from '@/features/nodes/nodesApi';
import { useWorkbenchStore } from '@/store/workbenchStore';
import type { NodeRow } from '@/types/nodes';

type Props = {
  graphNodes: NodeRow[];
};

function normalizeNumber(input: string): number | undefined {
  const trimmed = input.trim();
  if (!trimmed) return undefined;

  const value = Number(trimmed);
  return Number.isFinite(value) ? value : undefined;
}

export function InspectorPanel({ graphNodes }: Props) {
  const queryClient = useQueryClient();
  const selectedNodeId = useWorkbenchStore((s) => s.selectedNodeId);
  const activeRootId = useWorkbenchStore((s) => s.activeRootId);

  const { data: node, isLoading, error } = useQuery({
    queryKey: ['node', selectedNodeId],
    queryFn: () => fetchNode(selectedNodeId as string),
    enabled: Boolean(selectedNodeId),
  });

  const byId = useMemo(() => {
    const map = new Map<string, NodeRow>();
    for (const row of graphNodes) map.set(row.id, row);
    return map;
  }, [graphNodes]);

  const parentLabel = useMemo(() => {
    if (!node?.parent_id) return '';
    return byId.get(node.parent_id)?.content ?? '';
  }, [byId, node?.parent_id]);

  const [content, setContent] = useState('');
  const [vol, setVol] = useState('');
  const [kd, setKd] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!node) return;

    setContent(node.content ?? '');
    setVol(typeof node.seo_metrics?.vol === 'number' ? String(node.seo_metrics.vol) : '');
    setKd(typeof node.seo_metrics?.kd === 'number' ? String(node.seo_metrics.kd) : '');
    setNote(node.note ?? '');
    setSaveError(null);
  }, [node]);

  const canOpenLink = node?.type === 'url';

  const handleSave = async () => {
    if (!node) return;

    const nextVol = normalizeNumber(vol);
    const nextKd = normalizeNumber(kd);

    if (typeof nextVol === 'number' && nextVol < 0) {
      setSaveError('Volume 必须 >= 0');
      return;
    }
    if (typeof nextKd === 'number' && (nextKd < 0 || nextKd > 100)) {
      setSaveError('KD 需要在 0-100 之间');
      return;
    }

    setSaving(true);
    setSaveError(null);

    try {
      const nextType = node.type === 'root' ? 'root' : detectNodeType(content);
      await updateNode(node.id, {
        content,
        type: nextType,
        note,
        seo_metrics: {
          ...(node.seo_metrics ?? {}),
          vol: nextVol,
          kd: nextKd,
        },
      });

      queryClient.invalidateQueries({ queryKey: ['node', node.id] });
      queryClient.invalidateQueries({ queryKey: ['pool'] });
      if (activeRootId) queryClient.invalidateQueries({ queryKey: ['graph', activeRootId] });
    } catch (err) {
      console.error(err);
      setSaveError('保存失败');
    } finally {
      setSaving(false);
    }
  };

  if (!selectedNodeId) {
    return <div className="text-sm text-zinc-500">选择一个节点以查看详情。</div>;
  }

  if (isLoading) {
    return <div className="text-sm text-zinc-500">加载中...</div>;
  }

  if (error || !node) {
    return <div className="text-sm text-red-600">节点加载失败</div>;
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-500">标题</div>
        <input
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500">Volume</div>
          <input
            inputMode="numeric"
            value={vol}
            onChange={(e) => setVol(e.target.value)}
            className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
          />
        </div>
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500">KD</div>
          <input
            inputMode="numeric"
            value={kd}
            onChange={(e) => setKd(e.target.value)}
            className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-500">备注</div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={6}
          className="w-full resize-none rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
        />
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-500">来源</div>
        <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
          {parentLabel || '—'}
        </div>
      </div>

      {canOpenLink ? (
        <button
          type="button"
          onClick={() => window.open(node.content, '_blank', 'noopener,noreferrer')}
          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm hover:bg-zinc-50"
        >
          打开链接
        </button>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-3">
        <div className="text-xs text-red-600">{saveError ?? ''}</div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {saving ? '保存中...' : '保存'}
        </button>
      </div>
    </div>
  );
}