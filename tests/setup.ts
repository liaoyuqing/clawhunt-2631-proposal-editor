import "@testing-library/jest-dom/vitest";
import { expect } from "vitest";

/**
 * TDesign 的 Button 渲染成 <div role=button aria-disabled="true">，
 * 并不是原生 <button disabled>，jest-dom 的 toBeDisabled 只认原生属性。
 * 这里补一个断言：原生 disabled 与 aria-disabled="true" 任一成立即视为禁用，
 * 与浏览器可访问性语义一致（点击也不会触发 onClick）。
 */
expect.extend({
  toBeDisabledLike(received: unknown) {
    const element = received as Element | null;
    if (!element || typeof element.getAttribute !== "function") {
      return { pass: false, message: () => "期望收到一个 DOM 元素" };
    }
    const nativeDisabled =
      element.hasAttribute("disabled") ||
      (typeof (element as HTMLButtonElement).disabled === "boolean" &&
        (element as HTMLButtonElement).disabled);
    const ariaDisabled = element.getAttribute("aria-disabled") === "true";
    const pass = Boolean(nativeDisabled || ariaDisabled);
    return {
      pass,
      message: () =>
        `期望元素处于禁用状态（原生 disabled 或 aria-disabled=true），实际 HTML：${element.outerHTML.slice(0, 240)}`
    };
  }
});

// jsdom 未实现 matchMedia 与 ResizeObserver，TDesign 的部分组件依赖它们。
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false
  })) as unknown as typeof window.matchMedia;
}

if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
