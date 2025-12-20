'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  detectNodeType,
  fetchNode,
  updateNode,
  checkUrlDuplicate,
  fetchUrlAnalysis,
  upsertUrlAnalysis,
} from '@/features/nodes/nodesApi';
import { useWorkbenchStore } from '@/store/workbenchStore';
import { formatUrlForDisplay, detectUrlType } from '@/lib/urlUtils';
import type { NodeRow } from '@/types/nodes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

type Props = {
  graphNodes: NodeRow[];
};

function normalizeNumber(input: string | number | undefined | null): number | undefined {
  if (typeof input === 'number') return Number.isFinite(input) ? input : undefined;
  if (!input) return undefined;

  const trimmed = String(input).trim().toLowerCase();
  if (!trimmed) return undefined;

  // 处理逗号和空格
  let clean = trimmed.replace(/[, \s]/g, '');

  // 处理 K/M 后缀
  let multiplier = 1;
  if (clean.endsWith('k')) {
    multiplier = 1000;
    clean = clean.slice(0, -1);
  } else if (clean.endsWith('m')) {
    multiplier = 1000000;
    clean = clean.slice(0, -1);
  }

  // 处理 + 号和其他常见前缀后缀
  clean = clean.replace(/[+>]/g, '');

  const value = Number(clean);
  return Number.isFinite(value) ? value * multiplier : undefined;
}

export function InspectorPanel({ graphNodes }: Props) {
  const queryClient = useQueryClient();
  const selectedNodeId = useWorkbenchStore((s) => s.selectedNodeId);
  const activeRootId = useWorkbenchStore((s) => s.activeRootId);
  const isNodeEditing = useWorkbenchStore((s) => s.isNodeEditing);

  // 查询节点基本信息
  const { data: node, isLoading, error } = useQuery({
    queryKey: ['node', selectedNodeId],
    queryFn: () => fetchNode(selectedNodeId as string),
    enabled: Boolean(selectedNodeId),
  });

  // 查询URL分析数据 (仅对URL节点)
  const { data: urlAnalysis } = useQuery({
    queryKey: ['url-analysis', selectedNodeId],
    queryFn: () => fetchUrlAnalysis(selectedNodeId as string),
    enabled: Boolean(selectedNodeId && node?.type === 'url'),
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

  // ===== 关键词节点字段 =====
  const [content, setContent] = useState('');
  const [vol, setVol] = useState('');
  const [kd, setKd] = useState('');
  const [keywordNote, setKeywordNote] = useState('');
  const [evaluation, setEvaluation] = useState<'valuable' | 'useless' | ''>('');

  // ===== URL节点字段 =====
  const [urlContent, setUrlContent] = useState('');
  const [isAnalyzed, setIsAnalyzed] = useState(false);
  const [analysisNote, setAnalysisNote] = useState('');

  // ===== 通用状态 =====
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  // 初始化表单数据
  useEffect(() => {
    if (!node) return;

    if (node.type === 'url') {
      // URL节点
      setUrlContent(node.content ?? '');
      setIsAnalyzed(urlAnalysis?.is_analyzed ?? false);
      setAnalysisNote(urlAnalysis?.note ?? '');
    } else {
      // 关键词节点
      setContent(node.content ?? '');
      // 兼容性处理: 同时支持 vol 和 volume 字段
      const rawVol = node.seo_metrics?.vol ?? (node.seo_metrics as any)?.volume;
      setVol(rawVol !== undefined && rawVol !== null ? String(rawVol) : '');
      setKd(node.seo_metrics?.kd !== undefined && node.seo_metrics?.kd !== null ? String(node.seo_metrics.kd) : '');
      setKeywordNote(node.note ?? '');
      setEvaluation((node.seo_metrics?.evaluation as 'valuable' | 'useless' | '') ?? '');
    }

    setSaveError(null);
    setDuplicateError(null);
  }, [node, urlAnalysis]);

  // ===== 保存逻辑: 关键词节点 =====
  const handleSaveKeyword = async () => {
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
        note: keywordNote,
        seo_metrics: {
          ...(node.seo_metrics ?? {}),
          vol: nextVol,
          kd: nextKd,
          evaluation: evaluation || undefined,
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

  // ===== 保存逻辑: URL节点 =====
  const handleSaveUrl = async () => {
    if (!node) return;

    setSaving(true);
    setSaveError(null);
    setDuplicateError(null);

    try {
      // 1. 检查URL重复
      const duplicate = await checkUrlDuplicate(urlContent, node.id);
      if (duplicate) {
        setDuplicateError(
          `该URL已存在于节点: "${duplicate.content.slice(0, 50)}..."。请检查后重试。`
        );
        setSaving(false);
        return;
      }

      // 2. 更新 nodes.content
      await updateNode(node.id, { content: urlContent, type: 'url' });

      // 3. 更新 url_analysis
      await upsertUrlAnalysis(node.id, urlContent, {
        is_analyzed: isAnalyzed,
        note: analysisNote,
      });

      // 4. 刷新缓存
      queryClient.invalidateQueries({ queryKey: ['node', node.id] });
      queryClient.invalidateQueries({ queryKey: ['url-analysis', node.id] });
      if (activeRootId) queryClient.invalidateQueries({ queryKey: ['graph', activeRootId] });
    } catch (err) {
      console.error(err);
      setSaveError('保存失败');
    } finally {
      setSaving(false);
    }
  };

  // ===== 渲染: 关键词节点字段 =====
  const renderKeywordFields = () => (
    <>
      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-500">标题</div>
        <Input
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500">Volume</div>
          <Input
            id="node-volume"
            name="volume"
            inputMode="text"
            placeholder="例如: 1.2k 或 5000"
            value={vol}
            onChange={(e) => setVol(e.target.value)}
            className="text-sm"
          />
        </div>
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500">KD</div>
          <Input
            id="node-kd"
            name="kd"
            inputMode="numeric"
            value={kd}
            onChange={(e) => setKd(e.target.value)}
            className="text-sm"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-500">备注</div>
        <Textarea
          value={keywordNote}
          onChange={(e) => setKeywordNote(e.target.value)}
          rows={6}
          className="resize-none text-sm"
        />
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-500">价值评估</div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEvaluation(evaluation === 'valuable' ? '' : 'valuable')}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${evaluation === 'valuable'
                ? 'border-green-500 bg-green-50 text-green-700'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
              }`}
          >
            🟢 有价值
          </button>
          <button
            type="button"
            onClick={() => setEvaluation(evaluation === 'useless' ? '' : 'useless')}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${evaluation === 'useless'
                ? 'border-red-500 bg-red-50 text-red-700'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
              }`}
          >
            🔴 无价值
          </button>
        </div>
      </div>

      <Collapsible defaultOpen={false}>
        <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-t-md border border-amber-200 bg-amber-50 px-3 py-2 text-left text-sm font-medium text-amber-900 hover:bg-amber-100 transition-colors [&[data-state=open]]:rounded-b-none">
          <svg className="h-4 w-4 transition-transform [[data-state=open]>&]:rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          📋 判词规则
        </CollapsibleTrigger>
        <CollapsibleContent className="rounded-b-md border-x border-b border-amber-200 bg-amber-50 px-3 pb-3 pt-1">
          <div className="space-y-3 text-xs text-zinc-700">
            {/* 第一步 */}
            <div>
              <div className="font-semibold text-zinc-900 mb-1">第一步：看 SERP 形态</div>
              <ul className="list-disc pl-4 space-y-1">
                <li>在谷歌直接搜这个词，看前 10 个结果里，首页有多少、内页有多少</li>
                <li>对首页站点看整站月流量，对内页看该页面流量</li>
                <li>流量很大且排在前几名，说明对手不好打</li>
              </ul>
            </div>

            {/* 第二步 */}
            <div>
              <div className="font-semibold text-zinc-900 mb-1">第二步：看关键词和对手数据</div>
              <ul className="list-disc pl-4 space-y-1">
                <li>用 Ahrefs 查这个词的 KD、估算需要多少外链域名</li>
                <li>查看前三名页面的流量和各自外链域名数量</li>
                <li>结合谷歌趋势、Google Ads 看搜索量</li>
                <li>搜索量小但 KD 又高、对手外链多且强，可以放弃</li>
              </ul>
            </div>

            {/* 第三步 */}
            <div>
              <div className="font-semibold text-zinc-900 mb-1">第三步：算投入产出与场景决策</div>
              <ul className="list-disc pl-4 space-y-1">
                <li>选典型对手站，用 Ahrefs 看外链域名数</li>
                <li>用"页面预计流量 ÷ 外链域名数量"做粗略 ROI 估算</li>
                <li>
                  <strong>决策：</strong>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    <li><span className="font-medium">做内页</span>：不值得单独做站，但可作为现有网站功能页</li>
                    <li><span className="font-medium">练手项目</span>：新词、趋势上升、KD 中等</li>
                    <li><span className="font-medium">大词策略</span>：搜索量大、需求确定，需大量外链和长期运营</li>
                  </ul>
                </li>
              </ul>
            </div>

            {/* 快速排除清单 */}
            <div className="border-t border-zinc-200 pt-3">
              <div className="font-semibold text-zinc-900 mb-1">⚡ 快速排除清单</div>
              <div className="text-xs text-zinc-600 mb-1">符合以下任一条件可直接 pass：</div>
              <ul className="list-disc pl-4 space-y-1">
                <li>前5全是 Wikipedia/政府网站/Amazon 等巨头</li>
                <li>前1页有超过3个 Reddit/Quora（需求太零散）</li>
                <li>Google Trends 显示过去12个月搜索量持续下跌</li>
                <li>词里包含"free"但产品不做 freemium 模式</li>
              </ul>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-500">来源</div>
        <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
          {parentLabel || '—'}
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3">
        <div className="text-xs text-red-600">{saveError ?? ''}</div>
        <Button
          onClick={handleSaveKeyword}
          disabled={saving}
          size="sm"
          className="bg-zinc-900 hover:bg-zinc-800"
        >
          {saving ? '保存中...' : '保存'}
        </Button>
      </div>
    </>
  );

  // ===== 渲染: URL节点字段 =====
  const renderUrlFields = () => {
    // 检测 URL 类型
    const urlType = detectUrlType(urlContent);

    return (
      <>
        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500">URL</div>
          <Input
            value={urlContent}
            onChange={(e) => setUrlContent(e.target.value)}
            className="text-sm"
          />
          {/* URL 类型指示器 */}
          {urlType && (
            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-xs text-zinc-500">类型：</span>
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${urlType === 'homepage'
                  ? 'bg-green-50 text-green-700 ring-1 ring-inset ring-green-600/20'
                  : 'bg-zinc-100 text-zinc-700 ring-1 ring-inset ring-zinc-600/20'
                  }`}
              >
                {urlType === 'homepage' ? '首页' : '内页'}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500">分析状态</div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="is-analyzed"
              checked={isAnalyzed}
              onCheckedChange={(checked) => setIsAnalyzed(checked === true)}
            />
            <Label htmlFor="is-analyzed" className="text-sm text-zinc-700 cursor-pointer">
              已完成分析
            </Label>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-zinc-500">分析备注</div>
          <Textarea
            value={analysisNote}
            onChange={(e) => setAnalysisNote(e.target.value)}
            rows={6}
            placeholder="记录分析结果、关键发现等..."
            className="resize-none text-sm"
          />
        </div>

        {duplicateError && (
          <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
            ⚠️ {duplicateError}
          </div>
        )}

        <Button
          onClick={() => window.open(formatUrlForDisplay(urlContent), '_blank', 'noopener,noreferrer')}
          variant="outline"
          size="sm"
          className="w-full"
        >
          🔗 打开链接
        </Button>

        <div className="mt-auto flex items-center justify-between gap-3">
          <div className="text-xs text-red-600">{saveError ?? ''}</div>
          <Button
            onClick={handleSaveUrl}
            disabled={saving}
            size="sm"
            className="bg-zinc-900 hover:bg-zinc-800"
          >
            {saving ? '保存中...' : '保存'}
          </Button>
        </div>
      </>
    );
  };

  // ===== 公共加载和错误状态 =====
  if (!selectedNodeId) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="rounded-full bg-zinc-100 p-3">
          <svg
            className="h-6 w-6 text-zinc-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
        </div>
        <div className="space-y-1">
          <div className="text-sm font-medium text-zinc-900">未选择节点</div>
          <div className="text-xs text-zinc-500">点击画布中的节点查看详情</div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-full flex-col items-center justify-center">
        <div className="text-sm text-zinc-500">加载中...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="rounded-full bg-red-50 p-3">
          <svg
            className="h-6 w-6 text-red-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <div className="space-y-1">
          <div className="text-sm font-medium text-red-600">节点加载失败</div>
          <div className="text-xs text-zinc-500">请尝试重新选择节点</div>
        </div>
      </div>
    );
  }

  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="rounded-full bg-amber-50 p-3">
          <svg
            className="h-6 w-6 text-amber-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <div className="space-y-1">
          <div className="text-sm font-medium text-amber-600">节点不存在</div>
          <div className="text-xs text-zinc-500">该节点可能已被删除</div>
        </div>
      </div>
    );
  }

  if (isNodeEditing) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="rounded-full bg-blue-50 p-3">
          <svg
            className="h-6 w-6 text-blue-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
        </div>
        <div className="space-y-1">
          <div className="text-sm font-medium text-zinc-900">正在编辑节点</div>
          <div className="text-xs text-zinc-500">完成编辑后可查看详情</div>
        </div>
      </div>
    );
  }

  // ===== 主渲染逻辑: 根据节点类型分支 =====
  return (
    <div className="flex h-full flex-col gap-4">
      {node.type === 'url' ? renderUrlFields() : renderKeywordFields()}
    </div>
  );
}
