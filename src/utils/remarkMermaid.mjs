// Replaces ```mermaid fences with <Mermaid chart="..." />.
// `Mermaid` is supplied through src/mdx-components.tsx, so no import is injected.
export default function remarkMermaid() {
  return (tree) => {
    const walk = (node) => {
      if (!node.children) return;
      node.children = node.children.map((child) => {
        if (child.type === 'code' && child.lang === 'mermaid') {
          return {
            type: 'mdxJsxFlowElement',
            name: 'Mermaid',
            attributes: [
              {
                type: 'mdxJsxAttribute',
                name: 'chart',
                value: child.value.replaceAll('\n', '\\n'),
              },
            ],
            children: [],
          };
        }
        walk(child);
        return child;
      });
    };
    walk(tree);
  };
}
