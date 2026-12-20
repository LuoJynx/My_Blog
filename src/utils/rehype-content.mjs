/**
 * 正文构建期后处理（零依赖 rehype 插件）：
 *   1. 给 <table> 包一层 .table-scroll —— 纯 CSS 做不到「只有表格横滚」，
 *      给 table 加 overflow 会打散表格布局，给 .prose 加则整篇横滚。
 *   2. 给正文里的 <img src="/images/..."> 补内容哈希 —— /images/* 走一年长缓存，
 *      靠 ?v= 失效，换图即换 URL。
 *
 * 零依赖实现：直接遍历 hast，不引入 unist-util-visit。
 */
import { assetUrl } from './asset-hash.mjs';

const WRAPPER_CLASS = 'table-scroll';

function walk(node) {
  if (!Array.isArray(node.children)) return;

  node.children = node.children.map((child) => {
    walk(child);

    if (child.type !== 'element') return child;

    if (child.tagName === 'table') {
      return {
        type: 'element',
        tagName: 'div',
        properties: { className: [WRAPPER_CLASS] },
        children: [child],
      };
    }

    if (child.tagName === 'img' && typeof child.properties?.src === 'string') {
      child.properties.src = assetUrl(child.properties.src);
      // 正文图片默认懒加载；封面由文章页单独以 eager + fetchpriority 渲染，不走这里
      child.properties.loading ??= 'lazy';
      child.properties.decoding ??= 'async';
    }

    return child;
  });
}

export default function rehypeContent() {
  return (tree) => {
    walk(tree);
  };
}
