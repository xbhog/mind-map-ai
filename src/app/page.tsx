"use client";

import { useState } from "react";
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
  // 控制右侧AI助手框是否展开的状态
  const [isAiPanelExpanded, setIsAiPanelExpanded] = useState(true);

  // 切换AI助手框的展开/收缩状态
  const toggleAiPanel = () => {
    setIsAiPanelExpanded(!isAiPanelExpanded);
  };

  return (
    <div className="flex min-h-screen bg-zinc-50 font-sans dark:bg-black">
      {/* 左侧思维导图区域 */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${isAiPanelExpanded ? '' : 'mr-2'}`}>
        {/* 左侧头部 */}
        <header className="bg-white dark:bg-black border-b border-gray-200 dark:border-gray-800 px-6 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              Mind Map AI
            </h1>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              思维导图
            </div>
          </div>
        </header>

        {/* 思维导图内容区域 */}
        <div className="flex-1 p-6 relative">
          <div className="w-full h-full">
            <MindMapWrapper
              data={sampleMindMapData}
              style={{ width: '100%', height: '100%' }}
            />
          </div>
        </div>
      </div>

      {/* 右侧AI对话区域 */}
      {isAiPanelExpanded && (
        <div className="w-96 bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-800 flex flex-col transition-all duration-300 ease-in-out">
          {/* 右侧头部 */}
          <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-6 py-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              AI 助手
            </h2>
            <button 
              onClick={toggleAiPanel}
              className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              aria-label="收缩面板"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </header>

          {/* AI对话内容区域 */}
          <div className="flex-1 p-6">
            <div className="text-center text-gray-500 dark:text-gray-400 mt-20">
              <div className="mb-4">
                <svg className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <p className="text-lg mb-2">AI 对话功能</p>
              <p className="text-sm">即将上线，敬请期待...</p>
            </div>
          </div>

          {/* 输入区域 */}
          <div className="border-t border-gray-200 dark:border-gray-800 p-4">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="输入消息..."
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
                disabled
              />
              <button
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                disabled
              >
                发送
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 收缩状态下的展开按钮 */}
      {!isAiPanelExpanded && (
        <button 
          onClick={toggleAiPanel}
          className="self-center mt-4 mb-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-r-md p-2 shadow-md hover:bg-gray-50 dark:hover:bg-gray-800 transition-all duration-300 ease-in-out"
          aria-label="展开面板"
        >
          <svg className="w-5 h-5 text-gray-700 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}
