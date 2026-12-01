'use client';

import { useEffect, useRef } from 'react';

/** The Reiya "R" as polygon outlines (traced from /reiya-logo.png), in -1..1 coordinates. */
const LOOPS: [number, number][][] = [[[-0.15,-0.959],[-0.758,-0.599],[-0.764,-0.186],[-0.457,0.003],[-0.457,0.257],[-0.546,0.209],[-0.752,0.316],[-0.752,0.563],[-0.156,0.929],[-0.15,0.469],[-0.451,0.617],[-0.451,0.28],[-0.15,0.463],[-0.145,0.18],[0.422,0.534],[0.422,0.794],[0.752,0.959],[0.77,0.381],[0.351,0.115],[0.617,-0.032],[0.628,-0.457]],[[-0.168,-0.581],[0.327,-0.274],[0.322,0.086],[0.086,-0.05],[-0.15,0.097],[-0.15,-0.245],[-0.44,-0.416]]];
const DEPTH = 0.26;
const CAMERA = 3.4;

type Point = [number, number, number];

/** A slowly turning wireframe extrusion of the Reiya logo, drawn on a canvas. */
export default function Logo3D({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const ctx: CanvasRenderingContext2D = context;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let visible = true;
    let width = 0;
    let height = 0;
    const start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const project = (x: number, y: number, z: number, yaw: number, pitch: number): Point => {
      const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
      const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
      const y1 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
      const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
      const scale = (Math.min(width, height) * 0.46 * CAMERA) / (CAMERA - z2);
      return [width / 2 + x1 * scale, height / 2 + y1 * scale, z2];
    };

    const path = (points: Point[]) => {
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
      ctx.closePath();
    };

    function frame(now: number) {
      raf = 0;
      if (!width || !height) return;
      const time = reduce ? 0 : (now - start) / 1000;
      const yaw = -0.5 + Math.sin(time * 0.42) * 0.55;
      const pitch = 0.16 + Math.sin(time * 0.31) * 0.07;
      const front = LOOPS.map(loop => loop.map(([x, y]) => project(x, y, DEPTH, yaw, pitch)));
      const back = LOOPS.map(loop => loop.map(([x, y]) => project(x, y, -DEPTH, yaw, pitch)));

      // Faces sorted far to near (painter's algorithm): both caps and every side wall.
      const faces: { depth: number; loops: Point[][]; cap: boolean }[] = [];
      const avg = (rings: Point[][]) => {
        let sum = 0; let n = 0;
        for (const ring of rings) for (const p of ring) { sum += p[2]; n++; }
        return sum / n;
      };
      faces.push({ depth: avg(front), loops: front, cap: true });
      faces.push({ depth: avg(back), loops: back, cap: true });
      front.forEach((ring, i) => ring.forEach((a, j) => {
        const k = (j + 1) % ring.length;
        const quad = [a, ring[k], back[i][k], back[i][j]];
        faces.push({ depth: (a[2] + ring[k][2] + back[i][k][2] + back[i][j][2]) / 4, loops: [quad], cap: false });
      }));
      faces.sort((a, b) => a.depth - b.depth);

      ctx.clearRect(0, 0, width, height);
      ctx.lineJoin = 'round';
      for (const face of faces) {
        ctx.beginPath();
        for (const ring of face.loops) path(ring);
        ctx.fillStyle = face.cap ? 'rgba(11, 33, 31, 0.96)' : 'rgba(8, 24, 23, 0.97)';
        ctx.fill('evenodd');
        ctx.shadowColor = 'rgba(45, 212, 191, 0.55)';
        ctx.shadowBlur = 6;
        ctx.strokeStyle = face.cap ? 'rgba(94, 234, 212, 0.95)' : 'rgba(45, 212, 191, 0.75)';
        ctx.lineWidth = face.cap ? 1.4 : 1.1;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      if (!reduce && visible) raf = requestAnimationFrame(frame);
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    intersection.observe(canvas);
    resize();

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
