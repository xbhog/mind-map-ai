/**
 * 思维导图相关类型定义
 */

// 节点数据类型
export interface MindMapNodeData {
  text: string;
  expand?: boolean;
  /** simple-mind-map 内部用于标识节点的唯一 id */
  uid?: string;
  /** simple-mind-map 标签（用于 ⭐ / KD 等徽章） */
  tag?: Array<string | { text: string; style?: Record<string, unknown> }>;
  [key: string]: any; // 允许任意属性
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
  // Select插件配置选项
  /** 多选节点时鼠标移动到边缘时的画布移动偏移量 */
  selectTranslateStep?: number;
  /** 多选节点时鼠标移动距边缘多少距离时开始偏移 */
  selectTranslateLimit?: number;
  /** 是否使用左键选择右键拖动 */
  useLeftKeySelectionRightKeyDrag?: boolean;
  /** 是否阻止鼠标按下事件的默认行为 */
  mousedownEventPreventDefault?: boolean;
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
  setData?: (data: MindMapData) => void;
  updateData?: (data: MindMapData) => void;
  reset: () => void;
  destroy: () => void;
  on: (event: string, callback: (...args: any[]) => void) => void;
  keyCommand?: {
    addShortcut?: (key: string, handler: () => void) => void;
  };
  $bus?: {
    $on?: (event: string, handler: (...args: any[]) => void) => void;
  };
  [key: string]: any; // 允许任意属性
}
