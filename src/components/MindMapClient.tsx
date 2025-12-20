'use client';

import { useEffect, useRef, useState } from 'react';
import type {
  MindMapConstructor,
  MindMapData,
  MindMapInstance,
  MindMapNode,
  MindMapOptions,
} from '@/types/mindmap';

interface MindMapPlugin {
  name?: string;
  install?: (mindMap: unknown) => void;
  [key: string]: unknown;
}

interface MindMapWithPlugins extends MindMapConstructor {
  usePlugin?: (plugin: MindMapPlugin) => void;
  [key: string]: unknown;
}

let isPluginRegistered = false;

function registerPlugins(MindMap: MindMapWithPlugins, SelectPlugin: MindMapPlugin): void {
  if (typeof window === 'undefined') return;
  if (isPluginRegistered) return;

  if (MindMap && typeof MindMap.usePlugin === 'function') {
    try {
      MindMap.usePlugin(SelectPlugin);
      isPluginRegistered = true;
    } catch {
      // ignore (already registered or unsupported)
    }
  }
}

export type MindMapClientProps = {
  data: MindMapData;
  options?: MindMapOptions;
  className?: string;
  onNodeClick?: (node: MindMapNode) => void;
  onNodeDoubleClick?: (node: MindMapNode) => void;
  onInstanceReady?: (instance: MindMapInstance) => void;
  onSpaceKey?: () => void;
};

export default function MindMapClient({
  data,
  options,
  className,
  onNodeClick,
  onNodeDoubleClick,
  onInstanceReady,
  onSpaceKey,
}: MindMapClientProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<MindMapInstance | null>(null);
  const isTextEditingRef = useRef(false);
  const lastPointerDownAtRef = useRef<number>(0);
  const [MindMapClass, setMindMapClass] = useState<MindMapWithPlugins | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const load = async () => {
      try {
        const MindMapModule = await import('simple-mind-map');
        const SelectPluginModule = await import('simple-mind-map/src/plugins/Select');
        const MindMap = (MindMapModule.default || MindMapModule) as unknown as MindMapWithPlugins;
        const SelectPlugin = (SelectPluginModule.default || SelectPluginModule) as MindMapPlugin;

        registerPlugins(MindMap, SelectPlugin);
        setMindMapClass(() => MindMap);
      } catch (err) {
        console.error(err);
        setError('simple-mind-map 加载失败');
      }
    };

    load();
  }, []);

  useEffect(() => {
    if (!MindMapClass) return;
    if (!containerRef.current) return;
    if (instanceRef.current) return;

    setError(null);

    const el = containerRef.current;
    let destroyed = false;

    const initIfSized = (): boolean => {
      if (destroyed) return false;
      if (instanceRef.current) return true;
      if (el.clientWidth === 0 || el.clientHeight === 0) return false;

      try {
        const mindMap = new MindMapClass({
          el,
          data,
          layout: 'logicalStructure',
          theme: 'default',
          enableShortcutOnlyWhenMouseInSvg: false,
          initRootNodePosition: { x: 100, y: 300 },
          themeConfig: {
            backgroundColor: '#fafafa',
            lineColor: '#a3a3a3',
            lineWidth: 2,
            node: {
              fontSize: 14,
              color: '#1f2937',
              backgroundColor: '#FFF3CD',
              borderColor: '#FFC107',
              borderWidth: 1,
              borderRadius: 8,
            },
            root: {
              fontSize: 16,
              color: '#ffffff',
              backgroundColor: '#FF6B6B',
              borderColor: '#FF6B6B',
              borderWidth: 2,
              borderRadius: 10,
            },
          },
          ...(options ?? {}),
        });

        instanceRef.current = mindMap;
        onInstanceReady?.(mindMap);

        mindMap.on('node_click', (node: MindMapNode) => onNodeClick?.(node));
        mindMap.on('node_dblclick', (node: MindMapNode) => onNodeDoubleClick?.(node));

        mindMap.on('before_show_text_edit', () => {
          isTextEditingRef.current = true;
        });

        mindMap.on('hide_text_edit', () => {
          isTextEditingRef.current = false;
        });

        mindMap.on('node_tree_render_end', () => {
          try {
            const rootNode = (mindMap as any).renderer?.root;
            if (rootNode) rootNode.active?.();
          } catch {
            // ignore
          }
        });

        wrapperRef.current?.focus?.();
        return true;
      } catch (err) {
        console.error(err);
        setError('思维导图初始化失败');
        return false;
      }
    };

    if (initIfSized()) {
      return () => {
        destroyed = true;
        instanceRef.current?.destroy();
        instanceRef.current = null;
      };
    }

    let raf = 0;
    let ro: ResizeObserver | null = null;

    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (instanceRef.current) return;
        initIfSized();
      });
      ro.observe(el);
    }

    const tick = () => {
      if (instanceRef.current || destroyed) return;
      initIfSized();
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);

    return () => {
      destroyed = true;
      if (raf) window.cancelAnimationFrame(raf);
      ro?.disconnect();
      instanceRef.current?.destroy();
      instanceRef.current = null;
    };
  }, [MindMapClass, data, options, onInstanceReady, onNodeClick, onNodeDoubleClick]);

  useEffect(() => {
    const mindMap = instanceRef.current;
    if (!mindMap) return;

    try {
      mindMap.setData?.(data);
    } catch (err) {
      console.error(err);
    }
  }, [data]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // DEBUG: Log key presses
      if (e.altKey) {
        console.log('Alt key pressed with:', e.key, e.code);
      }

      // Alt+1 保存到词池 (优先处理，即使在编辑状态也可以触发)
      // 增加 Numpad1 支持
      if (e.altKey && (e.key === '1' || e.code === 'Digit1' || e.code === 'Numpad1')) {
        console.log('Alt+1 detected, triggering onSpaceKey');
        e.preventDefault();
        e.stopPropagation(); // 阻止事件冒泡防止浏览器默认行为
        onSpaceKey?.();
        return;
      }

      if (isTextEditingRef.current) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target as any).isContentEditable) {
          return;
        }
      }

      const wrapper = wrapperRef.current;
      if (!wrapper) return;

      const activeEl = document.activeElement;
      const targetNode = e.target as unknown as Node | null;
      const inWrapper =
        (targetNode instanceof Node && wrapper.contains(targetNode)) ||
        (activeEl instanceof Node && wrapper.contains(activeEl));

      const recentPointerDown = Date.now() - lastPointerDownAtRef.current < 60_000;

      if (!inWrapper && !recentPointerDown) return;

      const mindMap = instanceRef.current as any;
      if (!mindMap?.execCommand) return;

      const ensureActiveNode = () => {
        try {
          const active = mindMap.renderer?.activeNodeList;
          if (Array.isArray(active) && active.length > 0) return;
          const rootNode = mindMap.renderer?.root;
          if (rootNode) {
            // 正确的激活方式：调用节点的 active() 方法
            rootNode.active?.();
          }
        } catch (err) {
          console.error('[MindMap] ensureActiveNode error:', err);
        }
      };

      if (e.key === 'Tab') {
        e.preventDefault();
        ensureActiveNode();
        mindMap.execCommand('INSERT_CHILD_NODE');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        ensureActiveNode();
        mindMap.execCommand('INSERT_NODE');
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        ensureActiveNode();
        mindMap.execCommand('REMOVE_NODE');
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onSpaceKey]);

  return (
    <div
      ref={wrapperRef}
      tabIndex={0}
      onPointerDown={() => {
        lastPointerDownAtRef.current = Date.now();
        wrapperRef.current?.focus?.();
      }}
      className={['relative h-full w-full', className].filter(Boolean).join(' ')}
    >
      <div ref={containerRef} className="h-full w-full" />
      {error ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        </div>
      ) : null}
    </div>
  );
}


