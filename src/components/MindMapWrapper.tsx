'use client';

import { useEffect, useState } from 'react';
import type { MindMapData, MindMapInstance, MindMapNode, MindMapOptions } from '@/types/mindmap';
import type { default as MindMapClientComponent } from './MindMapClient';

export type MindMapWrapperProps = {
  data: MindMapData;
  style?: React.CSSProperties;
  options?: MindMapOptions;
  className?: string;
  onNodeClick?: (node: MindMapNode) => void;
  onNodeDoubleClick?: (node: MindMapNode) => void;
  onInstanceReady?: (instance: MindMapInstance) => void;
  onSpaceKey?: () => void;
};

export default function MindMapWrapper({
  data,
  style = { width: '100%', height: '600px' },
  options = {},
  className,
  onNodeClick,
  onNodeDoubleClick,
  onInstanceReady,
  onSpaceKey,
}: MindMapWrapperProps) {
  const [isClient, setIsClient] = useState(false);
  const [MindMapClient, setMindMapClient] = useState<typeof MindMapClientComponent | null>(null);

  useEffect(() => {
    setIsClient(true);
    import('./MindMapClient')
      .then((module) => setMindMapClient(() => module.default))
      .catch((err) => console.error('加载 MindMapClient 组件失败:', err));
  }, []);

  if (!isClient || !MindMapClient) {
    return (
      <div
        style={{
          width: style.width || '100%',
          height: style.height || '600px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#ffffff',
          border: '1px solid #e4e4e7',
          borderRadius: '8px',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '14px', color: '#52525b', marginBottom: '6px' }}>思维导图加载中...</div>
          <div style={{ fontSize: '12px', color: '#a1a1aa' }}>请稍候，正在初始化...</div>
        </div>
      </div>
    );
  }

  return (
    <div className={className} style={{ width: style.width ?? '100%', height: style.height ?? '100%', ...(style ?? {}) }}>
      <MindMapClient
        data={data}
        options={options}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onInstanceReady={onInstanceReady}
        onSpaceKey={onSpaceKey}
      />
    </div>
  );
}