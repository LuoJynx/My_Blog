/**
 * 把正文里的 <table> 包进 <div class="table-scroll">。
 *
 * 纯 CSS 做不到「只让表格横向滚动」：给 table 加 overflow 在部分浏览器会打散
 * 表格布局，给 .prose 加则整篇文章一起横滚。这里在构建期补一层容器，
 * 窄屏时只有表格自己横滚，页面不溢出。
 *
 * 零依赖实现：直接遍历 hast，不引入 unist-util-visit。
 */
const WRAPPER_CLASS = 'table-scroll';

function walk(node) {
  if (!Array.isArray(node.children)) return;

  node.children = node.children.map((child) => {
    walk(child);
    if (child.type === 'element' && child.tagName === 'table') {
      return {
        type: 'element',
        tagName: 'div',
        properties: { className: [WRAPPER_CLASS] },
        children: [child],
      };
    }
    return child;
  });
}

export default function rehypeTableWrapper() {
  return (tree) => {
    walk(tree);
  };
}
