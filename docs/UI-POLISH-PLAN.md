# Boss-Helper — fix & polish plan (0.5.11 → 0.6)

Inputs: my code pass over the fork (limit / revive / city-rotation logic) and an independent UI/UX review
of the rendered panel + options page (live screenshots from the mini PC + source). 2026-12-24.

Legend: **P0** = do now (correctness / cheap, high-impact); **P1** = next (product feel); **P2** = later (tokens, copy).
Effort in rough hours.

---

## A. Logic / correctness (my review)

| ID | Issue | Proposal | Priority | Effort |
|---|---|---|---|---|
| A1 | With 城市轮换 on, 「城市列表已用尽」 calls `stop()` and returns *before* the revive block → no auto-revive is scheduled. The 「耗尽 → 20 min → 复活」 loop dies at the end of the city list. | Treat city-list-exhausted as `exhausted`: flag it, don't `stop()`, and schedule the revive (it comes back to cityList[0] after 20 min) until the daily limit. | **P0** | 1–2 h |
| A2 | No visible/persisted "已达上限" state; the 定时开始 prepare path never checks the limit (harmless — the first per-job check stops it — but it still "starts" a run). | Persist a `local:boss-helper-limit-day` marker when `success >= deliveryLimit`; add the pre-check in the 定时 prepare; UI shows 已达今日上限 and disables 开始投递. | **P0** | 2 h |
| A3 | Revive always restarts from **cityList[0] (广州)**, not from where it stopped (because revive calls `start('auto')` without `keepCity` → 城市对齐 navigates to 广州 → resumes there). | Keep as-is — restarting in the exhausted city would be pointless (same list → immediate stop). Its value is catching jobs posted since. Document it. | — (verified) | 0 |
| A4 | After a reload `useCache` is off → `jobResultMaps` not persisted → a revived scan re-sends previously rejected jobs through AI筛选 (token cost) before the reject streak rotates cities again. | Turn `useCache` on in the config (or persist result map for the day) and verify rotation still works with cached rejects. | P1 | 2 h |
| A5 | Limit test coverage absent. | Small test: at `success == deliveryLimit`, `executeAll`/scheduler/revive never call start. | P0 | 1 h |

**A note on the "自动复活 after limit" suspicion**: the cap is enforced in 4 places (per-job check, after-page
check, `scheduleAutoRevive` guard, revive `prepare` guard; BOSS 150 cap also clears pending). No path was found
that delivers past the limit — the real problem is that the state is invisible (→ A2, B2).

---

## B. In-page panel (UI/UX review + my 状态卡 design)

| ID | Issue | Proposal | Priority | Effort |
|---|---|---|---|---|
| B1 | `NaN %` ×3 in KPI row when 岗位总数 = 0 (`Statistics.vue` divides by total without zero guard) | Show `—` when total = 0; style empty value differently from 0 | **P0** | 1 h |
| B2 | No single state chip; `当前页面处理: 0/15` always visible (even idle); grey progress bar reads as a divider; no "已达上限" state | **状态卡** under the header: `今日投递 N / 135` + progress bar + state line — 投递中 · 下一岗位 Ns / 等待复活 · 14:20 重新开始 / 定时 14:00 待触发 / 已达今日上限 135/135 · 明天再来 / 已停止. At limit: 开始投递 disabled + tooltip. Hide the 0/15 counter when idle (show only while running: 正在处理 3/15 · 已用时 02:14) | **P0** | 4 h |
| B3 | Config switches are buried in the options page | Quick switches inside the 状态卡 (write straight to config): 定时开始 · 自动复活 · 只投今日活跃 · 城市轮换 · 上限 [135] | **P0** | 2 h |
| B4 | 开始投递 / 开始仅筛选 / 开始仅生成 are three equal buttons; no explanation on screen (`data-help` exists, never rendered) | 开始投递 = only solid primary; 仅筛选/仅生成 into a 「更多方式」 menu; 暂停/继续, 重置筛选 contextual | **P0** | 2 h |
| B5 | Job deck: cards overlap by 130px (`margin-left:-130px`), rotate 3° on hover, wheel hijack → ~40% of every card hidden | Remove the fan: responsive wrapping grid (3 cols ≥1136px, 2 < 900px), equal-height cards, 2-line title clamp, `+N` tag overflow | **P0** | 4–6 h |
| B6 | `data-help` tooltips dead in the panel (11 on Statistics controls) — 开始仅筛选/仅生成, 重置筛选 unexplained; 「本周投递 ⌄」 is a div with a chevron | Port the options-page hover/focus help reader into the panel; make the period picker a real `USelect` (近三日/本周/本月/历史) | **P0** | 2–3 h |
| B7 | No empty/loading states: fresh page = zeros + NaN + clickable 开始投递 with 0 jobs; no skeleton | Skeleton row; empty state 「尚未扫描岗位」+ 3-step checklist when 筛选/AI 未配置; disable 开始投递 until jobList > 0 with inline hint | **P0** | 3–4 h |
| B8 | Header: 配置/对话/切换预设/反馈 appended to the tabs row in 3 different colours; 对话 loudest control; version chip is a button without affordance | Two rows: wordmark + preset + status pill + version chip as outline button; tabs left, actions right (`⋯` menu for 配置/切换预设/反馈); 对话 as neutral toggle reflecting state | P1 | 4 h |
| B9 | Banner stacking (orange disclaimer always above KPIs; filter warning duplicates it); dismissal permanent, no restore | One dismissible strip max; move 数据并不完全准确 → 「?」 popover on 统计 heading; add 「恢复已关闭提示」 in 外观 | P1 | 2–3 h |
| B10 | 外观 tab = raw dev knobs (7 checkboxes in one row, px numbers, 「开发阶段，自行探索」) | Group: 面板 / 卡片与列表 / 聊天框, labelled ranges + defaults, 恢复默认, live thumbnail | P2 | 4 h |
| B11 | 关于: an invisible paragraph (`text-(--ui-bg)`), feedback via `window.prompt()`, 协议 modal is 20 lines of `<br>` with a red error-coloured consent button; per-mount 「挂载成功」 toast | Split 关于/支持; delete invisible text; feedback modal with copyable env summary; short 5-item 协议 with normal primary button; remove the mount toast | P1 | 4 h |
| B12 | Version pill `v0.5.11 有更新` misleading for the local fork | Drop the update badge in our builds (or show plain version) | **P0** | 0.5 h |

---

## C. Options page

| ID | Issue | Proposal | Priority | Effort |
|---|---|---|---|---|
| C1 | Global `UButton` default variant `subtle` → 保存配置与模型 has the same weight as 导出/导入; mixed teal/green/blue/rose CTAs | Solid for the single primary per area (保存配置与模型, 新建模型), outline secondary, rose danger; one accent (teal) | **P0** | 2 h |
| C2 | 招呼语/筛选 tabs stretch to full 960px card width, active segment reads as the page's main button | Inline tabs / ~240px segmented control; compact 尚未配置模型 hint; sticky editor toolbar (模型 select + 测试) | P1 | 2 h |
| C3 | Two identical 导入/导出 pairs (sidebar 导入配置/导出当前配置 + card 导出/导入); 删除 row action no confirm | Card: 新建模型 primary top-right, 导出/导入 into `⋯` menu (导出模型/导入模型); icon buttons + confirm on delete; sidebar pair renamed 导入全部配置/导出全部配置 | P1 | 3 h |
| C4 | Sidebar is its own scroller: clips items mid-glyph under sticky header, preset selector scrolls out of reach, chunky scrollbar; icons on only 5 items; active state only updates on click | Pin preset + 预设/账号管理 above an independently scrolling nav with fades; icons everywhere; IntersectionObserver active state; move import/export into the pinned 数据 group | P1 | 4 h |
| C5 | 管理 page uses `window.prompt()`, repeats 「不可多账号同时运行!!」 twice, inconsistent h2 size, no rename | Inline create/rename input; one warning callout; normalise heading size | P1 | 2 h |
| C6 | <768px: whole sidebar stacks above content; fixed footer wraps; 150px padding | Sticky 「设置目录」 select; compact footer (保存 + overflow); skeleton loading; human error copy + 重试 | P2 | 4 h |
| C7 | Hard-coded colours, mixed palettes, copy in 4 registers (「开发阶段」「算命反馈」, en/zh mix in ChatBox states) | Semantic Nuxt UI tokens (one teal accent, light/dark), radius/shadow unification, one copy pass | P2 | 6–8 h |

---

## D. What I would do now (recommended scope for the next build, 0.5.12)

**P0 set** — all of A1, A2, A5 + B1, B2, B3, B4, B5, B6, B7, B12 + C1. Roughly one focused day; can be split
across 2–3 parallel workers (logic / panel / options).

Then **P1** in a second pass: A4, B8, B9, B11, C2, C3, C4, C5.

**Defer P2** (B10 外观, C6 narrow widths, C7 tokens+copy) until after the next real usage round — they don't
change whether the thing feels trustworthy.

Not doing: visual rebrand, feature additions (auto-reply etc.), upstream sync.
