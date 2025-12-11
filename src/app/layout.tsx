import type { Metadata, Viewport } from "next";
import "./globals.css";

// 优化字体配置，使用更可靠的方法
const fontConfig = {
  sans: {
    // 使用系统字体栈，避免 Google Fonts 下载失败
    className: "font-sans",
    style: {
      fontFamily: [
        'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 
        '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 
        '"Noto Sans"', 'sans-serif', '"Apple Color Emoji"', 
        '"Segoe UI Emoji"', '"Segoe UI Symbol"', '"Noto Color Emoji"'
      ].join(', '),
    }
  },
  mono: {
    className: "font-mono",
    style: {
      fontFamily: [
        'Fira Code', 'Monaco', 'Consolas', '"Liberation Mono"', 
        '"Courier New"', 'monospace'
      ].join(', '),
    }
  }
};

export const metadata: Metadata = {
  title: "Next.js 思维导图演示",
  description: "基于 Next.js 和 simple-mind-map 库的思维导图应用演示",
  keywords: ["Next.js", "思维导图", "simple-mind-map", "React", "TypeScript"],
  authors: [{ name: "Next.js 学习者" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  // 主题色配置（从 metadata 移到 viewport）
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        {/* 预连接字体服务 */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body
        className={`${fontConfig.sans.className} ${fontConfig.mono.className} antialiased`}
        style={fontConfig.sans.style}
      >
        {/* 提供字体加载状态指示 */}
        <div id="font-loading-status" style={{ display: 'none' }}>
          正在加载字体...
        </div>
        {children}
      </body>
    </html>
  );
}
