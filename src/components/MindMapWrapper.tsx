/**
 * MindMapWrapper 组件
 * 用于包装 MindMapClient 组件的客户端包装器
 * 解决 Next.js 16 中 dynamic import 的限制
 * 
 * Next.js 语法说明：
 * - 使用 'use client' 指令确保这是一个客户端组件
 * - 使用 useEffect 和 useState 确保只在客户端渲染
 * - 避免在服务端访问浏览器特定的 API
 */

'use client';

import { useEffect, useState } from 'react';
import type { MindMapData, MindMapOptions } from '@/types/mindmap';
import type { default as MindMapClientComponent } from './MindMapClient';

interface MindMapWrapperProps {
  // 思维导图的初始数据
  data?: MindMapData;
  // 组件样式
  style?: React.CSSProperties;
  // 思维导图配置选项
  options?: MindMapOptions;
}

/**
 * MindMapWrapper 组件
 * 这是一个客户端包装器组件，用于在服务端组件中使用 MindMapClient
 * 使用延迟加载确保组件只在客户端完全渲染
 * 
 * @param {MindMapWrapperProps} props - 组件属性
 * @returns {JSX.Element} 思维导图包装器组件
 */
export default function MindMapWrapper({ 
  data, 
  style = { width: '100%', height: '600px' },
  options = {}
}: MindMapWrapperProps) {
  // 使用状态管理来确保客户端渲染
  const [isClient, setIsClient] = useState(false);
  const [MindMapClient, setMindMapClient] = useState<typeof MindMapClientComponent | null>(null);

  /**
   * 使用 useEffect 确保只在客户端执行
   * 避免在服务端渲染时访问浏览器 API
   */
  useEffect(() => {
    // 标记为客户端环境
    setIsClient(true);
    
    // 动态导入 MindMapClient 组件
    import('./MindMapClient').then(module => {
      setMindMapClient(() => module.default);
    }).catch(err => {
      console.error('加载 MindMapClient 组件失败:', err);
    });
  }, []); // 空依赖数组，确保只在组件挂载时执行一次

  // 如果还没有准备好，显示加载状态
  if (!isClient || !MindMapClient) {
    return (
      <div style={{ 
        width: style.width || '100%', 
        height: style.height || '600px',
        display: 'flex',
        flexDirection: 'column' as const,
        backgroundColor: '#ffffff',
        border: '1px solid #dee2e6',
        borderRadius: '8px'
      }}>
        {/* 工具栏占位符 */}
        <div style={{ 
          padding: '10px',
          borderBottom: '1px solid #dee2e6',
          backgroundColor: '#f8f9fa'
        }}>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button disabled style={{ 
              padding: '5px 10px',
              backgroundColor: '#ccc',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'not-allowed'
            }}>添加节点</button>
            <button disabled style={{ 
              padding: '5px 10px',
              backgroundColor: '#ccc',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'not-allowed'
            }}>删除选中节点</button>
            <button disabled style={{ 
              padding: '5px 10px',
              backgroundColor: '#ccc',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'not-allowed'
            }}>重置</button>
            <button disabled style={{ 
              padding: '5px 10px',
              backgroundColor: '#ccc',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'not-allowed'
            }}>导出数据</button>
          </div>
        </div>
        {/* 加载状态 */}
        <div style={{ 
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '16px', color: '#666', marginBottom: '10px' }}>
              思维导图加载中...
            </div>
            <div style={{ fontSize: '14px', color: '#999' }}>
              请稍候，正在初始化...
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 客户端渲染 MindMapClient 组件
  return (
    <div className="mind-map-wrapper" style={{ width: '100%', height: '100%' }}>
      <MindMapClient
        data={data}
        style={style}
        options={options}
      />
    </div>
  );
}