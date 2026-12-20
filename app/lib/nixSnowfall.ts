export const NIX_FLAKE_VIEWBOX_SIZE = 24;

// Authentic 6-arm NixOS snowflake logo split into its two alternating 3-lambda sets (viewBox 0 0 24 24).
export const NIX_FLAKE_PRIMARY_ARMS_PATH = [
  "M7.352 1.592l-1.364.002L5.32 2.75l1.557 2.713-3.137-.008-1.32 2.34H14.11l-1.353-2.332-3.192-.006-2.214-3.865z",
  "M20.414 5.787l-5.846 10.125 2.696-.008 1.601-2.76 4.453.016.682-1.183-.666-1.157-3.13-.008L21.778 8.1l-1.365-2.313z",
  "M7.33 12.25l-.006.01-.002-.004-1.342 2.34 1.59 2.765-2.24 3.85.684 1.182H7.35l.004-.006h.001l1.567-2.698 1.558 2.72 2.688-.026-.004-.006h.01L7.33 12.25z",
].join(" ");

export const NIX_FLAKE_SECONDARY_ARMS_PATH = [
  "M13.527 1.592l-2.687.025 5.846 10.127 1.341-2.34-1.59-2.765 2.24-3.85-.683-1.182h-1.336l-1.57 2.705-1.56-2.72z",
  "M9.432 8.086l-2.696.008-1.601 2.76-4.453-.016L0 12.02l.666 1.157 3.13.008-1.575 2.71 1.365 2.315L9.432 8.086z",
  "M9.88 16.18l1.354 2.332 3.192.006 2.215 3.865 1.363-.002.668-1.156-1.557-2.713 3.137.008 1.32-2.34H9.881Z",
].join(" ");

export type SnowfallThemeMode = "dark" | "light";

export interface SnowfallPalette {
  primary: string;
  secondary: string;
  opacityScale: number;
}

export interface NixFlakeParticle {
  x: number;
  y: number;
  size: number;
  opacity: number;
  speed: number;
  angle: number;
  rotation: number;
  rotationSpeed: number;
  swayAmplitude: number;
  swayFrequency: number;
  swayPhase: number;
  age: number;
  depth: number;
}

export interface CreateFlakeOptions {
  initial?: boolean;
  random?: () => number;
}

const MAX_DT_SECONDS = 0.05;
const MIN_FLAKES = 18;
const MAX_FLAKES = 46;
const AREA_PER_FLAKE = 36000;

const MIN_ANGLE_RAD = (32 * Math.PI) / 180;
const MAX_ANGLE_RAD = (50 * Math.PI) / 180;
const TOP_LEFT_BIAS_EXPONENT = 1.35;

export function resolveSnowfallPalette(
  mode: SnowfallThemeMode,
  overrides?: Partial<Pick<SnowfallPalette, "primary" | "secondary">>
): SnowfallPalette {
  const defaults: SnowfallPalette =
    mode === "light"
      ? {
          primary: "#4a7ec7",
          secondary: "#35589c",
          opacityScale: 0.9,
        }
      : {
          primary: "#7ebae4",
          secondary: "#5277c3",
          opacityScale: 1,
        };

  return {
    primary: overrides?.primary?.trim() || defaults.primary,
    secondary: overrides?.secondary?.trim() || defaults.secondary,
    opacityScale: defaults.opacityScale,
  };
}

export function computeFlakeCount(width: number, height: number): number {
  const area = Math.max(0, width) * Math.max(0, height);
  return Math.min(MAX_FLAKES, Math.max(MIN_FLAKES, Math.floor(area / AREA_PER_FLAKE)));
}

export function getFlakeMargin(size: number): number {
  return size * 0.9 + 8;
}

export function createFlake(
  width: number,
  height: number,
  options: CreateFlakeOptions = {}
): NixFlakeParticle {
  const random = options.random ?? Math.random;
  const safeWidth = Math.max(width, 1);
  const safeHeight = Math.max(height, 1);

  const depth = random();
  const size = 12 + depth * 18 + random() * 4;
  const opacity = 0.08 + depth * 0.14 + random() * 0.03;
  const speed = 24 + depth * 34 + random() * 8;
  const angle = MIN_ANGLE_RAD + random() * (MAX_ANGLE_RAD - MIN_ANGLE_RAD);
  const rotation = random() * Math.PI * 2;
  const spinDirection = random() < 0.5 ? -1 : 1;
  const rotationSpeed = spinDirection * (0.12 + random() * 0.34);
  const swayAmplitude = 3.5 + (1 - depth * 0.35) * (3 + random() * 6);
  const swayFrequency = 0.45 + random() * 0.55;
  const swayPhase = random() * Math.PI * 2;

  const margin = getFlakeMargin(size);
  let x: number;
  let y: number;

  if (options.initial) {
    x = -margin * 0.5 + random() * (safeWidth + margin);
    y = -margin * 0.5 + random() * (safeHeight + margin);
  } else {
    // Spawn off-screen along the top and left edges, biased toward the top-left corner.
    const topEdgeWeight = safeWidth / (safeWidth + safeHeight);
    const spawnOnTop = random() < topEdgeWeight;
    const cornerBiasedOffset = Math.pow(random(), TOP_LEFT_BIAS_EXPONENT);

    if (spawnOnTop) {
      x = -margin * 0.5 + cornerBiasedOffset * (safeWidth * 0.95);
      y = -margin - random() * (size * 1.5);
    } else {
      x = -margin - random() * (size * 1.5);
      y = -margin * 0.5 + cornerBiasedOffset * (safeHeight * 0.85);
    }
  }

  return {
    x,
    y,
    size,
    opacity,
    speed,
    angle,
    rotation,
    rotationSpeed,
    swayAmplitude,
    swayFrequency,
    swayPhase,
    age: random() * 12,
    depth,
  };
}

export function createInitialFlakes(
  width: number,
  height: number,
  random: () => number = Math.random
): NixFlakeParticle[] {
  const count = computeFlakeCount(width, height);
  return Array.from({ length: count }, () =>
    createFlake(width, height, { initial: true, random })
  ).sort((a, b) => a.depth - b.depth);
}

export function stepFlake(
  flake: NixFlakeParticle,
  dtSeconds: number,
  width: number,
  height: number,
  random: () => number = Math.random
): NixFlakeParticle {
  const dt = Math.min(Math.max(dtSeconds, 0), MAX_DT_SECONDS);
  if (dt === 0) return flake;

  const nextAge = flake.age + dt;
  const cosAngle = Math.cos(flake.angle);
  const sinAngle = Math.sin(flake.angle);

  // Gentle sinusoidal drift perpendicular to the main diagonal fall trajectory.
  const swayVelocity =
    Math.sin(nextAge * flake.swayFrequency + flake.swayPhase) * flake.swayAmplitude;

  const vx = cosAngle * flake.speed - sinAngle * swayVelocity;
  const vy = sinAngle * flake.speed + cosAngle * swayVelocity;

  const nextX = flake.x + vx * dt;
  const nextY = flake.y + vy * dt;
  const margin = getFlakeMargin(flake.size);

  if (nextX > width + margin || nextY > height + margin) {
    return createFlake(width, height, { initial: false, random });
  }

  return {
    ...flake,
    x: nextX,
    y: nextY,
    rotation: flake.rotation + flake.rotationSpeed * dt,
    age: nextAge,
  };
}
