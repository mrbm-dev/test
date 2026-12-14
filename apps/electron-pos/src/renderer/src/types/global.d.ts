import type { PosBridge } from '../../preload';

declare global {
  interface Window {
    posApi?: PosBridge;
  }
}

export {};
