import { normalizeResult, normalizeError, toInt, parseBugRef } from "./normalize.js";
import { getBug } from "./bugs.js";
import { getStoryClassic } from "./stories.js";

// 禅道网页版「转研发需求」的真实流程（在 ZenTao 21.5 实例上实测核对）：
//   bug-view 页的 #toStory 按钮 → story-create-{product}-0-0-0-0-{bugID}.html
//   表单 POST 到同一 URL（bugID 是第 6 个路径参数），服务端创建需求后
//   自动把 bug 置为 resolution=tostory、toStory={storyID} 并关闭。
// REST v1 没有对应端点，所以这里复用经典 web 接口 + 会话 cookie，
// 并沿用本仓库「改状态必须回读」的约定：成功与否以 bug.toStory 为准。

function decodeHtmlEntities(text) {
  return String(text)
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

// 表单里的 zui picker 配置是 HTML 实体转义的 JSON，带 name/items/defaultValue。
export function extractPickerConfigs(html) {
  const configs = {};
  for (const m of String(html).matchAll(/zui-create-picker="([^"]*)"/g)) {
    try {
      const cfg = JSON.parse(decodeHtmlEntities(m[1]));
      if (cfg && cfg.name) configs[String(cfg.name).replace(/\[\]$/, "")] = cfg;
    } catch {
      // 个别 picker 配置损坏时跳过，不影响其余字段。
    }
  }
  return configs;
}

// defaultValue 可能是选项文本（如 grade 的 "SR"）而不是值（"1"），映射回值。
export function pickerDefaultValue(cfg) {
  if (!cfg) return "";
  const raw = cfg.defaultValue;
  if (raw === undefined || raw === null || raw === "") return "";
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  return String(raw)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((v) => {
      if (items.some((it) => String(it.value) === v)) return v;
      const byText = items.find((it) => String(it.text) === v);
      return byText ? String(byText.value) : v;
    })
    .join(",");
}

function extractUid(html) {
  const m = String(html).match(/name="uid"[^>]*value="([^"]*)"/);
  return m ? m[1] : "";
}

// bug.steps 里的图片是绝对地址；网页编辑器提交时会改成站点相对路径，照做。
function toSiteRelative(markup, baseUrl) {
  if (!markup) return "";
  try {
    const prefix = new URL(baseUrl).pathname.replace(/\/+$/, "");
    return String(markup).split(baseUrl).join(prefix);
  } catch {
    return String(markup);
  }
}

function resolveAccount(value, client) {
  const text = String(value || "").trim();
  if (text === "me" || text === "指派给我") return client.account || "";
  return text;
}

export async function bugToStory(client, {
  id,
  title,
  spec,
  verify,
  pri,
  estimate,
  category,
  grade,
  reviewer,
  assignedTo,
  plan,
  module,
} = {}) {
  const bugId = parseBugRef(id);
  if (!bugId || !Number.isSafeInteger(bugId) || bugId <= 0) {
    throw new Error(`Invalid bug id: ${id}`);
  }

  const bugRes = await getBug(client, { id: bugId });
  if (bugRes.status !== 1) {
    return normalizeError(`无法读取 bug #${bugId}：${bugRes.msg}`, bugRes.result);
  }
  const bug = bugRes.result || {};
  const productId = toInt(bug.product, 0);
  if (!productId) return normalizeError(`Bug #${bugId} 没有所属产品，无法转需求。`, bug);

  const existing = toInt(bug.toStory, 0);
  if (existing > 0) {
    return normalizeError(`Bug #${bugId} 已经转为需求 #${existing}，不能重复转换。`, bug);
  }
  if (String(bug.status || "").toLowerCase() !== "active") {
    return normalizeError(
      `Bug #${bugId} 当前状态为 "${bug.status || "(空)"}"，只有激活状态的 bug 才能转需求；` +
        `已解决/已关闭的请先 zentao bug activate --id ${bugId}。`,
      bug,
    );
  }

  const finalTitle = String(title || bug.title || "").trim();
  if (!finalTitle) return normalizeError("缺少需求标题（--title），且 bug 本身没有标题。", bug);

  await client.ensureSessionCookies();

  // 先 GET 表单：拿到该实例的 grade/reviewer 默认值和 uid，并确认有创建权限。
  const formPath = `story-create-${productId}-0-0-0-0-${bugId}`;
  const formUrl = `${client.baseUrl}/${formPath}.html`;
  const formRes = await fetch(formUrl, {
    headers: { Cookie: client.formatSessionCookies(), },
    redirect: "manual",
  });
  const formHtml = await formRes.text();
  if (!/id="form-story-create"/.test(formHtml) && !/name="title"/.test(formHtml)) {
    return normalizeError(
      `无法打开转需求表单（HTTP ${formRes.status}）：会话可能失效，或当前账号没有产品 #${productId} 创建需求的权限。`,
      { url: formUrl },
    );
  }

  const pickers = extractPickerConfigs(formHtml);
  const gradeDefault = toInt(pickerDefaultValue(pickers.grade), 0) || 1;
  const reviewerDefault = pickerDefaultValue(pickers.reviewer);
  const uid = extractUid(formHtml);

  const reviewers = String(reviewer || reviewerDefault || client.account || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!reviewers.length) {
    return normalizeError("缺少评审人：请用 --reviewer <account> 指定（该实例创建需求必须指定评审人）。", bug);
  }

  const params = new URLSearchParams();
  params.set("product", String(productId));
  params.set("title", finalTitle);
  params.set(
    "spec",
    spec !== undefined && spec !== null ? String(spec) : toSiteRelative(bug.steps, client.baseUrl),
  );
  params.set("verify", verify ? String(verify) : "");
  params.set("pri", String(toInt(pri, 0) || toInt(bug.pri, 0) || 2));
  params.set("estimate", estimate !== undefined && estimate !== null && estimate !== "" ? String(estimate) : "");
  params.set("category", category || "feature");
  // 来源：带 bugID 打开表单时该 picker 默认就是 "bug"，照实提交（与网页一致）。
  params.set("source", pickerDefaultValue(pickers.source));
  params.set("grade", String(toInt(grade, 0) || gradeDefault));
  params.set("assignedTo", resolveAccount(assignedTo, client));
  params.set("plan", String(toInt(plan, 0)));
  params.set("module", String(toInt(module, toInt(bug.module, 0))));
  params.set("type", "story");
  params.set("status", "active");
  params.set("needNotReview", "0");
  params.set("fileList", "[]");
  params.set("project", "");
  params.set("keywords", bug.keywords || "");
  if (uid) params.set("uid", uid);
  for (const r of reviewers) params.append("reviewer[]", r);

  const postUrl = `${client.baseUrl}/${formPath}.json`;
  const res = await fetch(postUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Referer: `${client.baseUrl}/bug-view-${bugId}.html`,
      Cookie: client.formatSessionCookies(),
    },
    body: params.toString(),
    redirect: "manual",
  });
  const text = await res.text();

  let json = null;
  try { json = JSON.parse(text); } catch { /* HTML / 脚本响应，交给回读判定 */ }
  if (json && (json.result === "fail" || json.status === "fail")) {
    const msg = typeof json.message === "string" ? json.message : JSON.stringify(json.message ?? json.error ?? json);
    return normalizeError(`转需求失败：${msg}`, json);
  }

  // 回读 bug：toStory 关联是唯一的成功判据（信封成功 ≠ 真的转了）。
  const readBack = await getBug(client, { id: bugId });
  if (readBack.status !== 1) {
    return normalizeError(
      `转需求无法确认：回读 bug #${bugId} 失败（${readBack.msg || "unknown error"}）`,
      readBack.result,
    );
  }
  const after = readBack.result || {};
  const storyId = toInt(after.toStory, 0);
  if (!storyId) {
    const serverMsg = json
      ? (json.message ?? json.error ?? json.msg ?? json)
      : text.slice(0, 200);
    return normalizeError(
      `转需求未生效：bug #${bugId} 的 toStory 仍为 0（status=${after.status || "(空)"}，` +
        `resolution=${after.resolution || "(空)"}）。服务器响应：` +
        (typeof serverMsg === "string" ? serverMsg : JSON.stringify(serverMsg)),
      after,
    );
  }
  if (String(after.resolution || "") !== "tostory") {
    return normalizeError(
      `转需求只建了需求：bug #${bugId} 已关联需求 #${storyId}，但 resolution 是 ` +
        `"${after.resolution || "(空)"}"，期望 "tostory"。`,
      after,
    );
  }

  // 回读需求侧 fromBug（走经典接口：部分实例 REST story 入口损坏）。
  let story = null;
  const storyRes = await getStoryClassic(client, { id: storyId });
  if (storyRes.status === 1) story = storyRes.result;
  if (story && toInt(story.fromBug, 0) !== bugId) {
    return normalizeError(
      `转需求校验不一致：需求 #${storyId} 的 fromBug 是 ${story.fromBug ?? "(空)"}，期望 ${bugId}。`,
      { bug: after, story },
    );
  }

  const project = toInt(after.project, 0);
  const storyUrl = `${client.baseUrl}/${project ? `projectstory-view-${storyId}-${project}` : `story-view-${storyId}`}.html`;
  return normalizeResult({
    bugId,
    storyId,
    storyTitle: story?.title || after.toStoryTitle || finalTitle,
    bugStatus: after.status,
    resolution: after.resolution,
    storyStatus: story?.status || "",
    storyUrl,
    bugUrl: `${client.baseUrl}/bug-view-${bugId}.html`,
  });
}
