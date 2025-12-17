/**
 * URL规范化工具函数
 * 用于统一URL格式,便于重复检测
 */

/**
 * 规范化URL字符串
 *
 * 规则:
 * 1. 去除协议 (http:// 和 https://)
 * 2. 去除 www. 前缀
 * 3. 去除尾部斜杠
 * 4. 转换为小写
 *
 * @param url - 原始URL字符串
 * @returns 规范化后的URL
 *
 * @example
 * normalizeUrl('https://www.Example.com/page/')
 * // => 'example.com/page'
 *
 * normalizeUrl('HTTP://Example.com')
 * // => 'example.com'
 */
export function normalizeUrl(url: string): string {
  let normalized = url.trim();

  // 1. 去除协议 (http:// 或 https://)
  normalized = normalized.replace(/^https?:\/\//i, '');

  // 2. 去除 www. 前缀
  normalized = normalized.replace(/^www\./i, '');

  // 3. 转换为小写
  normalized = normalized.toLowerCase();

  // 4. 去除尾部斜杠
  normalized = normalized.replace(/\/+$/, '');

  return normalized;
}

/**
 * 格式化URL用于打开链接
 * 确保URL包含协议
 *
 * @param url - URL字符串
 * @returns 格式化后的URL (确保有协议)
 */
export function formatUrlForDisplay(url: string): string {
  const trimmed = url.trim();

  // 如果没有协议,默认添加 https://
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }

  return trimmed;
}

/**
 * 检测 URL 类型 - 判断是首页还是内页
 * 
 * 规则:
 * - 如果 URL 路径为空或仅为 `/`，则视为首页
 * - 否则为内页
 * - 如果 URL 无效，返回 null
 * 
 * @param url - URL 字符串
 * @returns 'homepage' | 'innerpage' | null
 * 
 * @example
 * detectUrlType('https://example.com') // => 'homepage'
 * detectUrlType('example.com/') // => 'homepage'
 * detectUrlType('https://example.com/blog') // => 'innerpage'
 * detectUrlType('invalid-url') // => null
 */
export function detectUrlType(url: string): 'homepage' | 'innerpage' | null {
  if (!url || !url.trim()) {
    return null;
  }

  try {
    // 确保 URL 有协议
    const urlWithProtocol = formatUrlForDisplay(url.trim());

    // 解析 URL
    const parsedUrl = new URL(urlWithProtocol);

    // 检查 pathname
    const pathname = parsedUrl.pathname;

    // 如果 pathname 为空或仅为 '/'，则为首页
    if (!pathname || pathname === '/') {
      return 'homepage';
    }

    // 否则为内页
    return 'innerpage';
  } catch (error) {
    // URL 无效
    return null;
  }
}
