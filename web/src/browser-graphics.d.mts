export type Renderer = "webgpu" | "webgl2" | "webgl";

export function supportsWebGL(
  renderer: Exclude<Renderer, "webgpu">,
  createCanvas?: () => HTMLCanvasElement,
): boolean;

export function selectRenderer<T extends Renderer>(options: {
  available: readonly T[];
  requested?: string | null;
  browser?: Navigator;
  createCanvas?: () => HTMLCanvasElement;
}): Promise<{ id: T; software: boolean }>;
