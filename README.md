# jinsb 插件合集

自用 [jinsb](https://github.com/34306/jinsb) 状态栏与系统插件正式源，收录 **18 个**可按需分别安装的插件：

| 插件 | ID | 版本 | 分类 | 来源 / 作者 |
|---|---|---|---|---|
| **DuoBar 双卡胶囊** | `local.duobar.capsule.dualsim` | `1.2.4` | Status Bar | Lober26（原作） / 非官方修改版 |
| **NetHUD 网速对比度** | `local.nethud.contrast` | `1.3.2` | Status Bar | x-dr |
| **0xClip 剪贴板历史** | `vn.thinh.0xclip` | `1.2` | System | Thinh Dao |
| **Bounce It! 应用回弹** | `com.johndie.bounceit` | `1.0.1` | Home Screen | Jake James, Jond_ie（合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)） |
| **FaceSkip 免滑解锁** | `com.johndie.faceskip` | `1.0.0` | Lock Screen | Jond_ie（合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)） |
| **PullOver Pro 悬浮多任务** | `com.johndie.pulloverpro` | `1.0.8` | System | c1d3r, Jond_ie（合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)） |
| **Triggr Lite 实体按键增强** | `com.johndie.triggrlite` | `1.0.6` | System | Jond_ie（合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)） |
| **2nd 多语言双行时钟** | `fr.perso.heuredate` | `1.2` | Status Bar | YV5B0 |
| **BatteryBar 电量指示条** | `fr.yv5b0.barrebatterie` | `1.2` | Home Bar | YV5B0 |
| **CloseMultitâche 一键清理后台** | `fr.yv5b0.toutfermer` | `1.8` | App Switcher | YV5B0 |
| **ColorBadge 彩色角标** | `fr.yv5b0.badges` | `1.4` | Home Screen | YV5B0 |
| **DockBounce 程序坞图标弹跳** | `com.yv5b0.dockbounce` | `1.4` | Dock | YV5B0 |
| **iPad Dock 平板式程序坞** | `com.yv5b0.ipaddock` | `1.9` | Dock | kolbicz, Banana, YV5B0 |
| **LabelBadge 通知标签** | `com.yv5b0.labelbadge` | `1.2` | Home Screen | YV5B0 |
| **Lunajin 多语言锁屏时钟** | `fr.perso.horloge` | `1.3.1` | Lock Screen | YV5B0 |
| **MiniBar 迷你指示条** | `com.yv5b0.minibar` | `1.1` | Home Bar | YV5B0 |
| **WeatherTime 天气时钟** | `com.yv5b0.weatherlock` | `1.2.2` | Lock Screen | YV5B0 |
| **新年快乐 2027 🎆** | `com.yv5b0.bonneannee` | `1.1` | 节日 | YV5B0 |

## 在 jinsb 中添加正式源

**推荐地址（GitHub Pages）：**

```text
https://x-dr.github.io/jinsb-source/source.json
```

**备用地址（GitHub Raw）：**

```text
https://raw.githubusercontent.com/x-dr/jinsb-source/main/source.json
```

- 在线介绍页：[https://x-dr.github.io/jinsb-source/](https://x-dr.github.io/jinsb-source/)
- 旧地址 `duobar-dual.json` 保持与 `source.json` 同步兼容，且插件 ID 不变；已安装用户可直接切换新源地址而不会丢失现有配置。
- 启用 **DuoBar 双卡胶囊** 前，请先关闭原版 DuoBar Ring 和 DuoBar Capsule。

## 主要特性

### 0xClip 剪贴板历史

需要 jinsb 2.4.0+。先关闭内置 ClipLog，打开「Stay without jinsb」，启用 0xClip 后执行 Inject。从键盘向上长滑打开面板，也可以改为从屏幕边缘上滑。轻点条目粘贴，长按可查看、编辑文字或悬浮显示。

记录以未加密形式保存在本机，默认保留 200 条普通记录，另有置顶与收藏。未标记的密码、验证码也可能被保存。关闭插件不会清空记录。请在面板中删除敏感内容。

原作 Thinh Dao，来自 [John Herry Repo 的 0xClip 1.2](https://github.com/minhdepzai11200-hash/John-Herry-Repo/blob/4b06820a2f657b70d5649fa9fce8f2c2a161ce7f/packages/vn.thinh.0xclip-1.2-zh.json)，遵循 [GPL-3.0](tweaks/LICENSE-GPL-3.0.txt)。2027-01-02 修改了[中文面板和设置](tweaks/0xClip/)，修复选项匹配，停用时停止处理剪贴板变化，并移除自动确认粘贴权限的逻辑。沿用上游 ID 和版本，已安装其他源同版时可能不会提示更新。

### 状态栏插件（自维护）

- **DuoBar 双卡胶囊 (`1.2.4`)**：双卡两排信号点（直径/间距/偏移可调）、独立闪电图标、分层图像缓存与 Wi-Fi 增量快路径、隐藏状态栏跳过与锁屏/切回桌面状态栏热切换清理、三种灵动岛对齐模式（紧跟灵动岛 / 右侧居中 / 靠右对齐）、副卡蜂窝数据识别与低电量模式黄环。
- **NetHUD 网速对比度 (`1.3.2`)**：低开销 1s 节拍与按需重绘、按文字亮度自动搭配白字深底/黑字浅底、支持最低 20% 不透明度、动态深浅色自适应、重叠网速去重与稳定态 5 分钟低频扫描。

### 合并收录插件（来自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)）

- **Bounce It! (`1.0.1`)**：打开和关闭 App 时附带弹性回弹动画，可调阻尼值。
- **FaceSkip (`1.0.0`)**：面容 ID 解锁后直接进入桌面，免上滑；支持在有通知、播放媒体或开启手电筒时保留锁屏。
- **PullOver Pro (`1.0.8`)**：从屏幕边缘侧栏悬浮手柄快速拉出另一个 App 覆盖在当前应用上方使用（仅全面屏手势条机型）。
- **Triggr Lite (`1.0.6`)**：为操作按钮、锁屏键与音量键组合绑定自定义动作（快捷打开应用、系统开关、媒体控制、手电筒、Apple Pay 等）。

### 来自 [YV5B0 Repo](https://github.com/DamiienL/YV5B0Repo/tree/8210a77f78f855258ae4ea7cc7d474137c75152b) 的插件

2027-01-02 合并，汉化展示名称、功能描述、设置标题与提示。保留上游 ID、版本、脚本、图标及选项值。

- **2nd 多语言双行时钟**　在状态栏时间下方显示日期，支持 17 种语言。设计参考 34306 的 2nd 和 Lober26 的 2nd Clock Fix。
- **BatteryBar 电量指示条**　在桌面、应用和锁屏底部常显主屏幕指示条，用填充长度显示剩余电量。
- **CloseMultitâche 一键清理后台**　在多任务界面添加圆形玻璃质感按钮，一键关闭应用，可设置保留名单。
- **ColorBadge 彩色角标**　让通知角标跟随应用配色，也可以统一指定颜色。
- **DockBounce 程序坞图标弹跳**　程序坞中的应用收到新角标时，图标会持续弹跳，直到打开应用或达到指定次数。
- **iPad Dock 平板式程序坞**　在 iPhone 上使用带最近使用应用的 iPad 风格程序坞，隐藏坞内的资源库入口。移植自 Cyanide-terminus。
- **LabelBadge 通知标签**　将角标替换为图标下方的彩色文字或短线。灵感来自 NoisyFlake 的 CozyBadges。
- **Lunajin 多语言锁屏时钟**　在锁屏上显示日期、时间和电量，支持 17 种语言。灵感来自 Skylo 的 Lunajin。
- **MiniBar 迷你指示条**　缩短或调细屏幕底部的主屏幕指示条，保留原有手势。
- **WeatherTime 天气时钟**　在锁屏或主屏幕并排显示天气、时间、日期和电量，也可同时显示在两处。支持 17 种语言。
- **新年快乐 2027 🎆**　显示新年祝福横幅和彩纸飘落动画，可自定义祝福语并重播。

**使用提醒**

- 2nd 多语言版请先关闭原版 2nd 和 2nd Clock Fix。WeatherTime 与 Lunajin 二选一。天气查询会将城市名发送给 [Open-Meteo](https://open-meteo.com/)（CC BY 4.0）。
- BatteryBar 会遮住 MiniBar。ColorBadge 与 LabelBadge 建议分开启用。
- iPad Dock 请先关闭 ArcDock 和 ClearDock。启用后资源库分组可能无法打开，关闭后需重启桌面才能恢复原程序坞。
- **HideBar 隐藏指示条**可分别隐藏锁屏、桌面和应用底部的横条，保留上滑手势。作者 Alaaaya 单独授权上游发布，未包含在本源中。请从 [YV5B0 原源](https://damiienl.github.io/YV5B0Repo/) 获取。

上述 11 个插件中，iPad Dock 由 YV5B0 从 [Cyanide-terminus](https://github.com/kolbicz/Cyanide-terminus) 移植，源自 [Banana](https://github.com/hxhlb/cyanide)，遵循 [AGPL-3.0](tweaks/IPadDock/LICENSE)。其余 10 个遵循 [GPL-3.0](tweaks/LICENSE-GPL-3.0.txt)。对应源码和中文配置见 [tweaks](tweaks/)。

## 本地测试与构建

要求 Node.js 20+：

```bash
# 运行全部 9 套单元测试
npm test

# 基于上游 Lober26 stable-en.json 与 tweaks/* 重新构建 source.json、duobar-dual.json 及 icons/*
node build-duobar-dual.mjs stable-en.json --force

# 校验 source.json、duobar-dual.json 与图标是否与源码一致
node build-duobar-dual.mjs stable-en.json --check
```

- 上游原版 `stable-en.json` 来自 `https://loberjailed.github.io/Lober26-Source/stable-en.json`（脚本会校验原版 Capsule 1.1.0 的 SHA-256 哈希）。
- `tweaks/` 目录下的 **Bounce It!**、**FaceSkip**、**PullOver Pro**、**Triggr Lite** 及其图标与单元测试合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)（commit `1deaa13`），遵循 **GNU GPLv3** 协议（见 [`tweaks/LICENSE-GPL-3.0.txt`](tweaks/LICENSE-GPL-3.0.txt)）；PullOver Pro 版权归 c1d3r (Will Smillie) 及 Jond_ie，Bounce It! 原作 Jake James。
