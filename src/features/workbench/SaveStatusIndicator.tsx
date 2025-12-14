'use client';

import { useWorkbenchStore } from '@/store/workbenchStore';

export function SaveStatusIndicator() {
  const saveStatus = useWorkbenchStore((s) => s.saveStatus);
  const saveError = useWorkbenchStore((s) => s.saveError);
  const setSaveStatus = useWorkbenchStore((s) => s.setSaveStatus);

  if (saveStatus === 'idle') return null;

  return (
    <div className="flex items-center gap-2 text-sm">
      {saveStatus === 'saving' && (
        <>
          <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-zinc-400 border-t-transparent"></span>
          <span className="text-zinc-600">保存中...</span>
        </>
      )}

      {saveStatus === 'saved' && (
        <>
          <span className="text-green-600">✓</span>
          <span className="text-zinc-600">已保存</span>
        </>
      )}

      {saveStatus === 'error' && (
        <>
          <span className="text-red-600">⚠</span>
          <div className="flex flex-col gap-1">
            <span className="text-red-600 text-sm font-medium">
              {saveError?.startsWith('URL重复:') ? 'URL已存在,无法保存' : '保存失败'}
            </span>
            {saveError && (
              <span className="text-red-600 text-xs max-w-sm" title={saveError}>
                {saveError.length > 80 ? saveError.slice(0, 80) + '...' : saveError}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSaveStatus('idle')}
            className="rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs text-red-700 hover:bg-red-100 whitespace-nowrap"
          >
            {saveError?.startsWith('URL重复:') ? '关闭' : '重试'}
          </button>
        </>
      )}
    </div>
  );
}
