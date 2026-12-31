# jinsb 插件合集

自用 [jinsb](https://github.com/34306/jinsb) 状态栏与系统插件正式源，收录 **6 个**可按需分别安装的插件：

| 插件 | ID | 版本 | 分类 | 来源 / 作者 |
|---|---|---|---|---|
| **DuoBar 双卡胶囊** | `local.duobar.capsule.dualsim` | `1.2.4` | Status Bar | Lober26（原作） / 非官方修改版 |
| **NetHUD 网速对比度** | `local.nethud.contrast` | `1.3.2` | Status Bar | x-dr |
| **Bounce It! 应用回弹** | `com.johndie.bounceit` | `1.0.1` | Home Screen | Jake James, Jond_ie（合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)） |
| **FaceSkip 免滑解锁** | `com.johndie.faceskip` | `1.0.0` | Lock Screen | Jond_ie（合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)） |
| **PullOver Pro 悬浮多任务** | `com.johndie.pulloverpro` | `1.0.8` | System | c1d3r, Jond_ie（合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)） |
| **Triggr Lite 实体按键增强** | `com.johndie.triggrlite` | `1.0.6` | System | Jond_ie（合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)） |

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

### 状态栏插件（自维护）

- **DuoBar 双卡胶囊 (`1.2.4`)**：双卡两排信号点（直径/间距/偏移可调）、独立闪电图标、分层图像缓存与 Wi-Fi 增量快路径、隐藏状态栏跳过与锁屏/切回桌面状态栏热切换清理、三种灵动岛对齐模式（紧跟灵动岛 / 右侧居中 / 靠右对齐）、副卡蜂窝数据识别与低电量模式黄环。
- **NetHUD 网速对比度 (`1.3.2`)**：低开销 1s 节拍与按需重绘、按文字亮度自动搭配白字深底/黑字浅底、支持最低 20% 不透明度、动态深浅色自适应、重叠网速去重与稳定态 5 分钟低频扫描。

### 合并收录插件（来自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)）

- **Bounce It! (`1.0.1`)**：打开和关闭 App 时附带弹性回弹动画，可调阻尼值。
- **FaceSkip (`1.0.0`)**：面容 ID 解锁后直接进入桌面，免上滑；支持在有通知、播放媒体或开启手电筒时保留锁屏。
- **PullOver Pro (`1.0.8`)**：从屏幕边缘侧栏悬浮手柄快速拉出另一个 App 覆盖在当前应用上方使用（仅全面屏手势条机型）。
- **Triggr Lite (`1.0.6`)**：为操作按钮、锁屏键与音量键组合绑定自定义动作（快捷打开应用、系统开关、媒体控制、手电筒、Apple Pay 等）。

## 本地测试与构建

要求 Node.js 20+：

```bash
# 运行全部 8 套单元测试
npm test

# 基于上游 Lober26 stable-en.json 与 tweaks/* 重新构建 source.json、duobar-dual.json 及 icons/*
node build-duobar-dual.mjs stable-en.json --force

# 校验 source.json、duobar-dual.json 与图标是否与源码一致
node build-duobar-dual.mjs stable-en.json --check
```

- 上游原版 `stable-en.json` 来自 `https://loberjailed.github.io/Lober26-Source/stable-en.json`（脚本会校验原版 Capsule 1.1.0 的 SHA-256 哈希）。
- `tweaks/` 目录下的 **Bounce It!**、**FaceSkip**、**PullOver Pro**、**Triggr Lite** 及其图标与单元测试合并自 [Jond-ie/jinsb-repo](https://github.com/Jond-ie/jinsb-repo)（commit `1deaa13`），遵循 **GNU GPLv3** 协议（见 [`tweaks/LICENSE-GPL-3.0.txt`](tweaks/LICENSE-GPL-3.0.txt)）；PullOver Pro 版权归 c1d3r (Will Smillie) 及 Jond_ie，Bounce It! 原作 Jake James。
