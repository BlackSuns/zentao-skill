---
name: zentao
description: ZenTao (禅道) 企业私有化部署专属 CLI 与多模态自动化工具。用于查询和操作禅道 Bug、下载并视觉分析 Bug 截图/附件、任务(Task)、需求(Story)、待办(Todo)、产品(Product)、项目(Project)、执行(Execution)、构建(Build)、测试用例(Test Case)、文档库等所有资源，支持 Bug 解决率与解决数量统计。本地已配置好内网免密鉴权与经典 API 兼容层。当用户提及任何禅道操作时，必须强制且唯一使用此 skill 的 zentao 命令行工具，严禁编写临时 Python/curl 脚本或爬虫绕过。
homepage: https://github.com/BlackSuns/zentao-skill
metadata: {"openclaw":{"emoji":"🐞","install":[{"id":"node","kind":"node","package":"github:BlackSuns/zentao-skill","bins":["zentao"],"label":"Install zentao CLI (node)"}]}}
---

# zentao (ZenTao CLI - 企业私有化适配与多模态增强版)

用于操作企业私有化部署的禅道管理系统，底层已打通内网鉴权、经典 API 兼容层与 Bug 截图多模态直读能力。

## 核心执行原则（AI 必读）

- **唯一标准途径**：凡是查询、更新、统计禅道数据，**必须**直接使用本 skill 提供的 `zentao` CLI 命令。
- **严禁自行造轮子**：严禁尝试编写 Python 爬虫、curl 脚本或自建 HTTP 请求去直连禅道，本地 CLI 已处理好复杂的会话保持、Token 与企业老版本接口兼容。
- **优先结构化输出**：当需要提取数据、进行分析或后续多步自动化时，优先在命令后追加 `--json` 参数。
- **遇到样式/UI Bug 必须读图**：前端样式或界面缺陷 Bug 通常只包含截图，**排查前必须运行 `zentao bug images --id <id>` 或 `zentao bug get --id <id> --download-images` 下载截图，再使用多模态 `read` 工具查看本地图片**，切勿盲猜代码。
- **没有明确指派时优先使用搜索过滤噪音**：当未收到明确指派的具体 ID（如任务 ID、Bug ID、测试单 ID、用例 ID），仅有关键词、模块名或模糊需求标题时，**严禁盲目遍历全量列表（如 tasks list、bugs list 等大范围翻页遍历）**，必须**优先使用 `zentao search <words> [--type ...]` 进行全局全文检索**，通过相关度评分和类型过滤快速精准定位目标对象后再跟进，最大程度过滤噪音与无用数据。

## When to use this skill

Use this skill when the user asks anything about 禅道 / ZenTao, including:

- bugs: list, mine, stats, get, images, create, resolve, tostory, assign, comment, close, activate
- search: global full-text search across tasks, bugs, stories, test tasks, cases, docs, etc. to filter noise without explicit assignment
- bug images: download and inspect screenshots/attachments for UI bugs
 - tasks: list, get, create, edit, start, finish, pause, close (with estStarted, deadline, story, assignedTo me, and execution URL support)
- stories: list, get, create
- todos: list, get, create, finish, close
- products, programs, projects, executions
- plans, releases, builds
- test cases, test tasks, test suites
- test task execution: list a test task's cases, filter by result/keyword, record pass/fail/blocked
- docs and doc libraries
- users and departments
- issues and risks
- login, whoami, self-test, JSON export

Typical user asks include:

- “帮我查禅道 bug / task / story / todo”
- “搜索‘后端-导出报表-执行测试用例’”
- “搜一下禅道里关于‘导出报表’的任务”
- “看下这个 bug 的截图 / 下载 bug 图片”
- “把这个 bug 转成需求 / bug 转需求”
- “统计一下 bug 解决率” / “看看各产品的 bug 解决情况”
- “看一下产品、项目、执行、版本、计划、构建”
- “查测试单、测试用例、测试套件”
- “执行测试单 1521 里还没执行的用例” / “把这些用例点通过” / “转测前把测试单跑一遍”
- “在迭代 2049 里建一个任务，今天开始今天结束，挂需求 3816 指派给我” / “改一下任务的截止日期”
- “看文档库 / 文档 / 部门 / 用户”
- “查问题 / 风险”
- “帮我登录禅道” / “验证禅道连接”

## Installation

```bash
npx skills add BlackSuns/zentao-skill -y -g
npm i -g github:BlackSuns/zentao-skill
```

Fallbacks:

```bash
pnpm add -g github:BlackSuns/zentao-skill
# Or from a local clone:
git clone https://github.com/BlackSuns/zentao-skill.git && cd zentao-skill && npm link
```

`skills add` installs the skill definition; the CLI still needs to be available as `zentao` in PATH for normal usage. Do **not** install `@leeguoo/zentao-mcp` from npm — that upstream package is outdated and lacks the custom commands documented here.

## Updating

```bash
npm i -g github:BlackSuns/zentao-skill         # update CLI from GitHub
zentao self-update --check --json              # show current version and update instructions
npx skills add BlackSuns/zentao-skill -y -g    # refresh this skill (overwrites local SKILL.md edits)
```

`self-update` never logs in, never touches `~/.config/zentao`, and never publishes anything. By default it does not query the upstream `@leeguoo/zentao-mcp` npm package and instead prints the GitHub reinstall (or `git pull`) command. Do not use `zentao release` to update: that is the maintainer publish command. Never switch the user to the official zentao-cli without asking.

## Login

```bash
zentao login --zentao-url="https://zentao.example.com/zentao" --zentao-account="leo" --zentao-password="***"
zentao whoami
```

IMPORTANT: `--zentao-url` usually must include `/zentao`.

## Quick start

```bash
zentao login --zentao-url="https://zentao.example.com/zentao" --zentao-account="leo" --zentao-password="***"
zentao whoami
zentao self-test
```

## Capability map

Use the singular command for one record or a state-changing action, and the plural command for list queries.

```bash
zentao login
zentao whoami
zentao self-test
zentao search "后端-导出报表-执行测试用例" [--type task]
zentao products list
zentao programs list
zentao projects list
zentao projects builds --id 22
zentao executions list
zentao bugs list --product 6
zentao bugs mine --status active --include-details
zentao bugs stats --product-ids 1,2 --group-by product|person [--from DATE] [--to DATE]
zentao bug get|images|create|resolve|tostory|assign|comment|close|activate ...
zentao tasks list --execution 25
zentao task get|create|start|finish|pause|close ...
zentao stories list --product 3
zentao story get|create ...
zentao todos list|get|create|finish|close ...
zentao plans list|get ...
zentao releases list|get ...
zentao testcases list|get ...
zentao testtasks list|get ...
zentao testtask get|cases|case|run ...
zentao testsuites list|get ...
zentao docs libs|list|get ...
zentao users list
zentao departments list
zentao issues list|get ...
zentao risks list|get ...
```

## Auth and output rules

- All commands can read credentials from saved login config.
- Flags also work: `--zentao-url`, `--zentao-account`, `--zentao-password`
- Environment variables also work: `ZENTAO_URL`, `ZENTAO_ACCOUNT`, `ZENTAO_PASSWORD`
- Add `--json` when the caller wants raw machine-readable output.
- ZenTao URLs usually need the `/zentao` suffix.

## Search commands (全局全文检索)

```bash
# 全局全文检索（默认匹配全部类型，按相关度评分排序）
zentao search "后端-导出报表-执行测试用例"

# 限定对象类型过滤（task, bug, case, story, testtask, doc, project, execution, build, release, product, plan）
zentao search "导出报表" --type task
zentao search "用户管理" --type testtask
zentao search "下载标准包" --type case

# 指定返回数量上限（默认 20 条，自动翻页补齐）或指定页码
zentao search "elk" --limit 10
zentao search "运维监控" --page 2

# 结构化 JSON 输出
zentao search "导出报表" --type task --json
```

- **核心前提**：没有明确指派时优先使用搜索过滤噪音。当用户只提供了关键词、模块名或需求标题时，先搜索获取目标 `objectID` 和 `objectType`，再调用具体命令操作。

## Bug commands

```bash
zentao bugs list --product 6 [--status active|resolved|unclosed|all] [--assigned-to account] [--opened-by account] [--keyword text] [--page N] [--limit N] [--json]
zentao bugs mine [--scope assigned|opened|resolved|all] [--status active|resolved|closed|all] [--product <id>] [--summary] [--json]
zentao bug get --id 1329 [--download-images]
zentao bug images --id 1329 [--output-dir <path>]
zentao bug create --product 6 --title "bug title" [--severity 3] [--pri 2] [--type codeerror] [--steps "..."] [--assigned-to account] [--opened-build trunk]
zentao bug resolve --id 1329 --resolution fixed [--resolved-build trunk] [--assigned-to kelly] [--comment "..."]
zentao bug tostory --id 1329 [--title "..."] [--spec "..."] [--verify "..."] [--pri N] [--estimate N] [--category feature] [--grade N] [--reviewer a[,b]] [--assigned-to account|me] [--plan N] [--module N] [--json]
zentao bug assign --id 1329 --assigned-to rd-yitong [--comment "..."]
zentao bug close --id 1329 [--comment "..."]
zentao bug activate --id 1329 [--assigned-to account] [--comment "..."]
zentao bug comment --id 1329 --comment "已确认，等待修复"
```

Resolution values: `fixed`, `bydesign`, `duplicate`, `postponed`, `notrepro`, `willnotfix`, `tostory`, `external`

### Bug 转需求 (Bug → Story)

把激活状态的 Bug 转为研发需求，等价于网页 bug-view 页的「转研发需求」按钮：

```bash
# 默认：需求标题/描述继承 bug 的 title/steps，优先级继承 bug.pri，
# 评审人取该实例表单默认值，层级默认 SR。转换后 bug 自动关闭（resolution=tostory）。
zentao bug tostory --id 1329

# --id 也接受浏览器 URL
zentao bug tostory --id http://.../bug-view-1329.html

# 覆盖需求字段、指定评审人/指派
zentao bug tostory --id 1329 --title "新需求标题" --spec "<p>需求描述</p>" \
  --pri 1 --estimate 3 --reviewer kelly --assigned-to me --json
```

- 走经典 web 接口 `story-create-{product}-0-0-0-0-{bugID}.json`（REST v1 无此端点），自动保持会话。
- 服务端创建需求后自动把 bug 置为 `resolution=tostory`、`toStory={storyID}` 并关闭；需求侧 `source=bug`、`fromBug={bugID}`。
- **成功判据是回读**：命令回读 bug 的 `toStory` 与需求侧 `fromBug` 双向核对，信封成功但没真正转换会报「未生效」。
- 守卫：已转换（`toStory>0`）或非激活状态的 bug 直接拒绝，不会重复转换；非激活的请先 `zentao bug activate`。
- 注意区分：`bug resolve --resolution tostory` 只是把解决方案标记为「转为需求」，**不会创建需求**；要真正建需求并关联，用 `bug tostory`。
- 部分实例（如 ZenTao 21.5）REST `story get` 入口自身损坏，`story get` 已自动回退经典 `story-view-{id}.json`。

### Bug 截图与多模态读图 (Bug Images)

很多前端与业务 Bug 在重现步骤（steps）中只有截图。本工具支持自动鉴权并下载图片至本地：

```bash
# 下载 Bug 关联的所有截图与图片附件（默认保存在 .zentao-images/<bugId>/）
zentao bug images --id 40175

# 指定保存路径
zentao bug images --id 40175 --output-dir ./temp-bug-images

# 获取 Bug 详情的同时自动下载截图
zentao bug get --id 40175 --download-images

# 结合 read 工具查看图片（AI 常用工作流）
# 1. zentao bug images --id 40175
# 2. read({ path: ".zentao-images/40175/40175_img_1_file-read-124035.png" })
```

### Bug stats

```bash
# 按产品统计解决率
zentao bugs stats --product-ids 1,2 --group-by product

# 按人员统计解决率（按实际解决人 resolvedBy 分组）
zentao bugs stats --product-ids 1,2 --group-by person

# 按产品统计指定时间段内的解决数量
zentao bugs stats --product-ids 1,2 --group-by product --from 2026-01-01 --to 2026-04-09

# 按人员统计指定时间段内的解决数量
zentao bugs stats --product-ids 1,2 --group-by person --from 2026-03-01 --to 2026-03-31

# JSON 输出
zentao bugs stats --product-ids 1,2 --group-by product --json
```

- `--product-ids` 必填，逗号分隔
- `--group-by` 支持 `product` 或 `person`，默认 `product`
- 不指定 `--from`/`--to` 时输出解决率；指定时间段时输出该期间的解决数量
- 人员维度按 `resolvedBy`（实际解决人）分组

## Task commands

```bash
zentao tasks list --execution 2049                # --execution accepts ID or URL (execution-task-2049.html)
zentao task get --id 82091                        # --id accepts ID or URL (task-view-82091.html)
zentao task create --execution 2049 --name "完善接口文档" \
  [--est-started today|YYYY-MM-DD] [--deadline today|YYYY-MM-DD] \
  [--story 3816] [--assigned-to me|account] \
  [--pri 3] [--estimate 2] [--type devel] [--desc "..."]
zentao task edit --id 82091 [--name "..."] [--est-started YYYY-MM-DD|today] [--deadline YYYY-MM-DD|today] [--story 3816] [--assigned-to me] [--pri N] [--estimate N] [--desc "..."]
zentao task start --id 82091 [--consumed 2] [--left 6]
zentao task finish --id 82091 [--finished-date today|YYYY-MM-DD] [--consumed 2]
zentao task pause --id 82091
zentao task close --id 82091 [--comment "done"]
```

- `--execution` and `--id` accept numeric IDs or ZenTao browser URLs (e.g. `http://.../execution-task-2049.html` or `http://.../task-view-82091.html`).
- `--est-started` (alias `--begin`) and `--deadline` (alias `--end`) accept dates (`YYYY-MM-DD`) or keywords `today` / `今天` / `tomorrow` / `明天`.
- `--story` links the task to a story ID or URL. If an execution requires tasks to link to a story, pass `--story <id>`.
- `--assigned-to` accepts `me` or `指派给我` to automatically assign to the currently logged in account.

## Story commands

```bash
zentao stories list --product 3
zentao story get --id 1
zentao story create --product 3 --title "story title" [--spec "description"] [--pri 2] [--estimate 3] [--type story] [--assigned-to account]
```

## Todo commands

```bash
zentao todos list
zentao todos get --id 1
zentao todos create --name "todo name" [--type custom] [--date 2026-04-08] [--begin 09:00] [--end 10:00] [--pri 3] [--desc "..."] [--assigned-to account]
zentao todos finish --id 1
zentao todos close --id 1
```

## Product, program, project, and execution commands

```bash
zentao products list
zentao programs list
zentao projects list
zentao projects builds --id 22
zentao executions list
```

## Product plans and releases

```bash
zentao plans list --product 3
zentao plans get --id 1
zentao releases list --product 3
zentao releases get --id 1
```

## Testing commands

```bash
zentao testcases list --product 3
zentao testcases get --id 1
zentao testtasks list --keyword "用户管理" [--product 12] [--status doing] [--owner account]
zentao testtasks get --id 1
zentao testsuites list --product 3
zentao testsuites get --id 1
```

### Test task execution (测试单执行)

Select a test task by id, by its ZenTao page URL, or by name. A name that matches several test tasks returns the candidate list instead of guessing; pick one with `--id` or narrow with `--product`.

```bash
zentao testtask get --id 1521                     # summary: total / unrun / pass / fail / blocked
zentao testtask get --name "用户管理功能"
zentao testtask cases --id 1521 --result unrun    # cases still to execute (all pages are fetched)
zentao testtask cases --id 1521 --keyword "删除记录" --result unrun,fail
zentao testtask cases --id 1521 --pri 1,2 --json
zentao testtask case --run 43402 [--history]      # one case: title, precondition, steps, past results
zentao testtask run --run 43402 --result pass
zentao testtask run --run 43402,43403 --result pass
zentao testtask run --run 43402 --result fail --real "点击删除后列表仍显示该记录"
zentao testtask run --case 61604 --id 1521 --result blocked --real "依赖的审批接口 500"
```

- `run` is the execution id inside the test task (column `run`); `case` is the test case id. `run` commands accept either `--run` or `--case` plus the test task.
- `--result` filter values: `unrun`, `pass`, `fail`, `blocked`, `n/a`, `done` (executed with any result), `all`. Comma separate to combine.
- `--keyword` searches title, precondition, keywords and story title; space separated words must all match.
- In this ZenTao instance most cases have no steps: the title is the test step and `precondition` is the setup.
- `run` reads the case back after submitting and only reports `ok` when ZenTao recorded the new result. `fail` and `blocked` require `--real` with what actually happened.

Rules for AI agents executing a test task:

1. List the work with `zentao testtask cases --id <id> --result unrun --json` and execute cases one at a time.
2. Before recording a result, actually verify the behaviour (run the app, call the API, or inspect the code path). Never mark a case `pass` without having checked it.
3. Record `pass` only for verified behaviour. Use `fail` with `--real` describing the observed behaviour, or `blocked` with `--real` naming what prevented testing. If a case cannot be judged, leave it unrun and report it to the user.
4. Batch `--run a,b,c --result pass` only for cases that were each verified.
5. Finish with `zentao testtask get --id <id>` and report the summary plus any fail/blocked/unrun cases.

## Organization & docs

```bash
zentao users list
zentao departments list
zentao docs libs
zentao docs list --lib 50
zentao docs get --id 1
```

## Issues & risks

```bash
zentao issues list
zentao issues get --id 1
zentao risks list
zentao risks get --id 1
```

## JSON output

All commands support `--json` for full JSON payload:

```bash
zentao whoami --json
zentao bugs list --product 6 --json
zentao task get --id 388 --json
zentao users list --json
zentao issues get --id 1 --json
```

## Recommended execution pattern

When helping a user operationally, prefer this sequence:

1. Ensure CLI exists: `zentao --help`
2. Ensure auth exists: `zentao whoami`
3. If auth may be broken, run: `zentao self-test`
4. Use the narrowest command that answers the request.
5. If investigating a UI/visual bug, run: `zentao bug images --id <id>` and read the downloaded image.
6. Add `--json` when the caller needs structured output for follow-up automation.
