import Image from "next/image";
import dynamic from "next/dynamic";

// 动态导入 MindMapWrapper 组件
// MindMapWrapper 是一个客户端组件，内部使用 MindMapClient
const MindMapWrapper = dynamic(
  () => import('../components/MindMapWrapper'),
  { 
    loading: () => <div style={{ textAlign: 'center', padding: '20px' }}>思维导图加载中...</div>
  }
);

/**
 * 示例数据 - 思维导图结构
 * 包含根节点和子节点的层次结构
 */
const sampleMindMapData = {
  data: {
    text: 'Next.js 思维导图',
    expand: true
  },
  children: [
    {
      data: {
        text: '核心概念',
        expand: true
      },
      children: [
        {
          data: {
            text: 'App Router'
          }
        },
        {
          data: {
            text: 'Server Components'
          }
        },
        {
          data: {
            text: 'Client Components'
          }
        }
      ]
    },
    {
      data: {
        text: '数据获取',
        expand: true
      },
      children: [
        {
          data: {
            text: 'fetch() API'
          }
        },
        {
          data: {
            text: 'async/await'
          }
        },
        {
          data: {
            text: '缓存策略'
          }
        }
      ]
    },
    {
      data: {
        text: '样式处理',
        expand: true
      },
      children: [
        {
          data: {
            text: 'CSS Modules'
          }
        },
        {
          data: {
            text: 'Tailwind CSS'
          }
        },
        {
          data: {
            text: 'Styled Components'
          }
        }
      ]
    }
  ]
};

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 font-sans dark:bg-black">
      {/* 头部区域 */}
      <header className="w-full bg-white dark:bg-black border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Image
                className="dark:invert"
                src="/next.svg"
                alt="Next.js logo"
                width={100}
                height={20}
                priority
              />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                Next.js 思维导图演示
              </h1>
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              基于 simple-mind-map 库
            </div>
          </div>
        </div>
      </header>

      {/* 主要内容区域 */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-8">
        {/* 介绍部分 */}
        <div className="mb-8 bg-white dark:bg-gray-900 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            MindMapClient 组件介绍
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-2">
                功能特性
              </h3>
              <ul className="text-gray-600 dark:text-gray-400 space-y-1">
                <li>• 创建和编辑思维导图</li>
                <li>• 支持节点添加、删除、编辑</li>
                <li>• 多种布局方式支持</li>
                <li>• 数据导出功能</li>
                <li>• 响应式设计</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-2">
                Next.js 语法要点
              </h3>
              <ul className="text-gray-600 dark:text-gray-400 space-y-1">
                <li>• 使用 'use client' 指令</li>
                <li>• 动态导入 (dynamic import)</li>
                <li>• useRef 获取 DOM 引用</li>
                <li>• useEffect 处理生命周期</li>
                <li>• useState 管理组件状态</li>
              </ul>
            </div>
          </div>
        </div>

        {/* 思维导图演示区域 */}
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            思维导图演示
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            使用工具栏按钮来添加、删除节点，或导出数据。点击节点可以选中，双击可以编辑。
          </p>
          
          {/* MindMapWrapper 组件 */}
          <MindMapWrapper 
            data={sampleMindMapData}
            style={{ width: '100%', height: '500px' }}
          />
        </div>

        {/* 使用说明 */}
        <div className="mt-8 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800 p-6">
          <h3 className="text-lg font-medium text-blue-900 dark:text-blue-100 mb-3">
            使用说明
          </h3>
          <div className="text-blue-800 dark:text-blue-200 space-y-2">
            <p><strong>添加节点：</strong>点击"添加节点"按钮，会在当前选中节点下添加新节点</p>
            <p><strong>删除节点：</strong>选中节点后点击"删除选中节点"按钮</p>
            <p><strong>导出数据：</strong>点击"导出数据"按钮，数据会显示在控制台</p>
            <p><strong>重置：</strong>点击"重置"按钮恢复初始状态</p>
            <p><strong>交互操作：</strong>点击节点选中，双击节点编辑文本</p>
          </div>
        </div>
      </main>

      {/* 底部 */}
      <footer className="w-full bg-white dark:bg-black border-t border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-gray-600 dark:text-gray-400 text-sm">
              基于 Next.js 和 simple-mind-map 库构建
            </p>
            <div className="flex gap-4">
              <a
                href="https://nextjs.org/docs"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 text-sm"
              >
                Next.js 文档
              </a>
              <a
                href="https://github.com/wanglin2/mind-map"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 text-sm"
              >
                simple-mind-map 文档
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
