import type { CSSProperties } from 'react';
import styles from './index.module.scss';

type DecorativeGridProps = {
  cellWidth?: number;
  cellHeight?: number;
  subdivisions?: number;
  duration?: number;
};

function DecorativeGrid({
  cellWidth,
  cellHeight,
  subdivisions,
  duration,
}: DecorativeGridProps) {
  const style: Record<string, string> = {};
  if (cellWidth !== undefined) style['--cellX'] = `${cellWidth}px`;
  if (cellHeight !== undefined) style['--cellY'] = `${cellHeight}px`;
  if (subdivisions !== undefined) style['--subdiv'] = `${subdivisions}`;
  if (duration !== undefined) style['--duration'] = `${duration}s`;

  return (
    <div
      className={styles['Decorative-Grid']}
      style={style as CSSProperties}
      aria-hidden='true'
    >
      <div className={styles['Decorative-Grid-Inner']}>
        <div className={styles['Decorative-Grid-Plane']} />
      </div>
    </div>
  );
}

export default DecorativeGrid;
