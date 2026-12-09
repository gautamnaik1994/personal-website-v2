'use client';
import React, { useRef, useEffect, useMemo } from 'react';
import { WebGLMetaballs } from './WebGLMetaBalls';

interface IState {
  radiusDivider: number;
  smallCircleRadius: number;
  distributionRadius: number;
  xSpeed: number;
  ySpeed: number;
  ballCount: number;
  r: number;
  g: number;
  b: number;
  webGLNotSupported: boolean;
  canvasWidth: number;
  canvasHeight: number;
}

const Metaballs: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const state: IState = useMemo(
    () => ({
      ballCount: 5,
      smallCircleRadius: 100,
      distributionRadius: 90,
      xSpeed: 1,
      ySpeed: 1,
      radiusDivider: 15,
      r: 0.34,
      g: 0.5,
      b: 0.89,
      webGLNotSupported: false,
      canvasWidth: typeof window !== `undefined` ? window.innerWidth : 0,
      canvasHeight: typeof window !== `undefined` ? window.innerHeight : 0,
    }),
    []
  );

  const webGLMetaballs = useMemo(() => new WebGLMetaballs(state), [state]);

  useEffect(() => {
    const canvasElem = canvasRef.current;
    if (!canvasElem) return;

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

    window.addEventListener(`pointermove`, onPointerMove, { passive: true });
    window.addEventListener(`pointerout`, onPointerOut);
    window.addEventListener(`blur`, onBlur);

    return () => {
      webGLMetaballs.stop();
      observer.disconnect();
      reducedMotion.removeEventListener(`change`, sync);
      window.removeEventListener(`pointermove`, onPointerMove);
      window.removeEventListener(`pointerout`, onPointerOut);
      window.removeEventListener(`blur`, onBlur);
      webGLMetaballs.setPointer(null);
    };
  }, [webGLMetaballs]);

  return (
    <div
      style={{
        height: `100vh`,
        overflow: `hidden`,
      }}
    >
      <canvas ref={canvasRef} id='main'></canvas>
    </div>
  );
};

export default Metaballs;
