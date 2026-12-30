import assert from "node:assert/strict";
import test from "node:test";

import { ZentaoClient } from "../src/zentao/client.js";
import { parseBugRef } from "../src/zentao/normalize.js";
import { getStory, getStoryClassic } from "../src/zentao/stories.js";
import { bugToStory, extractPickerConfigs, pickerDefaultValue } from "../src/zentao/tostory.js";
import { runBug } from "../src/commands/bug.js";

const site = "https://zentao.example.com/zentao";
const BUG_ID = 1001;
const STORY_ID = 2001;
const PRODUCT = 6;
const PROJECT = 22;
const ACCOUNT = "alice";

const activeBug = {
  id: BUG_ID,
  product: PRODUCT,
  project: PROJECT,
  execution: 25,
  module: 0,
  title: "示例缺陷标题",
  keywords: "",
  pri: 2,
  severity: 2,
  status: "active",
  resolution: "",
  toStory: 0,
  steps: `<p>[步骤]<img src="${site}/file-read-123.png" alt="x" /></p><p>[结果]</p><p>[期望]</p>`,
};
const convertedBug = {
  ...activeBug,
  status: "closed",
  resolution: "tostory",
  toStory: STORY_ID,
  toStoryTitle: activeBug.title,
};
const story = {
  id: STORY_ID,
  title: activeBug.title,
  status: "active",
  stage: "projected",
  product: PRODUCT,
  grade: 1,
  pri: 2,
  category: "feature",
  source: "bug",
  fromBug: BUG_ID,
  spec: '<p>[步骤]<img src="/zentao/file-read-123.png" alt="x" /></p><p>[结果]</p><p>[期望]</p>',
};

function pickerAttr(cfg) {
  return `zui-create-picker="${JSON.stringify(cfg).replaceAll('"', "&quot;")}"`;
}

const reviewerPicker = { name: "reviewer[]", multiple: true, items: [{ text: "Bob", value: "bob" }, { text: "Alice", value: ACCOUNT }], defaultValue: "bob" };
const formHtml = `<html><body>
<form id="form-story-create" action="${site}/story-create-${PRODUCT}-0-0-0-0-${BUG_ID}.html" method="post">
<div data-name="grade"><div ${pickerAttr({ name: "grade", required: true, disabled: true, items: [{ text: "SR", value: "1" }, { text: "子", value: "2" }], defaultValue: "SR" })}></div></div>
<div data-name="reviewer"><div ${pickerAttr(reviewerPicker)}></div></div>
<div data-name="source"><div ${pickerAttr({ name: "source", required: false, items: [{ text: "", value: "" }, { text: "Bug", value: "bug" }], defaultValue: "bug" })}></div></div>
<input name="title" value="${activeBug.title}" />
<input type="hidden" name="uid" value="uid123" />
<input type="hidden" name="needNotReview" value="0" />
</form></body></html>`;

function fixture(t, opts = {}) {
  const client = new ZentaoClient({ baseUrl: site, account: ACCOUNT, password: "pw" });
  const state = { bug: { ...activeBug }, posts: 0, writes: [], bugGets: 0 };
  t.mock.method(globalThis, "fetch", async (address, options = {}) => {
    const url = String(address);
    const method = options.method || "GET";
    if (url.endsWith("/api.php/v1/tokens")) return Response.json({ token: "t_mock" });
    if (url === `${site}/user-login.html`) {
      return new Response("", { headers: { "set-cookie": "zentaosid=mocksid; Path=/" } });
    }
    if (url === `${site}/api.php/v1/bugs/${BUG_ID}` && method === "GET") {
      state.bugGets += 1;
      return Response.json(state.bug);
    }
    if (url === `${site}/story-create-${PRODUCT}-0-0-0-0-${BUG_ID}.html`) {
      return new Response(opts.formHtml ?? formHtml);
    }
    if (url === `${site}/story-create-${PRODUCT}-0-0-0-0-${BUG_ID}.json` && method === "POST") {
      state.posts += 1;
      state.writes.push({ url, body: options.body, headers: options.headers });
      if (opts.onPost) return opts.onPost(state);
      state.bug = { ...convertedBug };
      return Response.json({ result: "success", storyID: STORY_ID });
    }
    if (url === `${site}/story-view-${STORY_ID}.json`) {
      return Response.json(opts.storyResponse ?? { story });
    }
    if (url === `${site}/api.php/v1/stories/${STORY_ID}` && method === "GET") {
      return opts.restStoryResponse ?? new Response("<br /><b>Fatal error</b>: null in story.php:40");
    }
    return new Response(JSON.stringify({ error: `unexpected ${url}` }), { status: 404 });
  });
  return { client, state };
}

function bodyOf(write) {
  return Object.fromEntries(new URLSearchParams(write.body));
}
function reviewersOf(write) {
  return new URLSearchParams(write.body).getAll("reviewer[]");
}

test("parseBugRef accepts IDs, #IDs and ZenTao URLs", () => {
  assert.equal(parseBugRef("1001"), BUG_ID);
  assert.equal(parseBugRef(1001), BUG_ID);
  assert.equal(parseBugRef("#1001"), BUG_ID);
  assert.equal(parseBugRef(`${site}/bug-view-1001.html`), BUG_ID);
  assert.equal(parseBugRef(`/zentao/bug-view-1001.html`), BUG_ID);
  assert.equal(parseBugRef("bug-1001"), BUG_ID);
  assert.equal(parseBugRef("index.php?m=bug&f=view&bugID=1001"), BUG_ID);
  assert.equal(parseBugRef("invalid"), null);
  assert.equal(parseBugRef(""), null);
  assert.equal(parseBugRef(true), null);
});

test("picker defaults: grade text maps to value, reviewer account passes through", () => {
  const cfgs = extractPickerConfigs(formHtml);
  assert.equal(pickerDefaultValue(cfgs.grade), "1");
  assert.equal(pickerDefaultValue(cfgs.reviewer), "bob");
  assert.equal(pickerDefaultValue(cfgs.source), "bug");
  assert.equal(pickerDefaultValue(cfgs.missing), "");
  assert.equal(pickerDefaultValue({ defaultValue: "a,b", items: [{ text: "A", value: "a" }, { text: "B", value: "b" }] }), "a,b");
  assert.equal(pickerDefaultValue({ defaultValue: "" }), "");
});

test("success: replicates the web form, links bug and story, verifies by read-back", async t => {
  const { client, state } = fixture(t);
  const result = await bugToStory(client, { id: BUG_ID });
  assert.equal(result.status, 1);
  assert.deepEqual(result.result, {
    bugId: BUG_ID,
    storyId: STORY_ID,
    storyTitle: activeBug.title,
    bugStatus: "closed",
    resolution: "tostory",
    storyStatus: "active",
    storyUrl: `${site}/projectstory-view-${STORY_ID}-${PROJECT}.html`,
    bugUrl: `${site}/bug-view-${BUG_ID}.html`,
  });
  assert.equal(state.posts, 1);
  const write = state.writes[0];
  assert.equal(write.url, `${site}/story-create-${PRODUCT}-0-0-0-0-${BUG_ID}.json`);
  const body = bodyOf(write);
  assert.equal(body.product, String(PRODUCT));
  assert.equal(body.title, activeBug.title);
  assert.equal(body.spec, '<p>[步骤]<img src="/zentao/file-read-123.png" alt="x" /></p><p>[结果]</p><p>[期望]</p>');
  assert.equal(body.pri, "2");
  assert.equal(body.grade, "1");
  assert.equal(body.category, "feature");
  assert.equal(body.source, "bug");
  assert.equal(body.type, "story");
  assert.equal(body.status, "active");
  assert.equal(body.needNotReview, "0");
  assert.equal(body.fileList, "[]");
  assert.equal(body.uid, "uid123");
  assert.equal(body.module, "0");
  assert.equal(body.plan, "0");
  assert.equal(body.assignedTo, "");
  assert.deepEqual(reviewersOf(write), ["bob"]);
  assert.equal(write.headers["Content-Type"], "application/x-www-form-urlencoded");
  assert.ok(write.headers.Cookie.includes("zentaosid=mocksid"));
  assert.equal(state.bugGets, 2); // pre-check + read-back
});

test("accepts a bug-view URL as --id", async t => {
  const { client, state } = fixture(t);
  const result = await bugToStory(client, { id: `${site}/bug-view-${BUG_ID}.html` });
  assert.equal(result.status, 1);
  assert.equal(result.result.bugId, BUG_ID);
  assert.equal(state.posts, 1);
});

test("overrides: title/spec/verify/pri/estimate/category/grade/reviewer/assignedTo me/plan/module", async t => {
  const { client, state } = fixture(t);
  const result = await bugToStory(client, {
    id: BUG_ID,
    title: "自定义需求标题",
    spec: "<p>自定义描述</p>",
    verify: "验收标准",
    pri: 1,
    estimate: 5,
    category: "interface",
    grade: 2,
    reviewer: "alice,admin",
    assignedTo: "me",
    plan: 7,
    module: 9,
  });
  assert.equal(result.status, 1);
  const body = bodyOf(state.writes[0]);
  assert.equal(body.title, "自定义需求标题");
  assert.equal(body.spec, "<p>自定义描述</p>");
  assert.equal(body.verify, "验收标准");
  assert.equal(body.pri, "1");
  assert.equal(body.estimate, "5");
  assert.equal(body.category, "interface");
  assert.equal(body.grade, "2");
  assert.equal(body.assignedTo, ACCOUNT);
  assert.equal(body.plan, "7");
  assert.equal(body.module, "9");
  assert.deepEqual(reviewersOf(state.writes[0]), ["alice", "admin"]);
});

test("reviewer falls back to current account when the form has no default", async t => {
  const noDefault = formHtml.replace(
    pickerAttr(reviewerPicker),
    pickerAttr({ name: "reviewer[]", multiple: true, items: [{ text: "Alice", value: ACCOUNT }], defaultValue: "" }),
  );
  const { client, state } = fixture(t, { formHtml: noDefault });
  const result = await bugToStory(client, { id: BUG_ID });
  assert.equal(result.status, 1);
  assert.deepEqual(reviewersOf(state.writes[0]), [ACCOUNT]);
});

test("already converted: refuses without posting", async t => {
  const { client, state } = fixture(t);
  state.bug = { ...convertedBug };
  const result = await bugToStory(client, { id: BUG_ID });
  assert.equal(result.status, 0);
  assert.match(result.msg, /已经转为需求 #2001/);
  assert.equal(state.posts, 0);
});

for (const status of ["resolved", "closed"]) {
  test(`${status} bug: refuses without posting`, async t => {
    const { client, state } = fixture(t);
    state.bug = { ...activeBug, status };
    const result = await bugToStory(client, { id: BUG_ID });
    assert.equal(result.status, 0);
    assert.match(result.msg, /只有激活状态/);
    assert.equal(state.posts, 0);
  });
}

test("server validation failure is surfaced", async t => {
  const { client, state } = fixture(t, {
    onPost: () => Response.json({ result: "fail", message: { title: ["『研发需求名称』不能为空。"] } }),
  });
  const result = await bugToStory(client, { id: BUG_ID });
  assert.equal(result.status, 0);
  assert.match(result.msg, /转需求失败/);
  assert.match(result.msg, /研发需求名称/);
  assert.equal(state.posts, 1);
});

test("success envelope but no linkage: reported as not effective", async t => {
  const { client } = fixture(t, { onPost: () => Response.json({ result: "success" }) });
  const result = await bugToStory(client, { id: BUG_ID });
  assert.equal(result.status, 0);
  assert.match(result.msg, /转需求未生效/);
});

test("linkage present but resolution wrong: reported", async t => {
  const { client } = fixture(t, {
    onPost: (state) => { state.bug = { ...convertedBug, resolution: "" }; return Response.json({ result: "success" }); },
  });
  const result = await bugToStory(client, { id: BUG_ID });
  assert.equal(result.status, 0);
  assert.match(result.msg, /resolution/);
});

test("story fromBug mismatch: reported", async t => {
  const { client } = fixture(t, { storyResponse: { story: { ...story, fromBug: 999 } } });
  const result = await bugToStory(client, { id: BUG_ID });
  assert.equal(result.status, 0);
  assert.match(result.msg, /fromBug/);
});

test("form page denied: refuses before posting", async t => {
  const { client, state } = fixture(t, { formHtml: "<html><body>login</body></html>" });
  const result = await bugToStory(client, { id: BUG_ID });
  assert.equal(result.status, 0);
  assert.match(result.msg, /无法打开转需求表单/);
  assert.equal(state.posts, 0);
});

test("invalid id throws", async t => {
  const { client } = fixture(t);
  await assert.rejects(bugToStory(client, { id: "abc" }), /Invalid bug id/);
  await assert.rejects(bugToStory(client, { id: Number.MAX_SAFE_INTEGER + 1 }), /Invalid bug id/);
  await assert.rejects(bugToStory(client, { id: 0 }), /Invalid bug id/);
});

test("getStory falls back to classic JSON when the REST entry is broken", async t => {
  const { client } = fixture(t);
  const result = await getStory(client, { id: STORY_ID });
  assert.equal(result.status, 1);
  assert.equal(result.result.id, STORY_ID);
  assert.equal(result.result.fromBug, BUG_ID);
});

test("getStoryClassic handles envelope variants", async t => {
  const variants = [
    { story },
    { data: JSON.stringify({ story }) },
    { data: { story } },
    { data: JSON.stringify(story) },
    story,
  ];
  for (const v of variants) {
    const { client } = fixture(t, { storyResponse: v });
    const result = await getStoryClassic(client, { id: STORY_ID });
    assert.equal(result.status, 1, JSON.stringify(v).slice(0, 80));
    assert.equal(result.result.id, STORY_ID);
  }
});

test("CLI: bug tostory --json prints the verified result", async t => {
  const { state } = fixture(t);
  const out = [];
  t.mock.method(process.stdout, "write", (chunk) => { out.push(String(chunk)); return true; });
  await runBug({
    argv: ["tostory", "--id", String(BUG_ID), "--json"],
    env: { ZENTAO_URL: site, ZENTAO_ACCOUNT: ACCOUNT, ZENTAO_PASSWORD: "pw" },
  });
  const printed = JSON.parse(out.join(""));
  assert.equal(printed.status, 1);
  assert.equal(printed.result.storyId, STORY_ID);
  assert.equal(state.posts, 1);
});

test("CLI: bug tostory without --id fails", async t => {
  fixture(t);
  await assert.rejects(
    runBug({ argv: ["tostory"], env: { ZENTAO_URL: site, ZENTAO_ACCOUNT: "x", ZENTAO_PASSWORD: "y" } }),
    /Missing --id/,
  );
});
