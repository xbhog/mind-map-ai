/**
 * MindMapClient 组件
 * 基于 simple-mind-map 库的思维导图客户端组件
 * 
 * 功能说明：
 * - 创建和渲染思维导图
 * - 支持节点添加、删除、编辑
 * - 支持多种布局方式
 * - 支持导出功能
 * 
 * Next.js 语法说明：
 * - 使用 'use client' 指令标记为客户端组件
 * - 使用 useRef 获取 DOM 元素引用
 * - 使用 useEffect 处理组件挂载时的初始化
 * - 使用 useState 管理组件状态
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import MindMap from 'simple-mind-map';
import type { MindMapData, MindMapOptions, MindMapInstance, MindMapNode } from '@/types/mindmap';

interface MindMapClientProps {
  // 思维导图的初始数据
  data?: MindMapData;
  // 组件样式
  style?: React.CSSProperties;
  // 思维导图配置选项
  options?: MindMapOptions;
}

/**
 * MindMapClient 组件
 * 
 * @param {MindMapClientProps} props - 组件属性
 * @returns {JSX.Element} 思维导图组件
 */
export default function MindMapClient({ 
  data, 
  style = { width: '100%', height: '600px' },
  options = {}
}: MindMapClientProps) {
  // 获取思维导图容器的引用
  const mindMapContainerRef = useRef<HTMLDivElement>(null);
  // 存储思维导图实例
  const mindMapInstanceRef = useRef<MindMapInstance | null>(null);
  // 管理组件加载状态
  const [isLoading, setIsLoading] = useState(true);
  // 管理错误状态
  const [error, setError] = useState<string | null>(null);

  /**
   * 初始化思维导图
   * 使用 useEffect 确保在客户端挂载后执行
   */
  useEffect(() => {
    // 检查容器是否存在
    if (!mindMapContainerRef.current) {
      // 使用 setTimeout 避免在 useEffect 中同步调用 setState
      setTimeout(() => {
        setError('思维导图容器未找到');
        setIsLoading(false);
      }, 0);
      return;
    }

    try {
      // 创建思维导图实例
      const mindMap = new MindMap({
        el: mindMapContainerRef.current,
        // 默认数据
        data: data || {
          data: {
            text: '根节点',
            expand: true
          },
          children: []
        },
        // 布局配置
        layout: 'logicalStructure', // 逻辑结构布局
        // 主题配置
        theme: 'default',
        // 主题配置
        themeConfig: {
          backgroundColor: '#fff',
          lineColor: '#666',
          lineWidth: 2,
          // 节点样式
          node: {
            fontSize: 14,
            color: '#333',
            backgroundColor: '#f5f5f5',
            borderColor: '#ddd',
            borderWidth: 1,
            borderRadius: 5
          },
          // 根节点样式
          root: {
            fontSize: 18,
            color: '#fff',
            backgroundColor: '#1890ff',
            borderColor: '#1890ff',
            borderWidth: 2,
            borderRadius: 8
          }
        },
        // 其他配置
        ...options
      });

      // 保存实例引用
      mindMapInstanceRef.current = mindMap as MindMapInstance;

      // 添加事件监听
      mindMap.on('node_click', (node: MindMapNode) => {
        console.log('节点被点击:', node);
      });

      mindMap.on('node_dblclick', (node: MindMapNode) => {
        console.log('节点被双击:', node);
      });

      // 设置加载完成
      setIsLoading(false);

      // 清理函数
      return () => {
        if (mindMapInstanceRef.current) {
          mindMapInstanceRef.current.destroy();
          mindMapInstanceRef.current = null;
        }
      };
    } catch (err) {
      console.error('思维导图初始化失败:', err);
      // 使用 setTimeout 避免在 useEffect 中同步调用 setState
      setTimeout(() => {
        setError('思维导图初始化失败');
        setIsLoading(false);
      }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 空依赖数组，确保只在组件挂载时执行一次

  /**
   * 添加新节点
   * @param {string} text - 节点文本
   * @param {MindMapNode} parentNode - 父节点
   */
  const addNode = (text: string = '新节点', parentNode?: MindMapNode) => {
    if (mindMapInstanceRef.current) {
      try {
        mindMapInstanceRef.current.addNode(text, parentNode);
      } catch (err) {
        console.error('添加节点失败:', err);
      }
    }
  };

  /**
   * 删除选中节点
   */
  const removeSelectedNode = () => {
    if (mindMapInstanceRef.current) {
      try {
        mindMapInstanceRef.current.removeNode();
      } catch (err) {
        console.error('删除节点失败:', err);
      }
    }
  };

  /**
   * 导出思维导图数据
   * @returns {MindMapData | null} 思维导图数据
   */
  const exportData = (): MindMapData | null => {
    if (mindMapInstanceRef.current) {
      return mindMapInstanceRef.current.getData();
    }
    return null;
  };

  /**
   * 重置思维导图
   */
  const reset = () => {
    if (mindMapInstanceRef.current) {
      mindMapInstanceRef.current.reset();
    }
  };

  // 渲染组件
  return (
    <div className="mind-map-client">
      {/* 工具栏 */}
      <div className="mind-map-toolbar" style={{ marginBottom: '10px' }}>
        <button 
          onClick={() => addNode()}
          disabled={isLoading || !!error}
          style={{ 
            marginRight: '10px', 
            padding: '5px 10px',
            backgroundColor: '#1890ff',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: isLoading || error ? 'not-allowed' : 'pointer'
          }}
        >
          添加节点
        </button>
        <button 
          onClick={removeSelectedNode}
          disabled={isLoading || !!error}
          style={{ 
            marginRight: '10px', 
            padding: '5px 10px',
            backgroundColor: '#ff4d4f',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: isLoading || error ? 'not-allowed' : 'pointer'
          }}
        >
          删除选中节点
        </button>
        <button 
          onClick={reset}
          disabled={isLoading || !!error}
          style={{ 
            marginRight: '10px', 
            padding: '5px 10px',
            backgroundColor: '#52c41a',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: isLoading || error ? 'not-allowed' : 'pointer'
          }}
        >
          重置
        </button>
        <button 
          onClick={() => {
            const data = exportData();
            if (data) {
              console.log('导出的数据:', data);
              alert('数据已导出到控制台');
            }
          }}
          disabled={isLoading || !!error}
          style={{ 
            padding: '5px 10px',
            backgroundColor: '#722ed1',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: isLoading || error ? 'not-allowed' : 'pointer'
          }}
        >
          导出数据
        </button>
      </div>

      {/* 思维导图容器 */}
      <div 
        ref={mindMapContainerRef}
        className="mind-map-container"
        style={{
          ...style,
          border: '1px solid #ddd',
          borderRadius: '8px',
          backgroundColor: '#fafafa'
        }}
      />

      {/* 加载状态 */}
      {isLoading && (
        <div style={{ 
          position: 'absolute', 
          top: '50%', 
          left: '50%', 
          transform: 'translate(-50%, -50%)',
          color: '#666'
        }}>
          思维导图加载中...
        </div>
      )}

      {/* 错误状态 */}
      {error && (
        <div style={{ 
          color: '#ff4d4f', 
          textAlign: 'center', 
          padding: '20px',
          backgroundColor: '#fff1f0',
          border: '1px solid #ffccc7',
          borderRadius: '4px'
        }}>
          错误: {error}
        </div>
      )}
    </div>
  );
}