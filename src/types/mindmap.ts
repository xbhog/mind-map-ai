/**
 * 思维导图相关类型定义
 */

// 节点数据类型
export interface MindMapNodeData {
  text: string;
  expand?: boolean;
  [key: string]: unknown;
}

// 思维导图数据结构
export interface MindMapData {
  data: MindMapNodeData;
  children?: MindMapData[];
}

// 思维导图主题配置
export interface MindMapThemeConfig {
  backgroundColor?: string;
  lineColor?: string;
  lineWidth?: number;
  node?: {
    fontSize?: number;
    color?: string;
    backgroundColor?: string;
    borderColor?: string;
    borderWidth?: number;
    borderRadius?: number;
  };
  root?: {
    fontSize?: number;
    color?: string;
    backgroundColor?: string;
    borderColor?: string;
    borderWidth?: number;
    borderRadius?: number;
  };
}

// 思维导图配置选项
export interface MindMapOptions {
  layout?: string;
  theme?: string;
  themeConfig?: MindMapThemeConfig;
  [key: string]: unknown;
}

// 思维导图节点类型
export interface MindMapNode {
  nodeData: {
    data: MindMapNodeData;
  };
  [key: string]: unknown;
}

// 思维导图构造函数类型
export interface MindMapConstructor {
  new (config: MindMapOptions): MindMapInstance;
}

// 思维导图实例接口
export interface MindMapInstance {
  addNode: (text: string, parentNode?: MindMapNode) => void;
  removeNode: () => void;
  getData: () => MindMapData;
  reset: () => void;
  destroy: () => void;
  on: (event: string, callback: (node: MindMapNode) => void) => void;
  [key: string]: unknown;
}
