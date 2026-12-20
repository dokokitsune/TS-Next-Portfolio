"use client";

import { useEffect, useRef } from "react";
import styles from "../layout.module.css";
import {
  NIX_FLAKE_PRIMARY_ARMS_PATH,
  NIX_FLAKE_SECONDARY_ARMS_PATH,
  NIX_FLAKE_VIEWBOX_SIZE,
  computeFlakeCount,
  createFlake,
  createInitialFlakes,
  resolveSnowfallPalette,
  stepFlake,
  type NixFlakeParticle,
  type SnowfallPalette,
  type SnowfallThemeMode,
} from "../lib/nixSnowfall";

function readDocumentThemePalette(lightSchemeQuery: MediaQueryList): SnowfallPalette {
  const root = document.documentElement;
  const explicitTheme = root.getAttribute("data-bs-theme");
  const mode: SnowfallThemeMode =
    explicitTheme === "light"
      ? "light"
      : explicitTheme === "dark"
        ? "dark"
        : lightSchemeQuery.matches
          ? "light"
          : "dark";

  const computed = window.getComputedStyle(root);
  return resolveSnowfallPalette(mode, {
    primary: computed.getPropertyValue("--nix-flake-primary"),
    secondary: computed.getPropertyValue("--nix-flake-secondary"),
  });
}

export default function NixFlakeSnowBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof Path2D === "undefined") return;

    const primaryPath = new Path2D(NIX_FLAKE_PRIMARY_ARMS_PATH);
    const secondaryPath = new Path2D(NIX_FLAKE_SECONDARY_ARMS_PATH);

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lightSchemeQuery = window.matchMedia("(prefers-color-scheme: light)");

    let animationId = 0;
    let lastTimestamp: number | null = null;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let palette = readDocumentThemePalette(lightSchemeQuery);
    let flakes: NixFlakeParticle[] = [];

    function drawFlake(context: CanvasRenderingContext2D, flake: NixFlakeParticle) {
      const scale = flake.size / NIX_FLAKE_VIEWBOX_SIZE;
      const halfViewBox = NIX_FLAKE_VIEWBOX_SIZE / 2;
      const alpha = Math.min(1, flake.opacity * palette.opacityScale);

      context.save();
      context.globalAlpha = alpha;
      context.translate(flake.x, flake.y);
      context.rotate(flake.rotation);
      context.scale(scale, scale);
      context.translate(-halfViewBox, -halfViewBox);

      context.fillStyle = palette.primary;
      context.fill(primaryPath);
      context.fillStyle = palette.secondary;
      context.fill(secondaryPath);

      context.restore();
    }

    function renderFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        drawFlake(ctx, flake);
      }
    }

    function stopLoop() {
      if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = 0;
      }
      lastTimestamp = null;
    }

    function tick(timestamp: number) {
      if (reducedMotionQuery.matches || document.hidden) {
        stopLoop();
        return;
      }

      if (lastTimestamp === null) {
        lastTimestamp = timestamp;
      }

      const dtSeconds = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      for (let i = 0; i < flakes.length; i++) {
        flakes[i] = stepFlake(flakes[i], dtSeconds, width, height);
      }

      renderFrame();
      animationId = requestAnimationFrame(tick);
    }

    function startLoopIfAllowed() {
      if (reducedMotionQuery.matches || document.hidden) {
        stopLoop();
        renderFrame();
        return;
      }
      if (!animationId) {
        lastTimestamp = null;
        animationId = requestAnimationFrame(tick);
      }
    }

    function resize() {
      if (!canvas || !ctx) return;
      const prevWidth = width;
      const prevHeight = height;

      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (flakes.length === 0) {
        flakes = createInitialFlakes(width, height);
      } else {
        const scaleX = prevWidth > 0 ? width / prevWidth : 1;
        const scaleY = prevHeight > 0 ? height / prevHeight : 1;
        const targetCount = computeFlakeCount(width, height);

        flakes = flakes.map((flake) => ({
          ...flake,
          x: flake.x * scaleX,
          y: flake.y * scaleY,
        }));

        while (flakes.length < targetCount) {
          flakes.push(createFlake(width, height, { initial: true }));
        }
        if (flakes.length > targetCount) {
          flakes.length = targetCount;
        }
        flakes.sort((a, b) => a.depth - b.depth);
      }

      renderFrame();
    }

    function handleThemeChange() {
      palette = readDocumentThemePalette(lightSchemeQuery);
      renderFrame();
    }

    function handleReducedMotionChange() {
      startLoopIfAllowed();
    }

    function handleVisibilityChange() {
      startLoopIfAllowed();
    }

    const themeObserver = new MutationObserver(handleThemeChange);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-bs-theme", "class", "style"],
    });

    resize();
    startLoopIfAllowed();

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    reducedMotionQuery.addEventListener("change", handleReducedMotionChange);
    lightSchemeQuery.addEventListener("change", handleThemeChange);

    return () => {
      stopLoop();
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      reducedMotionQuery.removeEventListener("change", handleReducedMotionChange);
      lightSchemeQuery.removeEventListener("change", handleThemeChange);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.nixSnowCanvas} aria-hidden="true" />;
}
