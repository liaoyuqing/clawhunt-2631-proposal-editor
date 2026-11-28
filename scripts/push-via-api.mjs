/**
 * 备用推送通道：GitHub REST API（本机 git push 到 github.com:443 常被 reset）。
 * 流程：PUT contents/README.md 造 seed 提交 → 逐文件 POST blobs → POST trees → POST commits → PATCH refs/heads/main。
 * token 只从 git 凭据里现取，不进任何文件。
 *
 * 用法：node scripts/push-via-api.mjs <owner> <repo>
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const [owner, repo] = process.argv.slice(2);
if (!owner || !repo) {
  throw new Error("用法：node scripts/push-via-api.mjs <owner> <repo>");
}

function readToken() {
  const output = execFileSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\n\n",
    encoding: "utf8"
  });
  const match = /^password=(.+)$/m.exec(output);
  if (!match) throw new Error("git 凭据里没有 github.com 的密码");
  return match[1].trim();
}

const TOKEN = readToken();
const API = "https://api.github.com";

async function call(method, path, body) {
  const response = await fetch(API + path, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28"
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!response.ok) {
    const message = JSON.stringify(json).slice(0, 500);
    throw new Error(`${method} ${path} -> ${response.status} ${message}`);
  }
  return json;
}

// 需要排除的目录：依赖、构建产物、.git
const SKIP_DIRS = new Set(["node_modules", "dist", ".git"]);

function walk(dir, base = dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (SKIP_DIRS.has(name)) continue;
    const info = statSync(full);
    if (info.isDirectory()) walk(full, base, acc);
    else acc.push(relative(base, full).split("\\").join("/"));
  }
  return acc;
}

// 二进制安全判定：只按文本处理的扩展名
const TEXT_EXT = /\.(ts|tsx|js|mjs|json|md|css|html|txt|yml|yaml)$/i;

async function main() {
  console.log(`目标仓库：${owner}/${repo}`);

  const info = await call("GET", `/repos/${owner}/${repo}`);
  console.log(`仓库存在：private=${info.private} default_branch=${info.default_branch}`);

  // 1) 先确认 main 分支存在，空仓库需要 seed 提交
  let baseSha = null;
  try {
    const ref = await call("GET", `/repos/${owner}/${repo}/git/ref/heads/main`);
    baseSha = ref.object.sha;
    console.log(`main 已存在，base=${baseSha.slice(0, 8)}`);
  } catch (err) {
    // 空仓库读 ref 会返回 409 Git Repository is empty（不是 404），两种情况都要先造种子提交
    const message = String(err);
    const emptyOrMissing = message.includes("404") || message.includes("409");
    if (!emptyOrMissing) throw err;
    const seed = await call("PUT", `/repos/${owner}/${repo}/contents/README.md`, {
      message: "chore: seed commit",
      content: Buffer.from("# seed\n", "utf8").toString("base64")
    });
    baseSha = seed.commit.sha;
    console.log(`已创建 seed 提交 base=${baseSha.slice(0, 8)}`);
  }

  // 2) 逐个文件上传 blob（含二进制截图）
  const files = walk(process.cwd()).filter((file) => !file.startsWith("reports/tmp"));
  const tree = [];
  for (const file of files) {
    const raw = readFileSync(file);
    const isText = TEXT_EXT.test(file);
    const blob = await call("POST", `/repos/${owner}/${repo}/git/blobs`, {
      content: isText ? raw.toString("utf8") : raw.toString("base64"),
      encoding: isText ? "utf-8" : "base64"
    });
    tree.push({ path: file, mode: "100644", type: "blob", sha: blob.sha });
    process.stdout.write(`.`);
  }
  console.log(`\n已上传 ${tree.length} 个 blob`);

  // 3) 建 tree（保留 README.md 之外的 seed 内容会被覆盖，这里以本地文件为准）
  const newTree = await call("POST", `/repos/${owner}/${repo}/git/trees`, { base_tree: baseSha, tree });

  // 4) 建提交
  const commit = await call("POST", `/repos/${owner}/${repo}/git/commits`, {
    message: [
      "feat: 招商方案书编辑页（章节重写 / 锁定 / 版本对比）含 4 态截图与测试",
      "",
      "- 9 章目录：填充方式图标（AI/程序/固定/人工）+ 状态徽标 + 待核实角标",
      "- AI 章节 contentEditable 富文本，白名单仅段落/列表/加粗，表格图片被剥离",
      "- 每章：按要求重写（200 字上限）/ 锁定本章 / 查看历史版本左右对比",
      "- 顶部：复核状态 + 未核实条目总数，未清空时提交复核禁用并显示剩余数量",
      "- 失败章节单独重试，第 7 章报价未审批显示占位，全页草稿水印",
      "- 19 个 vitest 用例覆盖 AC2/AC3/AC4；截图脚本覆盖 AC1 四态与两张交互证据"
    ].join("\n"),
    tree: newTree.sha,
    parents: [baseSha]
  });
  console.log(`已创建提交 ${commit.sha.slice(0, 8)}`);

  // 5) 更新 main
  await call("PATCH", `/repos/${owner}/${repo}/git/refs/heads/main`, { sha: commit.sha, force: true });
  console.log(`main 已更新到 ${commit.sha.slice(0, 8)}`);

  // 6) 匿名校验
  const anon = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/main?recursive=1`);
  const anonJson = await anon.json();
  const count = Array.isArray(anonJson.tree) ? anonJson.tree.length : 0;
  console.log(`匿名校验：HTTP ${anon.status}，tree ${count} 项`);
  if (anon.status !== 200 || count === 0) {
    throw new Error("匿名可访问校验失败");
  }
}

await main();
