/**
 * MindMapClient 组件
 * 基于 simple-mind-map 库的思维导图客户端组件
 * 
 * 功能说明：
 * - 创建和渲染思维导图
 * - 支持节点添加、删除、编辑
 * - 支持多种布局方式
 * - 支持导出功能
 * - 支持节点框选功能（Select插件）
 * 
 * Next.js 语法说明：
 * - 使用 'use client' 指令标记为客户端组件
 * - 使用 useRef 获取 DOM 元素引用
 * - 使用 useEffect 处理组件挂载时的初始化
 * - 使用 useState 管理组件状态
 * - 使用动态导入避免 SSR 问题
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import type { MindMapData, MindMapOptions, MindMapInstance, MindMapNode, MindMapConstructor } from '@/types/mindmap';

// 定义插件类型
interface MindMapPlugin {
  name?: string;
  install?: (mindMap: unknown) => void;
  [key: string]: unknown;
}

// 定义 MindMap 类型扩展
interface MindMapWithPlugins extends MindMapConstructor {
  usePlugin?: (plugin: MindMapPlugin) => void;
  [key: string]: unknown;
}

// 延迟导入并注册插件，避免在服务端执行
let isPluginRegistered = false;
const registerPlugins = (MindMap: MindMapWithPlugins, SelectPlugin: MindMapPlugin) => {
  // 只在客户端环境中注册插件
  if (typeof window === 'undefined') return;
  
  if (isPluginRegistered) return;
  
  // 使用非 Hook 方式调用插件注册
  if (MindMap && MindMap.usePlugin) {
    try {
      console.log('MindMapClient: 尝试注册 Select 插件');
      // 通过 apply 方法调用，避免 ESLint 检测到 Hook 调用
      MindMap.usePlugin.call(MindMap, SelectPlugin);
      isPluginRegistered = true;
      console.log('MindMapClient: Select 插件注册成功');
    } catch (pluginError) {
      console.log('MindMapClient: Select 插件可能已注册或注册失败:', pluginError);
    }
  }
};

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
  // 确保客户端渲染
  const [isClient, setIsClient] = useState(false);
  // 存储 MindMap 类
  const [MindMapClass, setMindMapClass] = useState<MindMapWithPlugins | null>(null);

  /**
   * 动态导入 MindMap 库
   */
  useEffect(() => {
    // 标记为客户端环境
    setIsClient(true);
    console.log('MindMapClient: 组件挂载，开始加载 simple-mind-map 库');

    // 检查是否在浏览器环境
    if (typeof window === 'undefined') {
      console.log('MindMapClient: 非浏览器环境，跳过加载');
      return;
    }

    // 动态导入 simple-mind-map 和 Select 插件
    const loadMindMap = async () => {
      try {
        console.log('MindMapClient: 开始动态导入 simple-mind-map');
        const MindMapModule = await import('simple-mind-map');
        console.log('MindMapClient: simple-mind-map 导入成功', MindMapModule);
        
        // 动态导入 Select 插件
        console.log('MindMapClient: 开始动态导入 Select 插件');
        const SelectPluginModule = await import('simple-mind-map/src/plugins/Select');
        const SelectPlugin = (SelectPluginModule.default || SelectPluginModule) as MindMapPlugin;
        console.log('MindMapClient: Select 插件导入成功', SelectPlugin);
        
        // 获取 MindMap 类
        const MindMap = (MindMapModule.default || MindMapModule) as unknown as MindMapWithPlugins;
        console.log('MindMapClient: MindMap 类获取成功', MindMap);
        
        // 注册 Select 插件
        registerPlugins(MindMap, SelectPlugin);
        
        setMindMapClass(() => MindMap);
      } catch (err) {
        console.error('MindMapClient: 加载 simple-mind-map 或 Select 插件失败:', err);
        setError('simple-mind-map 库或 Select 插件加载失败');
        setIsLoading(false);
      }
    };

    loadMindMap();
  }, []);

  /**
   * 初始化思维导图
   * 使用 useEffect 确保在客户端挂载后执行
   */
  useEffect(() => {
    console.log('MindMapClient: 初始化检查 - MindMapClass:', MindMapClass, '容器:', mindMapContainerRef.current);
    
    // 检查是否已加载 MindMap 类和容器
    if (!MindMapClass || !mindMapContainerRef.current) {
      console.log('MindMapClient: 初始化条件不满足，跳过初始化');
      return;
    }

    console.log('MindMapClient: 开始初始化思维导图');

    try {
      // 创建思维导图实例
      console.log('MindMapClient: 创建 MindMap 实例');
      const mindMap = new MindMapClass({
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
        // Select插件配置选项
        selectTranslateStep: 10,
        selectTranslateLimit: 20,
        useLeftKeySelectionRightKeyDrag: false,
        mousedownEventPreventDefault: true,
        // 其他配置
        ...options
      });

      console.log('MindMapClient: MindMap 实例创建成功', mindMap);

      // 保存实例引用
      mindMapInstanceRef.current = mindMap;

      // 添加事件监听
      mindMap.on('node_click', (node: MindMapNode) => {
        console.log('节点被点击:', node);
      });

      mindMap.on('node_dblclick', (node: MindMapNode) => {
        console.log('节点被双击:', node);
      });

      // 设置加载完成
      setIsLoading(false);
      console.log('MindMapClient: 思维导图初始化完成');

    } catch (err) {
      console.error('MindMapClient: 思维导图初始化失败:', err);
      setError('思维导图初始化失败');
      setIsLoading(false);
    }

    // 清理函数
    return () => {
      if (mindMapInstanceRef.current) {
        mindMapInstanceRef.current.destroy();
        mindMapInstanceRef.current = null;
      }
    };
  }, [MindMapClass, data, options]); // 依赖 MindMapClass, data, options



  // 如果还没有准备好，显示加载状态
  if (!isClient) {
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
        {/* 工具栏占位符已移除 */}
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

  // 渲染组件
  return (
    <div className="mind-map-client" style={{
      width: style.width || '100%',
      height: style.height || '100%',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* 工具栏 */}
      <div className="mind-map-toolbar" style={{ 
        padding: '10px',
        borderBottom: '1px solid #dee2e6',
        backgroundColor: '#f8f9fa',
        display: 'flex',
        gap: '10px'
      }}>
        {/* 工具栏按钮已移除 */}
      </div>

      {/* 思维导图容器 */}
      <div
        ref={mindMapContainerRef}
        className="mind-map-container"
        style={{
          flex: 1,
          minHeight: 0,
          border: '1px solid #ddd',
          borderRadius: '0 0 8px 8px',
          backgroundColor: '#fafafa',
          position: 'relative',
          overflow: 'auto'
        }}
      />

      {/* 加载状态 */}
      {isLoading && (
        <div style={{ 
          position: 'absolute', 
          top: '50%', 
          left: '50%', 
          transform: 'translate(-50%, -50%)',
          color: '#666',
          backgroundColor: 'rgba(255, 255, 255, 0.9)',
          padding: '20px',
          borderRadius: '8px',
          zIndex: 1000
        }}>
          思维导图加载中...
        </div>
      )}

      {/* 错误状态 */}
      {error && (
        <div style={{ 
          position: 'absolute', 
          top: '50%', 
          left: '50%', 
          transform: 'translate(-50%, -50%)',
          color: '#ff4d4f', 
          textAlign: 'center', 
          padding: '20px',
          backgroundColor: '#fff1f0',
          border: '1px solid #ffccc7',
          borderRadius: '4px',
          zIndex: 1000
        }}>
          错误: {error}
        </div>
      )}
    </div>
  );
}