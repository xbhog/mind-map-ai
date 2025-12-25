# Mind Map AI

一个基于 Next.js 和 AI 技术的智能思维导图应用。

## 🎯 项目特色

- **智能思维导图**：创建、编辑、删除节点
- **AI 助手集成**：右侧 AI 对话面板（开发中）
- **Next.js 最佳实践**：使用 App Router、Server Components、Client Components
- **TypeScript 支持**：完整的类型定义和接口
- **响应式设计**：适配各种屏幕尺寸
- **优雅的 UI**：使用 Tailwind CSS 构建现代化界面

## 🚀 技术栈

- **Next.js 16.0.8** - React 框架
- **React 19.2.1** - UI 库
- **TypeScript** - 类型安全
- **Tailwind CSS** - 样式框架
- **simple-mind-map** - 思维导图核心库

## 📦 安装和运行

### 安装依赖

```bash
npm install
# 或
yarn install
```

### 启动开发服务器

```bash
npm run dev
# 或
yarn dev
```

打开 [http://localhost:3000](http://localhost:3000) 查看应用。

## 🧠 思维导图组件

### MindMapClient 组件

核心思维导图组件，提供以下功能：

- ✅ 创建和编辑思维导图
- ✅ 节点添加、删除、编辑
- ✅ 多种布局方式支持
- ✅ 数据导出功能
- ✅ 响应式设计

### MindMapWrapper 组件

客户端包装器组件，解决 Next.js 的动态导入限制。

## 📖 Next.js 语法要点

### 1. 客户端组件 (`'use client'`)

```typescript
'use client'; // 标记为客户端组件
import { useEffect, useRef, useState } from 'react';
```

### 2. 动态导入 (Dynamic Import)

```typescript
const MindMapWrapper = dynamic(
  () => import('../components/MindMapWrapper'),
  { 
    loading: () => <div>加载中...</div>
  }
);
```

### 3. React Hook 使用

- **`useRef`** - 获取 DOM 元素引用
- **`useEffect`** - 处理组件生命周期
- **`useState`** - 管理组件状态

### 4. TypeScript 接口定义

```typescript
interface MindMapClientProps {
  data?: {
    data: { text: string; [key: string]: any };
    children?: any[];
  };
  style?: React.CSSProperties;
  options?: any;
}
```

## 🎮 使用方法

### 基本使用

```typescript
import dynamic from 'next/dynamic';

const MindMapWrapper = dynamic(() => import('@/components/MindMapWrapper'));

// 在组件中使用
<MindMapWrapper 
  data={mindMapData} 
  style={{width: '100%', height: '500px'}} 
/>
```

### 数据格式

```typescript
const mindMapData = {
  data: { 
    text: '根节点', 
    expand: true 
  },
  children: [
    {
      data: { text: '子节点1' },
      children: [
        { data: { text: '孙子节点1' } },
        { data: { text: '孙子节点2' } }
      ]
    },
    {
      data: { text: '子节点2' }
    }
  ]
};
```

### 交互操作

- **点击节点**：选中节点
- **双击节点**：编辑文本
- **工具栏按钮**：添加、删除、导出、重置

## 🎨 样式自定义

思维导图组件支持自定义样式，可以通过 `options` 参数传递配置：

```typescript
const options = {
  theme: 'default',
  themeConfig: {
    backgroundColor: '#fff',
    lineColor: '#666',
    node: {
      fontSize: 14,
      color: '#333',
      backgroundColor: '#f5f5f5'
    },
    root: {
      fontSize: 18,
      color: '#fff',
      backgroundColor: '#1890ff'
    }
  }
};
```

## 🔧 字体配置优化

项目已经配置了字体回退方案，即使 Google Fonts 下载失败也能正常使用：

- **主字体**：Geist → Arial → Helvetica → sans-serif
- **等宽字体**：Geist Mono → Monaco → Consolas → Liberation Mono → monospace

## 📝 开发说明

### 文件结构

```
src/
├── app/
│   ├── globals.css     # 全局样式
│   ├── layout.tsx      # 根布局
│   └── page.tsx        # 主页
└── components/
    ├── MindMapClient.tsx  # 思维导图核心组件
    └── MindMapWrapper.tsx # 客户端包装器
```

### 字体警告说明

⚠️ 开发过程中可能会看到 Google Fonts 下载失败的警告，这是网络连接问题导致的。系统会自动使用备用字体，不会影响应用功能。

## 🚀 部署

项目可以轻松部署到 Vercel、Netlify 等平台：

```bash
npm run build
npm start
```

## 📚 相关资源

- [Next.js 文档](https://nextjs.org/docs)
- [simple-mind-map 文档](https://wanglin2.github.io/mind-map-docs/course/course1.html)
- [React 文档](https://react.dev/)
- [TypeScript 文档](https://www.typescriptlang.org/docs/)

## 🤝 贡献

欢迎提交 Issue 和 Pull Request 来改进这个项目！

---

**Happy coding!** 🎉

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
