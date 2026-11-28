import "vitest";

declare module "vitest" {
  interface Assertion<T = unknown> {
    /** 原生 disabled 或 aria-disabled="true" 均视为禁用 */
    toBeDisabledLike(): T;
  }
  interface AsymmetricMatchersContaining {
    toBeDisabledLike(): void;
  }
}
