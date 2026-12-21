'use client';

import { useEffect, useRef, useState } from 'react';
import { Key } from 'lucide-react';
import AccessCodeForm from '@/components/access/AccessCodeForm';

// "Flappy Reel": a film reel flapping between film-strip pillars.
// Shown instead of a "no permission" screen while the site gate is locked;
// the keypad is one tap away behind the key button.

const WORLD_H = 640; // logical height; width follows the viewport aspect ratio
const GROUND_H = 72;
const GRAVITY = 1500;
const FLAP_VELOCITY = -450;
const PIPE_SPEED = 170;
const PIPE_WIDTH = 66;
const PIPE_GAP = 178;
const PIPE_SPACING = 250;
const REEL_RADIUS = 15;
const BEST_KEY = 'flappy_reel_best';

type Phase = 'ready' | 'playing' | 'over';
interface Pipe { x: number; gapY: number; passed: boolean }

function readBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function writeBest(n: number) {
  try { localStorage.setItem(BEST_KEY, String(n)); } catch { /* storage unavailable */ }
}

export default function FlappyReel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showCode, setShowCode] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => { pausedRef.current = showCode; }, [showCode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let scale = 1;
    let W = 400;
    let phase: Phase = 'ready';
    let y = WORLD_H / 2;
    let vy = 0;
    let angle = 0;
    let score = 0;
    let best = readBest();
    let pipes: Pipe[] = [];
    let groundOffset = 0;
    let overAt = 0;
    let last = 0;
    let raf = 0;
    const reelX = () => Math.min(120, W * 0.28);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      scale = (ch * dpr) / WORLD_H;
      W = (cw * dpr) / scale;
    };

    const reset = () => {
      phase = 'ready';
      y = WORLD_H / 2;
      vy = 0;
      angle = 0;
      score = 0;
      pipes = [];
    };

    const spawnPipe = (x: number) => {
      const margin = 70;
      const min = margin + PIPE_GAP / 2;
      const max = WORLD_H - GROUND_H - margin - PIPE_GAP / 2;
      pipes.push({ x, gapY: min + Math.random() * (max - min), passed: false });
    };

    const flap = () => {
      if (pausedRef.current) return;
      if (phase === 'ready') {
        phase = 'playing';
        pipes = [];
        spawnPipe(W + 40);
      }
      if (phase === 'playing') {
        vy = FLAP_VELOCITY;
      } else if (phase === 'over' && performance.now() - overAt > 450) {
        reset();
      }
    };

    const gameOver = () => {
      phase = 'over';
      overAt = performance.now();
      if (score > best) { best = score; writeBest(best); }
    };

    const update = (dt: number) => {
      groundOffset = (groundOffset + PIPE_SPEED * dt) % 24;
      if (phase === 'ready') {
        // gentle idle bob
        y = WORLD_H / 2 + Math.sin(performance.now() / 280) * 8;
        angle += dt * 2;
        return;
      }
      if (phase === 'over') {
        // let the reel drop to the floor
        vy += GRAVITY * dt;
        y = Math.min(y + vy * dt, WORLD_H - GROUND_H - REEL_RADIUS);
        return;
      }

      vy += GRAVITY * dt;
      y += vy * dt;
      angle += dt * (4 + Math.abs(vy) / 120);

      for (const p of pipes) p.x -= PIPE_SPEED * dt;
      if (pipes.length && pipes[0].x + PIPE_WIDTH < -10) pipes.shift();
      const lastPipe = pipes[pipes.length - 1];
      if (!lastPipe || lastPipe.x < W - PIPE_SPACING) spawnPipe((lastPipe ? lastPipe.x : W) + PIPE_SPACING);

      const rx = reelX();
      for (const p of pipes) {
        if (!p.passed && p.x + PIPE_WIDTH < rx - REEL_RADIUS) { p.passed = true; score += 1; }
        const hitX = rx + REEL_RADIUS > p.x && rx - REEL_RADIUS < p.x + PIPE_WIDTH;
        const inGap = y - REEL_RADIUS > p.gapY - PIPE_GAP / 2 && y + REEL_RADIUS < p.gapY + PIPE_GAP / 2;
        if (hitX && !inGap) return gameOver();
      }
      if (y + REEL_RADIUS >= WORLD_H - GROUND_H || y - REEL_RADIUS <= -40) gameOver();
    };

    const drawFilmStrip = (x: number, top: number, h: number) => {
      if (h <= 0) return;
      ctx.fillStyle = '#0b0b0d';
      ctx.fillRect(x, top, PIPE_WIDTH, h);
      ctx.strokeStyle = '#E2B646';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, top + 1, PIPE_WIDTH - 2, h - 2);
      ctx.fillStyle = '#d9d2bf';
      for (let hy = top + 8; hy < top + h - 8; hy += 18) {
        ctx.fillRect(x + 6, hy, 8, 10);
        ctx.fillRect(x + PIPE_WIDTH - 14, hy, 8, 10);
      }
      ctx.fillStyle = 'rgba(226,182,70,0.10)';
      ctx.fillRect(x + 20, top + 2, PIPE_WIDTH - 40, h - 4);
    };

    const drawReel = () => {
      const rx = reelX();
      ctx.save();
      ctx.translate(rx, y);
      ctx.rotate(angle);
      ctx.fillStyle = '#E2B646';
      ctx.beginPath();
      ctx.arc(0, 0, REEL_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a5d12';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#0b0b0d';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const text = (s: string, x: number, ty: number, size: number, color: string, weight = '700') => {
      ctx.font = `${weight} ${size}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(s, x, ty);
    };

    const draw = () => {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      // theatre backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      bg.addColorStop(0, '#060608');
      bg.addColorStop(1, '#1a0b10');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, WORLD_H);

      // projector beam
      const beam = ctx.createLinearGradient(0, WORLD_H, W, 0);
      beam.addColorStop(0, 'rgba(226,182,70,0.10)');
      beam.addColorStop(1, 'rgba(226,182,70,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, WORLD_H - GROUND_H);
      ctx.lineTo(W, 40);
      ctx.lineTo(W, 260);
      ctx.closePath();
      ctx.fill();

      // pipes
      for (const p of pipes) {
        drawFilmStrip(p.x, 0, p.gapY - PIPE_GAP / 2);
        const bottomTop = p.gapY + PIPE_GAP / 2;
        drawFilmStrip(p.x, bottomTop, WORLD_H - GROUND_H - bottomTop);
      }

      // curtains
      for (const side of [0, 1]) {
        const cw = Math.min(46, W * 0.1);
        const x0 = side === 0 ? 0 : W - cw;
        const g = ctx.createLinearGradient(x0, 0, x0 + cw, 0);
        const c1 = side === 0 ? '#5b0f1c' : 'rgba(91,15,28,0)';
        const c2 = side === 0 ? 'rgba(91,15,28,0)' : '#5b0f1c';
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        ctx.fillStyle = g;
        ctx.fillRect(x0, 0, cw, WORLD_H - GROUND_H);
      }

      // carpet floor
      ctx.fillStyle = '#3a0a14';
      ctx.fillRect(0, WORLD_H - GROUND_H, W, GROUND_H);
      ctx.fillStyle = '#E2B646';
      ctx.fillRect(0, WORLD_H - GROUND_H, W, 3);
      ctx.fillStyle = 'rgba(226,182,70,0.35)';
      for (let gx = -groundOffset; gx < W; gx += 24) ctx.fillRect(gx, WORLD_H - GROUND_H + 22, 12, 4);

      drawReel();

      // HUD
      if (phase !== 'ready') text(String(score), W / 2, 92, 54, '#ffffff', '800');
      if (phase === 'ready') {
        text('FLAPPY REEL', W / 2, WORLD_H * 0.24, 34, '#E2B646', '800');
        text('Chạm / Space để bay · Tap or press Space', W / 2, WORLD_H * 0.24 + 32, 14, '#a1a1aa', '500');
        if (best) text(`Best ${best}`, W / 2, WORLD_H * 0.24 + 58, 13, '#71717a', '600');
      }
      if (phase === 'over') {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, WORLD_H * 0.28, W, 150);
        text('CUT!', W / 2, WORLD_H * 0.28 + 46, 36, '#ef4444', '800');
        text(`Score ${score}  ·  Best ${best}`, W / 2, WORLD_H * 0.28 + 84, 18, '#ffffff', '600');
        text('Chạm để chơi lại · Tap to retry', W / 2, WORLD_H * 0.28 + 116, 13, '#a1a1aa', '500');
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!last) last = now;
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      if (!pausedRef.current) update(dt);
      draw();
    };

    const onKey = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) flap();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('[data-no-flap]')) return;
      flap();
    };
    const onVisibility = () => { last = 0; };

    resize();
    reset();
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-black overflow-hidden select-none" style={{ touchAction: 'none' }}>
      <canvas ref={canvasRef} className="block" aria-label="Flappy Reel minigame" role="img" />

      <button
        data-no-flap
        onClick={() => setShowCode(true)}
        className="absolute top-4 right-4 flex items-center gap-2 px-3 py-2 border border-zinc-800 bg-black/60 text-zinc-400 hover:text-[#E2B646] hover:border-[#E2B646]/60 text-[10px] uppercase tracking-widest transition-colors cursor-pointer"
      >
        <Key size={13} />
        <span>Nhập mã / Enter code</span>
      </button>

      {showCode && (
        <div data-no-flap className="absolute inset-0 z-10 bg-black">
          <AccessCodeForm />
          <button
            onClick={() => setShowCode(false)}
            className="absolute top-4 left-4 px-3 py-2 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-600 text-[10px] uppercase tracking-widest transition-colors cursor-pointer"
          >
            ← Chơi game / Back to game
          </button>
        </div>
      )}
    </div>
  );
}
