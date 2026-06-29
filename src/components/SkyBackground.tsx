import { useEffect, useRef } from 'react';
import { moonPosition, skyState, sunPosition } from '../lib/sun';

interface SkyBackgroundProps {
  lat: number;
  lon: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  tw: number;
  sp: number;
}
interface Puff {
  dx: number;
  dy: number;
  r: number;
}
interface Cloud {
  x: number;
  y: number;
  scale: number;
  sp: number;
  puffs: Puff[];
}
interface Shoot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
}

/**
 * Full-screen animated sky behind the UI. The sun and moon are placed from
 * their real altitude/azimuth (computed from time + the active location), so
 * the backdrop genuinely reflects the part of day. Stars twinkle, clouds
 * drift, the sun glow breathes, and the odd shooting star crosses at night.
 */
export function SkyBackground({ lat, lon }: SkyBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const geo = useRef({ lat, lon });
  geo.current = { lat, lon };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const stars: Star[] = Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.8,
      r: Math.random() * 1.3 + 0.3,
      tw: Math.random() * Math.PI * 2,
      sp: 0.6 + Math.random() * 1.8,
    }));

    const clouds: Cloud[] = Array.from({ length: 4 }, () => {
      const n = 4 + Math.floor(Math.random() * 3);
      const puffs: Puff[] = Array.from({ length: n }, (_, i) => ({
        dx: (i - n / 2) * 26 + (Math.random() * 16 - 8),
        dy: Math.random() * 14 - 7,
        r: 26 + Math.random() * 22,
      }));
      return {
        x: Math.random(),
        y: 0.14 + Math.random() * 0.32,
        scale: 0.7 + Math.random() * 0.9,
        sp: 0.0025 + Math.random() * 0.005,
        puffs,
      };
    });

    let shoot: Shoot | null = null;
    let nextShoot = 3000 + Math.random() * 5000;

    let W = 0;
    let H = 0;
    const horizonF = 0.86;
    const topF = 0.1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const project = (az: number, alt: number) => {
      let xf = (az - 90) / 180; // E→S→W across the screen
      xf = Math.max(-0.12, Math.min(1.12, xf));
      const horizon = horizonF * H;
      const top = topF * H;
      const y = horizon - (alt / 90) * (horizon - top);
      return { x: xf * W, y };
    };

    const drawSun = (x: number, y: number, pulse: number) => {
      const rGlow = 110 + pulse * 16;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, rGlow);
      glow.addColorStop(0, 'rgba(255,243,205,0.95)');
      glow.addColorStop(0.22, 'rgba(255,210,120,0.5)');
      glow.addColorStop(1, 'rgba(255,196,96,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, rGlow, 0, Math.PI * 2);
      ctx.fill();
      const core = ctx.createRadialGradient(x, y, 0, x, y, 27);
      core.addColorStop(0, '#fff7e0');
      core.addColorStop(0.6, '#ffd66b');
      core.addColorStop(1, '#f4a23c');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, 27, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawMoon = (
      x: number,
      y: number,
      illum: number,
      waxing: boolean,
      alpha: number,
    ) => {
      const r = 22;
      ctx.save();
      ctx.globalAlpha = alpha;
      // halo
      const halo = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.2);
      halo.addColorStop(0, 'rgba(226,232,255,0.32)');
      halo.addColorStop(1, 'rgba(226,232,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
      ctx.fill();
      // dark disc
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#222742';
      ctx.fill();
      // lit region (semicircle on lit side + terminator ellipse)
      ctx.beginPath();
      const rx = r * Math.cos(Math.PI * illum);
      if (waxing) {
        ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2, false);
        ctx.ellipse(x, y, Math.abs(rx), r, 0, Math.PI / 2, -Math.PI / 2, rx > 0);
      } else {
        ctx.arc(x, y, r, Math.PI / 2, -Math.PI / 2, false);
        ctx.ellipse(x, y, Math.abs(rx), r, 0, -Math.PI / 2, Math.PI / 2, rx > 0);
      }
      ctx.closePath();
      ctx.fillStyle = '#eef2ff';
      ctx.fill();
      ctx.restore();
    };

    const drawCloud = (c: Cloud, alpha: number) => {
      if (alpha <= 0.02) return;
      const cx = c.x * W;
      const cy = c.y * H;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (const p of c.puffs) {
        const px = cx + p.dx * c.scale;
        const py = cy + p.dy * c.scale;
        const pr = p.r * c.scale;
        const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.7, 'rgba(244,248,255,0.5)');
        g.addColorStop(1, 'rgba(244,248,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    let last = performance.now();

    const draw = (t: number, dt: number) => {
      const now = new Date();
      const { lat: la, lon: lo } = geo.current;
      const sun = sunPosition(now, la, lo);
      const sky = skyState(sun.altitude);

      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, sky.gradient[0]);
      g.addColorStop(0.55, sky.gradient[1]);
      g.addColorStop(1, sky.gradient[2]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // warm horizon glow toward the sun's azimuth at dawn/dusk
      if (sky.glow > 0) {
        const sp = project(sun.azimuth, Math.max(sun.altitude, 0));
        const hy = horizonF * H;
        const rg = ctx.createRadialGradient(sp.x, hy, 0, sp.x, hy, H * 0.7);
        rg.addColorStop(0, `rgba(255,160,80,${0.5 * sky.glow})`);
        rg.addColorStop(0.5, `rgba(255,120,70,${0.18 * sky.glow})`);
        rg.addColorStop(1, 'rgba(255,120,70,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, H);
      }

      // stars
      if (sky.starOpacity > 0.01) {
        for (const s of stars) {
          const tw = reduce ? 0.85 : 0.6 + 0.4 * Math.sin(t * 0.001 * s.sp + s.tw);
          ctx.globalAlpha = Math.min(1, sky.starOpacity * tw);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // moon — visible while up and the sky is dim enough
      const moon = moonPosition(now, la, lo);
      if (moon.altitude > -2 && sky.starOpacity > 0.08) {
        const mp = project(moon.azimuth, moon.altitude);
        drawMoon(mp.x, mp.y, moon.illumination, moon.waxing, Math.min(1, sky.starOpacity * 1.3));
      }

      // clouds
      const cloudAlpha = sky.sunUp ? 0.9 : 0.22 + 0.2 * (1 - sky.starOpacity);
      for (const c of clouds) {
        if (!reduce) {
          c.x += c.sp * (dt / 16);
          if (c.x > 1.25) c.x = -0.25;
        }
        drawCloud(c, cloudAlpha);
      }

      // sun
      if (sun.altitude > -2) {
        const spos = project(sun.azimuth, sun.altitude);
        const pulse = reduce ? 0 : 0.5 + 0.5 * Math.sin(t * 0.0014);
        drawSun(spos.x, spos.y, pulse);
      }

      // shooting star at night
      if (!reduce && sky.starOpacity > 0.6) {
        nextShoot -= dt;
        if (!shoot && nextShoot <= 0) {
          const sx = Math.random() * W * 0.7;
          shoot = { x: sx, y: Math.random() * H * 0.3, vx: 0.5 + Math.random() * 0.4, vy: 0.22, life: 0, max: 900 };
          nextShoot = 5000 + Math.random() * 8000;
        }
        if (shoot) {
          shoot.life += dt;
          shoot.x += shoot.vx * dt;
          shoot.y += shoot.vy * dt;
          const k = 1 - shoot.life / shoot.max;
          if (k <= 0) {
            shoot = null;
          } else {
            ctx.globalAlpha = k;
            ctx.strokeStyle = '#dbe7ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(shoot.x, shoot.y);
            ctx.lineTo(shoot.x - shoot.vx * 60, shoot.y - shoot.vy * 60);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }
    };

    let raf = 0;
    let running = true;
    const frame = (t: number) => {
      if (!running) return;
      const dt = Math.min(64, t - last);
      last = t;
      draw(t, dt);
      raf = requestAnimationFrame(frame);
    };

    let slowId: number | undefined;
    if (reduce) {
      draw(performance.now(), 16);
      slowId = window.setInterval(() => draw(performance.now(), 16), 20000);
    } else {
      raf = requestAnimationFrame(frame);
    }

    const onVis = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!reduce) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      if (slowId) clearInterval(slowId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0" />;
}
