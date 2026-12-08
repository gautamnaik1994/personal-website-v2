'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { MermaidConfig } from 'mermaid';

// Global diagram theme. Edit here to restyle every diagram.
// Individual diagrams can still override via a `%%{init: ...}%%` directive.
const mermaidConfig: MermaidConfig = {
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'base',
  fontFamily: 'inherit',
  themeVariables: {
    darkMode: true,
    background: 'transparent',
    primaryColor: '#1c3b5a',
    primaryBorderColor: '#2196f3',
    primaryTextColor: '#e6edf3',
    secondaryColor: '#3d2a33',
    secondaryBorderColor: '#ee5651',
    secondaryTextColor: '#e6edf3',
    tertiaryColor: '#2a3144',
    tertiaryBorderColor: '#8b9bb4',
    tertiaryTextColor: '#e6edf3',
    lineColor: '#8b9bb4',
    textColor: '#e6edf3',
    noteBkgColor: '#ffc107',
    noteTextColor: '#1c2230',
    noteBorderColor: '#ffc107',
  },
};

function useIsVisible(ref: React.RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setVisible(true);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return visible;
}

export default function Mermaid({ chart }: { chart: string }) {
  const id = useId().replaceAll(':', '');
  const ref = useRef<HTMLDivElement>(null);
  const visible = useIsVisible(ref);
  const [svg, setSvg] = useState('');

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      const { default: mermaid } = await import('mermaid');
      try {
        mermaid.initialize(mermaidConfig);
        const { svg } = await mermaid.render(
          id,
          chart.replaceAll('\\n', '\n')
        );
        if (!cancelled) setSvg(svg);
      } catch (error) {
        console.error('Error while rendering mermaid', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chart, id, visible]);

  return (
    <div
      ref={ref}
      style={{ overflowX: 'auto', margin: '1.5rem 0', textAlign: 'center' }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
