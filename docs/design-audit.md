# 设计审计：边际 Marginalia × apple-design-skill

> 审计时间：2026-12-06
> 审计对象：https://marginalia-jin.pages.dev （Astro 静态站，Web）
> 参考：`apple-design-skill` 的 `SKILL.md` 与 `references/hig/` 原文
> 结论：**Good**。Web 适用范围内已逐项对齐；不是字面意义上的 100%，剩余偏离见第 5 节。

## 1. 范围

`SKILL.md › Review process, Step 1` 明确：Web 应用适用 **principles + foundations**（accessibility / color / typography / layout / writing），不适用 Apple 平台约定（tab bar、toolbar、sheet、safe area、SF Symbols）。

因此本次不把「没有 tab bar / 没有原生 sheet / 没有 SF Symbols」当作问题；只审 Web 能兑现的基础层。

## 2. 已修正的问题

| 问题 | 依据 | 修正 |
| --- | --- | --- |
| 搜索输入框 `outline: none`，键盘焦点不可见 | `accessibility.md › Vision`：键盘可用、焦点可见 | 加 2px accent 内描边；键盘与鼠标聚焦都能看见 |
| 点赞按钮只有心形图标和数字，无文本名称 | `accessibility.md › Vision`：图标控件要有文本标签 | 加 `aria-label="点赞这篇文章"`，点赞后变「取消点赞」 |
| 深色模式精选标签／已点赞态约 3.9:1 | `accessibility.md › Vision`：≤17pt 需 4.5:1 | 新增 `--accent-on-soft`：浅色 #0066CC（4.91:1）、深色 #64A8FF（5.74:1） |
| 复制代码按钮触屏高 28px；搜索「取消」高 32px；返回/TOC 链接不足 44px | `accessibility.md › Mobility`：移动端默认 44×44 | 触屏下统一到 44px |
| 复制失败只报错，不告诉用户怎么办 | `writing.md › Best practices`：错误要说明如何修复 | 改为「复制失败，请手动选择」 |
| 关于/联系页小标题使用 `text-transform: uppercase` | `writing.md › Best practices`：大小写规则要一致 | 移除；中文小标题不再依赖大写转换 |
| 404 大数字是低对比装饰文本 | `accessibility.md › Vision`：大字号也需 3:1 | 标记 `aria-hidden`，由「找不到这一页」承载语义 |

## 3. 基础层核对

### 字阶与字距

站点使用 HIG Large（默认）文本样式，按 Web 的 px 映射：

| 样式 | HIG 字号 | 站点 | HIG tracking | 站点 |
| --- | --- | --- | --- | --- |
| Large Title | 34 | 34px | +0.012em | +0.012em |
| Title 1 | 28 | 28px | +0.014em | +0.014em |
| Title 2 | 22 | 22px | −0.012em | −0.012em |
| Title 3 | 20 | 20px | −0.023em | −0.023em |
| Headline / Body | 17 | 17px | −0.026em | −0.026em |
| Callout | 16 | 16px | −0.020em | −0.020em |
| Subhead | 15 | 15px | −0.016em | −0.016em |
| Footnote | 13 | 13px | −0.006em | −0.006em |
| Caption | 12 | 12px | 0 | 0 |

来源：`typography.md › Specifications`、`typography.md › Tracking values`。全部逐项一致。

> 限制：tracking 表来自 SF Pro；中文使用 PingFang SC 时沿用同一组数值是 Web 的近似做法，不是 HIG 为中文单列的字距规则。

### 颜色与对比度

| 组合 | 浅色 | 深色 | 结论 |
| --- | --- | --- | --- |
| 正文 | 16.46:1 | 19.29:1 | 通过 |
| 次级 | 8.83:1 | 8.16:1 | 通过 |
| 三级 | 5.79:1 | 6.44:1 | 通过 |
| 小号链接 | 5.39:1 | 5.76:1 | 通过 |
| accent-on-soft 标签 | 4.91:1 | 5.74:1 | 通过 |
| 精选引文 | 15.46:1 | — | 通过 |
| 主按钮白字 | 4.02:1 | 3.65:1 | **条件通过**：Increase Contrast 下 5.57:1 / 4.87:1 |

依据：`accessibility.md › Vision` 给出「≤17pt 4.5:1；18pt+ 或加粗 3:1」，并允许默认不达标时由 Increase Contrast 提供更高对比方案。站点实现了 `prefers-contrast: more` 的对应变体。

### 控件尺寸

| 场景 | HIG | 站点 |
| --- | --- | --- |
| 桌面指针默认/最小 | 28 / 20 | 32 / 28（chip 28） |
| 移动触屏默认/最小 | 44 / 28 | 44；chip 视觉 32、热区 44；复制/取消/返回/TOC 已补到 44 |

依据：`accessibility.md › Mobility`。

### 材质与动效

- 玻璃材质只出现在吸顶导航、移动菜单、搜索浮层这些功能层；内容卡片使用实色。符合 `materials.md › Liquid Glass` 的「不要用在内容层」。
- `prefers-reduced-transparency` 下三个功能层变实色。
- 页面转场 160/240ms、菜单 280ms、悬浮 160ms；`prefers-reduced-motion` 下全部关闭。符合 `motion.md › Best practices` 的 brief / purposeful / optional。
- 首次进场 600ms，仅每个会话一次；不是高频交互上的动效。

### 文案

- 动作标签用动词短语：阅读文章、了解作者、订阅 RSS、写信给我、查看全部、复制、发送。
- 空状态给出下一步：后台写第一篇、查看全部文章、写信给我。
- 错误信息说明修复方式；复制失败已改为「请手动选择」。
- 中文界面不使用全大写 + 宽字距；已移除两处 `text-transform: uppercase`。

依据：`writing.md › Best practices`。

## 4. 判定为「符合」的取舍

### 主按钮对比度

默认白字压 systemBlue 是 4.02:1（深色 3.65:1），低于小字 4.5:1；但 `accessibility.md › Vision` 明确允许「默认不达标时，Increase Contrast 提供更高对比方案」。站点在 `prefers-contrast: more` 下切到 5.57:1 / 4.87:1，因此按 HIG 条款合规。

如果要把「严格」理解为**无条件 4.5:1**，应把填充按钮改成 `#0066CC` / `#0a6fdb`，但这会偏离 systemBlue 的平台观感；目前保留平台色 + Increase Contrast 方案。

### 中文正文行高 1.7

HIG Body 的默认 leading 是 22/17 ≈ 1.29；站点长文用 1.7。`typography.md › Using system fonts` 明确说宽栏或长段落可以用 loose leading，因此文章正文合规。短 UI 文案也继承了 1.7，偏松，但不影响可读性；属于编辑性选择。

### 站内主题切换

`dark-mode.md › Best practices` 说「Avoid offering an app-specific appearance setting」。站点保留手动切换，默认跟随系统、系统变化实时同步、手动选择才覆盖。这是你明确要求的产品行为，属于**有意偏离**，不是遗漏。

## 5. 仍有偏离 / 限制

| 级别 | 项 | 说明 |
| --- | --- | --- |
| High（条件） | 主按钮默认对比度 | 4.02:1 / 3.65:1，靠 Increase Contrast 满足；无条件严格需改填充色 |
| Medium | UI 短文案行高 | 继承 1.7，比 HIG Body 1.29 松；长文允许，短文案可收到 1.4–1.5 |
| Medium | 站内主题切换 | 与 `dark-mode.md › Best practices` 冲突；产品需求优先 |
| Low | 中文 tracking | 沿用 SF Pro 数值，是近似，不是 HIG 中文专用规则 |
| Low | 首屏进场 600ms | 比常规反馈动效长；仅会话首次，可接受 |
| Low | 404 大数字 | 装饰性低对比，已 aria-hidden，由标题承载语义 |

## 6. 结论

- **Critical：0**
- **High：1 个条件项**（主按钮默认对比度，HIG 允许条款已覆盖）
- **Medium：2 个**（UI 行高、主题切换的产品偏离）
- **Craft：有明确观点**——安静的编辑型博客、精选深色引文面板作为唯一高对比块，不是模板化生成界面。

按 `SKILL.md › Review process, Step 4` 的评级：**Good**。基础层已经对齐得很完整；如果要把「严格」做到字面 100%，只需处理主按钮填充色和 UI 行高，但会牺牲一部分 systemBlue 观感与编辑性留白。
