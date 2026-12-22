/** 抖音小站场景与宿主（main.ts）之间的接口类型。 */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface SceneApp {
  title: string;
  W: number;
  H: number;
  canvas: HTMLCanvasElement;
  /** 安全区矩形（设计坐标 720×1560）：已避开宿主 avoidAreas；放不下时为 null */
  box: Box | null;
  /** 本次会话是从详情页冷启动的（不依赖 Feed 初始化） */
  startedInDetail: boolean;
  invalidate(): void;
  applyDesignTransform(target: CanvasRenderingContext2D): void;
  vibrate(): void;
}

export interface Scene {
  mount(app: SceneApp): void;
  unmount(): void;
  onLayout(sizeChanged: boolean): void;
  cancelPress?(): void;
  update(dt: number): boolean | void;
  onPointer(type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', p: Point, e: PointerEvent): void;
  render(ctx: CanvasRenderingContext2D): void;
}
