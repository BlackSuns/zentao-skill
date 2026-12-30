import {
  normalizeResult,
  normalizeError,
  toInt,
} from "./normalize.js";

export async function listStories(client, { product, page, limit }) {
  if (!product) throw new Error("product is required");

  const payload = await client.request({
    method: "GET",
    path: `/api.php/v1/products/${product}/stories`,
    query: {
      limit: toInt(limit, 20),
      page: toInt(page, 1),
    },
  });

  if (payload.error) return normalizeError(payload.error, payload);
  return normalizeResult(payload);
}

export async function getStory(client, { id }) {
  if (!id) throw new Error("id is required");

  try {
    const payload = await client.request({
      method: "GET",
      path: `/api.php/v1/stories/${id}`,
    });
    if (!payload.error) return normalizeResult(payload);
  } catch {
    // 部分实例（如 ZenTao 21.5）的 REST story 入口自身有致命错误
    // （api/v1/entries/story.php 对 null 赋 productName），任何需求都读不出来。
    // 回退到经典 web JSON 接口，保证 story get 在这些实例上仍然可用。
  }
  return getStoryClassic(client, { id });
}

// 经典 story-view-{id}.json：REST 入口损坏时的回读通道，
// 也是 bug 转需求后校验 fromBug 关联的唯一可靠途径。
export async function getStoryClassic(client, { id }) {
  const storyId = toInt(id, 0);
  if (!storyId) throw new Error("id is required");

  await client.ensureSessionCookies();
  const url = `${client.baseUrl}/story-view-${storyId}.json`;
  const res = await fetch(url, {
    headers: { Cookie: client.formatSessionCookies(), },
    redirect: "manual",
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return normalizeError(
      `Story #${storyId} 经典接口响应解析失败（HTTP ${res.status}）：${text.slice(0, 200)}`,
    );
  }

  // 经典 .json 信封可能是 {status,data:"<json string>"}、{data:{story}} 或直接对象。
  let data = json;
  if (typeof json?.data === "string") {
    try { data = JSON.parse(json.data); } catch { data = json; }
  } else if (json?.data && typeof json.data === "object") {
    data = json.data;
  }
  const story =
    data?.story ||
    (data?.id && data?.title ? data : null) ||
    json?.story ||
    (json?.id && json?.title ? json : null);
  if (!story) return normalizeError(`Story #${storyId} 不存在或无权访问。`, json);
  return normalizeResult(story);
}

export async function createStory(client, { product, title, spec, pri, estimate, type, assignedTo }) {
  if (!product) throw new Error("product is required");
  if (!title) throw new Error("title is required");

  const body = { product: Number(product), title };
  if (spec) body.spec = spec;
  if (pri) body.pri = Number(pri);
  if (estimate) body.estimate = Number(estimate);
  if (type) body.type = type;
  if (assignedTo) body.assignedTo = assignedTo;

  const payload = await client.request({
    method: "POST",
    path: `/api.php/v1/products/${product}/stories`,
    body,
  });

  if (payload.error) return normalizeError(payload.error, payload);
  return normalizeResult(payload);
}
