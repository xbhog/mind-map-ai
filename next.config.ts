import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 解决字体下载问题
  experimental: {
    optimizePackageImports: ['simple-mind-map'],
  },
  
  // 禁用 Turbopack，使用传统的 Webpack
  // 这样可以避免配置冲突
  webpack: (config, { dev, isServer }) => {
    // 开发环境优化
    if (dev) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    
    return config;
  },
  
  // 环境配置
  env: {
    CUSTOM_KEY: 'value',
  },
  
  // 图片和静态资源配置
  images: {
    formats: ['image/webp', 'image/avif'],
  },
  
  // 禁用 Turbopack
  // turbopack: {},
};

export default nextConfig;
