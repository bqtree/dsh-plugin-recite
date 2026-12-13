# Recite · 默写练习

把文章放进 DeepSeek Harness，按记忆曲线到点提醒你默写；你凭记忆写出来，它给出拟合度、漏掉的分句、逐字对照和下次复习时间。

![Recite 面板与拟合度报告](docs/preview.svg)

> 侧栏底部一行 **默写**（跟随界面语言，英文下是 **Recite**），点开就是完整的默写工作台。数据只存本机，不联网、不收集。

## 目录

- [界面导览](#界面导览)
- [亮点功能](#亮点功能)
- [一次完整的默写](#一次完整的默写)
- [安装](#安装)
- [打分与调度](#打分与调度)
- [八种语言与深浅色](#八种语言与深浅色)
- [智能体工具](#智能体工具)
- [数据在哪里](#数据在哪里)
- [开发与测试](#开发与测试)
- [限制](#限制)
- [English](#english)
- [License](#license)

## 界面导览

面板是一个原生 DSH 页面（`sidebar.panellist` + `main`），四个标签页，练习和报告是「今日」里的步骤：

### 今日

- 三个数字：**待复习**、**今日已默写**、**平均拟合度**（跳过「熟记」的不算进平均）。
- **现在该默写**：按逾期时间排序，每行显示标题、档位、字数、上次得分和到期胶囊，右侧「开始默写」。
- **接下来 7 天**：未来到期时间一览，可提前默写。
- 列表上限 50 条到期 + 30 条未来，多余的在底部提示。

### 默写

- 整屏写作区，右上角实时计时（`用时 mm:ss`）。
- 输入框里给前 12 个非空字符作提示（中文就取原文，英文保留词间空格），不足 12 字只显示「你的默写…」。
- 底部：`放弃`、`我已熟记`、`提交检查`；`我已熟记` 会先在行内问一次，再跳过一次检查、直接升档。
- 「熟记」记录为跳过，不计入平均拟合度，但会计入「今日已默写」。

### 报告

- **拟合度 0–100** 大数字 + 档位评语（过目成诵 / 非常扎实 / 基本掌握 / 及格线 / 记忆模糊 / 几乎没记住）。
- **四条维度条**：字符拟合、用词贴合、句子召回、分句覆盖，80% 以上绿、50% 以下红。
- **下次复习**：时间 + 档位变化（升档 / 留档 / 降档 / 回第 1 档）。
- **没写出来的分句**：逐条列出并给出相似度。
- **逐字对照**：双栏 diff，红色是漏掉或写错，绿色是你多写的。
- 底部可 `再默写一次` 或 `返回今日`。

### 文章库

- 搜索标题 / 正文 / 标签，`＋ 新增文章` 行内展开表单（标题、正文、标签）。
- 每行：标题、档位 · 字数 · 上次得分、到期胶囊、`默写` / `编辑` / `删除`。
- 删除为行内二次确认，不弹系统对话框。
- 超过 200 条时只渲染前 200 条并提示用搜索缩小范围。

### 记录

最近 60 次默写：时间、文章、拟合度（跳过的显示「熟记」）、用时、档位变化（`2 → 3`）。

### 设置

- **复习间隔（天）**：逗号分隔，默认 `1, 2, 4, 7, 15, 30, 60, 120`。
- **标点与空格也算差异**：严格模式，默认关闭。
- **侧栏数字提醒**：关闭后侧栏只显示红点与「默写」，不显示数量。
- **数据文件**：展示当前 `state.json` 路径。
- 保存失败会在页面内报错，不再用系统弹窗。

### 侧栏

- 底部一行（中文「默写」、英文 `Recite`、日文「暗唱」等，随界面语言切换），有到期文章时带红点；侧栏展开时标题直接变成 `默写 · 3`，数字随操作即时刷新，另外每 60 秒兜底刷新一次。

## 亮点功能

- **记忆曲线档位**：默认 1 / 2 / 4 / 7 / 15 / 30 / 60 / 120 天，可自定义；分数决定升档、留档还是降档。
- **四维拟合度**：字符 F1（40%）、词 F1（22%）、句子召回（18%）、分句覆盖（20%），中文按 `Intl.Segmenter` 分词，标点空格默认忽略。
- **逐字对照**：Hirschberg 线性空间 LCS，双栏红绿高亮，长文自动降级不卡界面。
- **漏写分句点名**：按 `，、：；。！？` 切分，逐条给出相似度。
- **熟记跳过**：背得滚瓜烂熟时不必假装默写，点一下直接升档。
- **原生深色主题**：全部用宿主 `--dsw-alias-*` 变量；主按钮用 `brand-primary` 填充 + `bg-base` 文字，浅色黑底白字、深色白底黑字，不出现白字白底。
- **八种语言**：跟随 DSH 语言设置即时切换，未收录的语言回退英文。
- **智能体协作**：模型可以加文章、查到期、给一段默写打分，全部走同一套本地 API。
- **零依赖、纯本地**：没有网络请求，状态在 `$DSH_HOME/recite/state.json`。

## 一次完整的默写

1. 侧栏点 **默写**（英文界面为 Recite），今日页看到到期文章，点 **开始默写**。
2. 凭记忆把全文写进输入框（标点和空格默认不计差异）。
3. 点 **提交检查**，看拟合度和漏写分句；展开逐字对照找错。
4. 按提示的下次复习时间回来，重复即可；分数 ≥90 会升一档，间隔拉长。

## 安装

```sh
dsh plugin add dsh-plugin-recite
```

或在 Web UI：**插件 → 添加插件 → 本地目录**，选中本仓库。
开发时也可以直接用 `plugin_manager` 的 `install_bundle` 指向这个目录。

要求：DSH `^0.3.0-rc.1`，Node `>=22.19`。

## 打分与调度

| 维度 | 权重 | 算法 |
| --- | --- | --- |
| 字符拟合 | 40% | 去空白后的字符 LCS F1 |
| 用词贴合 | 22% | `Intl.Segmenter` 分词后的词 LCS F1 |
| 句子召回 | 18% | 句级 bigram Dice，≥0.65 记为召回 |
| 分句覆盖 | 20% | 按 `，、：；。！？` 切分，覆盖率 ≥0.70 记为覆盖 |

档位规则：

| 拟合度 | 结果 |
| --- | --- |
| ≥ 90 | 升一档，按下一档间隔安排 |
| 70–89 | 留在当前档 |
| 50–69 | 退一档，间隔减半 |
| < 50 | 回到第 1 档，6 小时后再来 |

## 八种语言与深浅色

- 界面语言跟随 DSH 的 **设置 → 语言**，支持：简体中文、English、日本語、Deutsch、Español、Français、Português、Русский；切换后页面立即刷新文案，侧栏标签同步。
- 侧栏行名与页头标题也一起翻译：中文「默写」、英文 `Recite`、日文「暗唱」、德文「Wiederholung」、法文「Rappel」、西文「Repaso」、葡文「Revisão」、俄文「Повторение」。
- 没有对应词条的语言回退英文；地区变体（如 `pt-BR`、`zh-CN`）按主语言匹配。
- 主题只消费宿主 token，浅色 / 深色 / 自定义主题都跟着变；主按钮文字取 `--dsw-alias-bg-base`，深色下自动变深色字。
- 原生输入框、滚动条跟随 `:root{color-scheme}`，不用额外开关。

## 智能体工具

| 工具 | 用途 |
| --- | --- |
| `recite_add` | 新增文章（`title`、`content`，可选 `tags`），并安排第一次复习。 |
| `recite_list` | 列出文章，支持 `query` 搜索和 `dueOnly`。 |
| `recite_due` | 现在到期的文章，最逾期的在前。 |
| `recite_check` | 给一段默写打分（`article`、`text`，可选 `durationSec`），改档并写入记录。 |
| `recite_remove` | 删除文章，历史记录保留。 |

## 数据在哪里

- 默认 `$DSH_HOME/recite/state.json`（DSH 桌面端通常是 `~/.dsh/recite/state.json`）。
- 文件里只有文章、复习记录和设置；写入串行化，先写临时文件再替换。
- 记录最多保留 800 条，超出后丢最旧的。

## 开发与测试

```sh
npm install
npm test
```

38 个测试覆盖：引擎打分与调度、HTTP API、jsdom 里的真实 React 页面、八语言词条对齐与实时切换、长标题排版、800 篇压力场景。

```sh
node --check index.js client.js lib/*.js
```

目录结构：

```text
index.js          Host 端：工具、HTTP 路由、状态注入
client.js         Client 端：侧栏图标 + 四个标签页 + 八语言词条
lib/engine.js     相似度与调度（纯函数）
lib/store.js      JSON 状态、归一化、统计
lib/api.js        HTTP API：请求 → 响应，路由和测试共用
test/             引擎 / API / jsdom UI 测试
locale/           Plugin Manager 的 8 语言元数据
docs/             详情页与预览图
```

## 限制

- 标题最长 200 字，标签最多 12 个，正文按字符计入统计。
- 中文分词依赖 Node/Chromium 自带的 ICU 数据；其他语言按空格分词，精度略低。
- 列表只渲染前 50 条到期 / 30 条未来 / 200 条文章，其余用提示汇总。
- 约 2 万字以上仍能打分，但会关闭 diff、改用近似 LCS；5 万字约 3 秒。
- 提醒只存在于侧栏红点和面板内，DSH 关闭时不发系统通知。

## English

**Recite** is a recall trainer for DeepSeek Harness. Keep a personal library of texts, practise recall when the Ebbinghaus ladder says a text is due, and read a fit report with the clauses you missed and the next review date.

- Native DSH page (sidebar row + central panel) with Today / Library / History / Settings tabs.
- Four-dimension fit score (character 40%, word 22%, sentence 18%, clause 20%) plus a character-level diff.
- Ladder: `1 / 2 / 4 / 7 / 15 / 30 / 60 / 120` days, editable; ≥90 up a rung, 70–89 stay, 50–69 step back, <50 restart in 6 hours.
- “I know it” records a skip and moves up without a check.
- Light and dark themes from host tokens; eight UI languages (zh, en, ja, de, es, fr, pt, ru) that follow the DSH locale setting.
- Local-only state in `$DSH_HOME/recite/state.json`; no network, no telemetry.
- Agent tools: `recite_add`, `recite_list`, `recite_due`, `recite_check`, `recite_remove`.

Install: `dsh plugin add dsh-plugin-recite` (or install this folder as a local bundle). Requires DSH `^0.3.0-rc.1`, Node `>=22.19`.

## License

MIT © bqtree
