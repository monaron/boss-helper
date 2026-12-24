# Fork notes

Fork of [Ocyss/boss-helper](https://github.com/Ocyss/boss-helper) (MIT, see `LICENSE`), maintained at
[monaron/boss-helper](https://github.com/monaron/boss-helper). Upstream stays the original author's
work; this fork only adds the three changes below on top of `main`.

## 1. Delivery jitter / anti-fixed-cadence pacing

`src/composables/useApplying/pacing.ts`, wired into `src/composables/useApplying/index.ts`.

Every delivery wait (`delayDeliveryStarts`, `delayDeliveryInterval`, `delayDeliveryPageNext`) is
multiplied by a uniform random factor in `[delayJitterMin, delayJitterMax]` (default `0.6 - 1.8`),
and after every `delayBreakEvery` successful deliveries (default `8`) the normal interval is
replaced by one longer pause uniformly drawn from `[delayBreakMinS, delayBreakMaxS]`
(default `120 - 300` s). Randomness is real `Math.random()`; the waits reuse the existing
`delay(seconds, isStopped)` helper, so a user stop interrupts a pending wait instead of being
ignored. Setting `delayJitter` to `false` restores the old fixed delays exactly (breaks are part
of the same switch).

New `formData` keys (defaults in `src/composables/conf/info.ts`):

| key               | default | meaning                                        |
| ----------------- | ------- | ---------------------------------------------- |
| `delayJitter`     | `true`  | enable randomised waits + periodic long breaks |
| `delayJitterMin`  | `0.6`   | lower multiplier bound                         |
| `delayJitterMax`  | `1.8`   | upper multiplier bound                         |
| `delayBreakEvery` | `8`     | deliveries between long breaks                 |
| `delayBreakMinS`  | `120`   | long break lower bound (s)                     |
| `delayBreakMaxS`  | `300`   | long break upper bound (s)                     |

UI: options page -> 延迟配置, below 投递开始 / 投递间隔 / 投递翻页.

## 2. City rotation on consecutive AI rejections

`src/composables/useApplying/cityRotation.ts`, wired into `src/composables/useApplying/index.ts`
and `src/entrypoints/boss/index.ts`.

While a delivery run is going, each job skipped by the `AI筛选` task increments a consecutive
rejection counter; a successful delivery resets it, and skips from other filters leave it alone.
When the counter reaches `cityRejectThreshold` and `cityRotation` is on, the run stops cleanly, the
current job-list URL is rebuilt with only its `city` query parameter replaced (so `query`,
`jobType`, `degree` and the rest are preserved), and the page navigates there. A `sessionStorage`
resume marker (60 s TTL) makes the extension wait for the new job list, reload config/statistics
and restart the delivery run. Rotation stops entirely when the daily delivery limit is reached or
the city list is exhausted.

Starting a run (`auto` mode) with `cityRotation` on also aligns the page to `cityList[0]`: when the
current job-list URL's `city` differs from (or lacks) the first city's code, the run saves the same
resume marker, stops, and navigates to the URL with only `city` replaced, so the reloaded page
auto-continues there. The resume flow's own start passes `keepCity`, so a run resumed at a rotated
city (`cityList[i]`) keeps that city instead of being pulled back to `cityList[0]`; a fresh manual
开始投递 after the list is exhausted aligns back to `cityList[0]`. Empty city lists or non-job-list
URLs skip alignment and keep the previous behaviour (the latter logs a warning).

New `formData` keys (defaults in `src/composables/conf/info.ts`):

| key                   | default                                                                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `cityRotation`        | `false`                                                                                                                                        |
| `cityList`            | 广州 `101280100`, 深圳 `101280600`, 上海 `101020100`, 杭州 `101210100`, 北京 `101010100`, 成都 `101270100`, 武汉 `101200100`, 南京 `101190100` |
| `cityRejectThreshold` | `8`                                                                                                                                            |

UI: options page -> 城市轮换 (boolean switch, threshold, editable city list).

Custom greeting and AI greeting behaviour is untouched; both keep their upstream defaults (off).

## 3. Daily communication limit (150) stops the run cleanly

`src/composables/useApplying/deliverError.ts` (`isDailyLimitError`), wired into
`src/composables/useApplying/index.ts`.

BOSS hard-caps 沟通 at 150 per day. Upstream turned the resulting `LimitError`
(「您今天已与150位BOSS沟通」) into a normal task failure, so every following job was marked
执行失败. Now the error is recognised by type _and_ by its dialog text
(`您今天已与1[5-9]\d位BOSS沟通`, or 「今日…沟通…上限/限制」); the workflow then

- records the current job as status `daily_limit_reached` with the message
  「今日沟通已达150次上限，已停止」 (new `JobStatus`, orange marker in the card/table UI),
- stops the run immediately (`status = 'stop'`), so no further job is clicked or processed and
  nothing else is labelled 执行失败,
- leaves the remaining jobs untouched (not `wait`, not `error`), and
- raises a toast plus a red banner in the statistics tab, exposed as
  `workflow.dailyLimitReached` for the UI.

No new config keys; the limit is detected from BOSS's own response.

## 4. Activity filter accepts only recruiters active today

`src/composables/useApplying/handles.ts`, task `活跃度过滤`. The upstream rule skipped only
jobs without activity info, timestamps older than 7 days, or texts containing 月/年 — so 本周活跃
passed. The fork now passes only jobs whose recruiter is active **today**:

- `activeTimeStr` contains 刚刚 or 今日, or
- there is no activity text but `activeTime` falls on the current local calendar day.

Everything else (本周/本月/older/missing) is skipped and counted in
`statistics.todayData.activityFilter`, with a reason such as 「非今日活跃: 本周活跃」or
「无活跃信息」. Task label and config switch are unchanged.

## 5. Read-only BOSS chat reply-event collector

`src/entrypoints/boss-chat-tap.content.ts` (MAIN world, `document_start`, `/web/geek/chat*`) is a
jitou-style response tap: it wraps `window.fetch` and `XMLHttpRequest`, parses the page's own
`getGeekFriendList` / `geekFilterByLabel` responses, merges entries by `encryptBossId`, and
publishes `{version, ts, list}` on `document.documentElement[data-boss-chat-tap]`.

`src/entrypoints/boss-chat.content/` (ISOLATED world, same URL) consumes that attribute, fuses
conversation unread badges from `.notice-badge` / `.unread-count` DOM cards, and stores
deduplicated reply events in IndexedDB (`boss-chat-reply-events` → `reply_events`, keyed by
`event_id = conversation_key:msg_id`). The record carries every field from survey §7.3 of
`research/outreach-models/boss-chat-scraping-survey.md`; `securityId` stays out of the stored
event and out of every dedupe key. `delivery_id` is nullable because this fork has no persistent
per-delivery record id yet; `encrypt_boss_id` plus the job fields are the join key.

A small read-only panel on the chat page shows inbound reply counts and exports JSON / CSV. The
module makes no HTTP requests, sends nothing, clicks no conversation, and uses no timers (any
future request path is documented to floor at 30 s + jitter).

## 6. 定时开始 (scheduled start) and 自动复活 (auto revive)

`src/composables/useApplying/scheduleUtils.ts` (pure helpers/keys),
`src/composables/useApplying/schedule.ts` (page scheduler),
`src/entrypoints/options/components/ConfigItem/ScheduledStart.vue` (panel block).

`formData` keys (defaults in `src/composables/conf/info.ts`):

| key                   | default | meaning                                              |
| --------------------- | ------- | ---------------------------------------------------- |
| `scheduledStart`      | `false` | 定时开始 switch                                        |
| `scheduledStartTime`  | `14:00` | daily start time `HH:MM`                              |
| `scheduledStartDays`  | `1`     | valid for days D..D+N-1 (includes the enabling day)   |
| `autoRevive`          | `true`  | 自动复活 switch                                        |
| `autoReviveInterval`  | `20`    | minutes between exhaustion end and next auto start    |

- Activation state lives in `chrome.storage.local` under `local:boss-helper-scheduled-start`
  (`anchorDate`, `lastFiredDate`, `expired`), pending revive under
  `local:boss-helper-auto-revive` (`reviveAt`, `date`, `success`).
- Scheduler runs inside the BOSS page script every 10 s: on a valid day, once HH:MM has
  passed and the page is a job-list page with no run active it triggers `start('auto')`, at
  most once per day; opened later than HH:MM it starts immediately; after N days it disables
  itself (`scheduledStart=false`, persisted) and the panel shows 已过期. 关闭定时 saves it off
  immediately.
- Auto revive: when an auto run ends from pool exhaustion (empty list, 50 repeated jobs,
  `loadMoreJob` false) while `success < deliveryLimit`, the pending state is saved, the page
  reloads, and the scheduler starts `start('auto')` at `reviveAt`. Daily-limit stops, the
  BOSS 150 cap, city-rotation stops, manual starts and 停止 clear/skip the pending revive.
- Default `deliveryLimit` is now `135`; the strict today-only activity filter is unchanged.
- Bumped to 0.5.10 (package.json + net-conf.json).

## 7. AI 筛选 binary/ternary verdict response

`parseFiltering` (`src/composables/useApplying/utils.ts`) and the `AI筛选` task handler
(`src/composables/useApplying/handles.ts`).

The AI filter response may now be a simple verdict object:

```json
{ "result": "yes" | "no" | "unknown" }
```

When the parsed response has a string `result` field (trimmed, case-insensitive; any other value
is treated as `unknown`), `parseFiltering` returns `verdict: 'yes' | 'no' | 'unknown'`, sets
`message` to `AI筛选结果: <verdict>`, and leaves `data.negative` / `data.positive` empty. The
handler passes the job on `yes` and skips it on `no` and `unknown` (`unknown` = cannot judge,
treated as no). Responses without `result` keep the original `positive` / `negative` scoring and
`aiFiltering.score` threshold unchanged. No prompt templates, config keys or UI were changed.
Bumped to 0.5.11 (package.json + net-conf.json).

## Build

The repo ships a bun lockfile; a `pnpm-workspace.yaml` was added so `pnpm install` / `pnpm build`
work with pnpm (the workspace member `packages/devlog-ui` is a git submodule, run
`git submodule update --init` before installing).

One latent upstream bug fixed in passing: the repeated-job guard in
`useApplying/index.ts` called `log.warn`, but `log` is only in scope inside `runJob`, so hitting
50 repeated jobs would have thrown a `ReferenceError`; it now uses `logger.warn`.
