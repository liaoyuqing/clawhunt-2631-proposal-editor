/**
 * 演示页截图脚本（playwright-core + 本机 Edge/Chrome，无需下载浏览器）：
 *   - 4 种页面状态各截一张全页图（AC1）；
 *   - 另截「版本对比」弹窗一张（AC4 视觉证据）与「锁定章节」一张（AC2 视觉证据）。
 *
 * 用法：
 *   npm run build
 *   npx vite preview --port 4673 --strictPort   # 另开一个终端
 *   node scripts/screenshots.mjs
 *
 * 可用环境变量：PREVIEW_URL（默认 http://localhost:4673）、CHROME_PATH。
 */
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const BASE = process.env.PREVIEW_URL ?? "http://localhost:4673";
const OUT_DIR = "screenshots";

function resolveBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"
  ].filter(Boolean);
  for (const path of candidates) {
    if (existsSync(path)) return path;
  }
  return null;
}

const STATES = [
  { key: "1-draft", label: "生成中", chapterId: "ch-5" },
  { key: "2-partial-failed", label: "部分失败", chapterId: "ch-4" },
  { key: "3-review-pending", label: "待复核", chapterId: "ch-1" },
  { key: "4-approved", label: "已通过", chapterId: "ch-1" }
];

const executablePath = resolveBrowser();
if (!executablePath) {
  throw new Error("未找到可用的 Chromium/Edge，可通过 CHROME_PATH 指定");
}

await mkdir(OUT_DIR, { recursive: true });
await mkdir("reports", { recursive: true });

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--hide-scrollbars", "--force-device-scale-factor=1"]
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });

async function isDisabled(locator) {
  // TDesign 的 Button 渲染成 <div>，禁用态同时体现在 t-is-disabled 类与 disabled / aria-disabled 上
  const className = (await locator.getAttribute("class")) ?? "";
  const attr = await locator.getAttribute("disabled");
  const aria = await locator.getAttribute("aria-disabled");
  return className.includes("t-is-disabled") || attr !== null || aria === "true";
}

async function openScenario(label) {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.getByTestId("proposal-editor-page").waitFor({ timeout: 15000 });
  await page.getByTestId("scenario-switch").getByText(label, { exact: true }).click();
  await page.waitForTimeout(500);
}

const results = [];
for (const state of STATES) {
  await openScenario(state.label);
  await page.getByTestId(`chapter-item-${state.chapterId}`).click();
  await page.waitForTimeout(400);

  const file = `${OUT_DIR}/${state.key}.png`;
  await page.screenshot({ path: file, fullPage: true });

  const unverified = (await page.getByTestId("unverified-count").innerText()).replace(/\s+/g, " ");
  const statusTag = (await page.getByTestId("review-status-tag").innerText()).trim();
  const retryButton = await page.getByTestId(`btn-retry-${state.chapterId}`).count();
  const failureAlert = await page.getByTestId("chapter-failed").count();
  const submitDisabled = await isDisabled(page.getByTestId("btn-submit-review"));
  const rewriteDisabled = await isDisabled(page.getByTestId("btn-rewrite"));
  const quotePlaceholder = await page.getByTestId("quote-placeholder").count();
  const watermark = await page.getByTestId("draft-watermark").count();

  results.push({
    key: state.key,
    file,
    statusTag,
    unverified,
    submitDisabled,
    rewriteDisabled,
    retryButtonVisible: retryButton > 0,
    failureChapterVisible: failureAlert > 0,
    quotePlaceholderVisible: quotePlaceholder > 0,
    watermarkVisible: watermark > 0
  });
  console.log(
    `${file} | 状态=${statusTag} | ${unverified} | 提交复核禁用=${submitDisabled} | 重写禁用=${rewriteDisabled} | 失败章节重试按钮=${retryButton > 0} | 水印=${watermark > 0}`
  );
}

// 追加证据 1：锁定章节后「按要求重写」禁用（AC2）
await openScenario("待复核");
await page.getByTestId("chapter-item-ch-2").click();
await page.waitForTimeout(300);
const beforeLockDisabled = await isDisabled(page.getByTestId("btn-rewrite"));
await page.getByTestId("btn-lock").click();
await page.waitForTimeout(500);
const afterLockDisabled = await isDisabled(page.getByTestId("btn-rewrite"));
const lockedTag = (await page.getByTestId("chapter-editor").innerText()).includes("已锁定");
await page.screenshot({ path: `${OUT_DIR}/5-locked-chapter.png`, fullPage: true });
results.push({
  key: "5-locked-chapter",
  file: `${OUT_DIR}/5-locked-chapter.png`,
  rewriteDisabledBeforeLock: beforeLockDisabled,
  rewriteDisabledAfterLock: afterLockDisabled,
  lockedTagVisible: lockedTag
});
console.log(
  `${OUT_DIR}/5-locked-chapter.png | 锁定前重写禁用=${beforeLockDisabled} | 锁定后重写禁用=${afterLockDisabled} | 已锁定标签=${lockedTag}`
);

// 追加证据 2：版本对比弹窗（AC4）
await openScenario("待复核");
await page.getByTestId("chapter-item-ch-1").click();
await page.waitForTimeout(300);
await page.getByTestId("btn-versions").click();
await page.waitForTimeout(600);
const delCount = await page.getByTestId("vc-left").locator("[data-diff='delete']").count();
const insCount = await page.getByTestId("vc-right").locator("[data-diff='insert']").count();
const statsText = (await page.getByTestId("version-compare-stats").innerText()).replace(/\s+/g, " ");
await page.screenshot({ path: `${OUT_DIR}/6-version-compare.png`, fullPage: false });
results.push({
  key: "6-version-compare",
  file: `${OUT_DIR}/6-version-compare.png`,
  deleteSegments: delCount,
  insertSegments: insCount,
  statsText
});
console.log(`${OUT_DIR}/6-version-compare.png | 删除片段=${delCount} | 新增片段=${insCount} | ${statsText}`);

await browser.close();

await writeFile(
  "reports/screenshots.json",
  JSON.stringify({ base: BASE, browser: executablePath, capturedAt: new Date().toISOString(), states: results }, null, 2) + "\n",
  "utf8"
);
console.log("\nreports/screenshots.json 已写入");
