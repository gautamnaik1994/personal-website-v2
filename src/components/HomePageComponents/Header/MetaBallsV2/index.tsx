'use client';
import React, { useRef, useEffect, useMemo } from 'react';
import { WebGLMetaballs, type GridConfig, type IState } from './WebGLMetaBalls';
import styles from './index.module.scss';

// const parseHexColor = (value: string): GridConfig['color'] | null => {
//   const match = /^#([0-9a-f]{6})$/i.exec(value.trim());
//   if (!match) return null;
//   const n = parseInt(match[1], 16);
//   return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
// };

// Reads the live BlueprintGrid settings so the shader grid lines up with it
const readGridConfig = (): GridConfig => {
  // BlueprintGrid's --major is calc(var(--cell) * 4); custom properties come back
  // unevaluated, so the multiple is mirrored here
  const MAJOR_MULTIPLE = 4;
  const DEFAULT_GRID_COLOR: GridConfig['color'] = [0.129, 0.588, 0.953];

  const gridElem = document.querySelector<HTMLElement>(`.blueprint-grid`);
  const style = getComputedStyle(gridElem ?? document.documentElement);
  const cell = parseFloat(style.getPropertyValue(`--cell`)) || 32;
  const rect = gridElem?.getBoundingClientRect();
  return {
    cell,
    major: cell * MAJOR_MULTIPLE,
    viewportWidth: rect?.width || document.documentElement.clientWidth,
    viewportHeight: rect?.height || document.documentElement.clientHeight,
    color: DEFAULT_GRID_COLOR,
  };
};

const Metaballs: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const state: IState = useMemo(
    () => ({
      ballCount: 6,
      smallCircleRadius: 100,
      distributionRadius: 90,
      xSpeed: 1,
      ySpeed: 1,
      radiusDivider: 15,
      r: 0.34,
      g: 0.5,
      b: 0.89,
      webGLNotSupported: false,
      filmGrain: false,
      glowIntensity: 0.15,
      canvasWidth: typeof window !== `undefined` ? window.innerWidth : 0,
      canvasHeight: typeof window !== `undefined` ? window.innerHeight : 0,
    }),
    []
  );

  const webGLMetaballs = useMemo(() => new WebGLMetaballs(state), [state]);

  useEffect(() => {
    const canvasElem = canvasRef.current;
    if (!canvasElem) return;

    webGLMetaballs.setGrid(readGridConfig());
    webGLMetaballs.initialize(canvasElem);

    const reducedMotion = window.matchMedia(`(prefers-reduced-motion: reduce)`);
    let visible = true;

    // Animate only while the header is on screen and motion is allowed;
    // otherwise keep a still frame.
    const sync = () => {
      if (visible && !reducedMotion.matches) {
        webGLMetaballs.start();
      } else {
        webGLMetaballs.stop();
        webGLMetaballs.draw();
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(canvasElem);
    reducedMotion.addEventListener(`change`, sync);

    const onPointerMove = (e: PointerEvent) => {
      // Touch is for scrolling, not hovering
      if (e.pointerType === `touch`) {
        webGLMetaballs.setPointer(null);
        return;
      }
      webGLMetaballs.setPointer(e.clientX, e.clientY);
    };
    const onPointerOut = (e: PointerEvent) => {
      // relatedTarget is null when the pointer leaves the window
      if (e.relatedTarget === null) webGLMetaballs.setPointer(null);
    };
    const onBlur = () => webGLMetaballs.setPointer(null);

    // A still frame must be redrawn for the grid to track scroll and resize
    let redrawRequest: number | null = null;
    const redrawIfIdle = () => {
      if (!visible || webGLMetaballs.isRunning || redrawRequest !== null)
        return;
      redrawRequest = requestAnimationFrame(() => {
        redrawRequest = null;
        webGLMetaballs.draw();
      });
    };
    const onResize = () => {
      webGLMetaballs.setGrid(readGridConfig());
      redrawIfIdle();
    };

    window.addEventListener(`pointermove`, onPointerMove, { passive: true });
    window.addEventListener(`pointerout`, onPointerOut);
    window.addEventListener(`blur`, onBlur);
    window.addEventListener(`scroll`, redrawIfIdle, { passive: true });
    window.addEventListener(`resize`, onResize);

    return () => {
      webGLMetaballs.stop();
      observer.disconnect();
      reducedMotion.removeEventListener(`change`, sync);
      window.removeEventListener(`pointermove`, onPointerMove);
      window.removeEventListener(`pointerout`, onPointerOut);
      window.removeEventListener(`blur`, onBlur);
      window.removeEventListener(`scroll`, redrawIfIdle);
      window.removeEventListener(`resize`, onResize);
      if (redrawRequest !== null) cancelAnimationFrame(redrawRequest);
      webGLMetaballs.setPointer(null);
    };
  }, [webGLMetaballs]);

  return (
    <div className={styles['meta-balls-container']}>
      <canvas ref={canvasRef} id='main'></canvas>
    </div>
  );
};

export default Metaballs;
