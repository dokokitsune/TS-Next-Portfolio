import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NIX_FLAKE_PRIMARY_ARMS_PATH,
  NIX_FLAKE_SECONDARY_ARMS_PATH,
  NIX_FLAKE_VIEWBOX_SIZE,
  computeFlakeCount,
  createFlake,
  createInitialFlakes,
  getFlakeMargin,
  resolveSnowfallPalette,
  stepFlake,
} from "../app/lib/nixSnowfall";

function createSeededRandom(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test("NixOS snowflake SVG paths define all six alternating lambda arms in a 24x24 viewBox", () => {
  assert.equal(NIX_FLAKE_VIEWBOX_SIZE, 24);
  const primarySubpaths = NIX_FLAKE_PRIMARY_ARMS_PATH.match(/M/g) ?? [];
  const secondarySubpaths = NIX_FLAKE_SECONDARY_ARMS_PATH.match(/M/g) ?? [];
  assert.equal(primarySubpaths.length, 3);
  assert.equal(secondarySubpaths.length, 3);
});

test("computeFlakeCount scales cleanly across mobile and desktop viewports", () => {
  const mobile = computeFlakeCount(390, 844);
  const desktop = computeFlakeCount(1440, 900);
  const ultrawide = computeFlakeCount(3440, 1440);

  assert.ok(mobile >= 18 && mobile < desktop);
  assert.ok(desktop > mobile && desktop <= ultrawide);
  assert.ok(ultrawide <= 46);
});

test("createInitialFlakes produces varied sizes, opacities, speeds, and rotations sorted by depth", () => {
  const random = createSeededRandom(7);
  const flakes = createInitialFlakes(1440, 900, random);

  assert.equal(flakes.length, computeFlakeCount(1440, 900));

  const sizes = new Set(flakes.map((f) => Math.round(f.size)));
  const opacities = new Set(flakes.map((f) => f.opacity.toFixed(2)));
  const speeds = new Set(flakes.map((f) => Math.round(f.speed)));
  const rotations = new Set(flakes.map((f) => f.rotation.toFixed(2)));

  assert.ok(sizes.size > 5, "flake sizes should vary for depth");
  assert.ok(opacities.size > 5, "flake opacities should vary subtly");
  assert.ok(speeds.size > 5, "flake speeds should vary");
  assert.ok(rotations.size > 5, "flake rotations should vary");

  for (let i = 1; i < flakes.length; i++) {
    assert.ok(flakes[i].depth >= flakes[i - 1].depth);
  }
});

test("respawned flakes originate off-screen along the top and left edges biased toward top-left", () => {
  const random = createSeededRandom(101);
  const width = 1200;
  const height = 800;
  const samples = Array.from({ length: 400 }, () =>
    createFlake(width, height, { initial: false, random })
  );

  let topEdgeCount = 0;
  let leftEdgeCount = 0;
  let topXSum = 0;
  let leftYSum = 0;

  for (const flake of samples) {
    const margin = getFlakeMargin(flake.size);
    const isOffTop = flake.y <= -margin;
    const isOffLeft = flake.x <= -margin;

    assert.ok(isOffTop || isOffLeft, "respawned flake must start off-screen along top or left edge");

    if (isOffTop) {
      topEdgeCount++;
      topXSum += flake.x;
    } else {
      leftEdgeCount++;
      leftYSum += flake.y;
    }
  }

  assert.ok(topEdgeCount > 0 && leftEdgeCount > 0, "flakes should spawn on both top and left edges");
  assert.ok(topXSum / topEdgeCount < width * 0.45, "top-edge spawns should be biased toward the left");
  assert.ok(leftYSum / leftEdgeCount < height * 0.42, "left-edge spawns should be biased toward the top");
});

test("stepFlake moves flakes diagonally from top-left toward bottom-right with rotation", () => {
  const random = createSeededRandom(99);
  const flake = {
    ...createFlake(1200, 800, { initial: true, random }),
    x: 200,
    y: 150,
  };

  let current = flake;
  for (let i = 0; i < 60; i++) {
    const next = stepFlake(current, 1 / 60, 1200, 800, random);
    assert.ok(next.x > current.x, "flake should drift rightward");
    assert.ok(next.y > current.y, "flake should fall downward");
    assert.notEqual(next.rotation, current.rotation, "flake should rotate continuously");
    current = next;
  }
});

test("stepFlake respawns flakes off-screen once they exit past the bottom or right edge", () => {
  const random = createSeededRandom(202);
  const width = 1000;
  const height = 700;
  const base = createFlake(width, height, { initial: true, random });
  const margin = getFlakeMargin(base.size);

  const exitedRight = stepFlake(
    { ...base, x: width + margin + 5, y: 200 },
    0.016,
    width,
    height,
    random
  );
  const exitedBottom = stepFlake(
    { ...base, x: 300, y: height + margin + 5 },
    0.016,
    width,
    height,
    random
  );

  for (const respawned of [exitedRight, exitedBottom]) {
    const nextMargin = getFlakeMargin(respawned.size);
    assert.ok(respawned.x <= -nextMargin || respawned.y <= -nextMargin);
  }
});

test("stepFlake clamps large frame deltas to avoid teleportation after tab switches", () => {
  const random = createSeededRandom(303);
  const flake = {
    ...createFlake(1200, 800, { initial: true, random }),
    x: 100,
    y: 100,
  };

  const afterHugeGap = stepFlake(flake, 10, 1200, 800, random);
  const afterMaxStep = stepFlake(flake, 0.05, 1200, 800, random);

  assert.equal(afterHugeGap.x, afterMaxStep.x);
  assert.equal(afterHugeGap.y, afterMaxStep.y);
  assert.equal(afterHugeGap.rotation, afterMaxStep.rotation);
});

test("resolveSnowfallPalette adapts defaults to light and dark modes and honors CSS overrides", () => {
  const dark = resolveSnowfallPalette("dark");
  const light = resolveSnowfallPalette("light");
  const overridden = resolveSnowfallPalette("dark", {
    primary: " #8be0c9 ",
    secondary: "",
  });

  assert.notEqual(dark.primary, light.primary);
  assert.notEqual(dark.secondary, light.secondary);
  assert.equal(overridden.primary, "#8be0c9");
  assert.equal(overridden.secondary, dark.secondary);
});
