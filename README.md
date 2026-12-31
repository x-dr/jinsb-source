# jinsb-source

自用 [jinsb](https://github.com/34306/jinsb) 状态栏插件源，包含两个可分别安装的插件：

- **DuoBar 双卡胶囊** (`local.duobar.capsule.dualsim`, v1.2.1)：基于 Lober26 `DuoBar Capsule 1.1.0` 修改，新增双卡两排信号点、独立闪电图标、分层图像缓存、0.4s 轻量响应、紧跟灵动岛 / 右侧居中 / 靠右对齐三种自动避让模式、副卡蜂窝数据识别与低电量模式黄环。
- **NetHUD 网速对比度** (`local.nethud.contrast`, v1.3.0)：配合内置 NetHUD 单行网速显示，按文字亮度自动匹配半透明对比底色，支持最低 20% 不透明度、动态深浅色自适应、重叠网速去重与稳定态低频扫描。

## 在 jinsb 中添加源

```text
https://raw.githubusercontent.com/x-dr/jinsb-source/main/duobar-dual.json
```

> 启用 **DuoBar 双卡胶囊** 前，请先关闭原版 DuoBar Ring 和 DuoBar Capsule。

## 主要特性

### DuoBar 双卡胶囊 (`1.2.1`)

- **双卡信号点可调**：支持直径（4–7 px）、排间距（2–6 px）、垂直偏移（−3 ~ +4 px）；仅检测到单路信号时自动回退单排。
- **高性能渲染**：预计算胶囊静态轮廓与单卡点位、256 项 CRC32 查表、`Uint8Array` PNG 编码，以及 `ink` / `charge` / `wireless` 三层独立 LRU 缓存，切换网络制式或信号格抖动时不重复解码未变化的图层。
- **0.4s 轻量响应**：在 4 秒完整刷新间隙对 Wi-Fi、双卡信号、网络制式、电量/充电/低电量模式与状态栏深浅色做轻量标量检测。
- **三种对齐基准（均自动避让灵动岛）**：支持「紧跟灵动岛」（默认，贴近灵动岛右侧）、「右侧居中」（在灵动岛与右边缘间通过 `UILayoutGuide` 动态居中）和「靠右对齐」；横向偏移范围 −60 ~ +60 pt。
- **更稳妥的状态兼容**：支持主卡待机/副卡蜂窝数据识别、无服务恢复后隐藏迟挂原生制式角标、飞行模式开 Wi-Fi 保持挂载、隐藏电量百分比时左侧独立闪电图标与低电量模式黄色进度环。

### NetHUD 网速对比度 (`1.3.0`)

- **自动配色与亮度识别**：兼容 UIKit 动态语义色与科学计数法色彩描述，按相对亮度自动匹配白字深底或黑字浅底，并监听系统深浅模式切换。
- **更广不透明度调节**：支持 20%–100%（默认 72%）。
- **低开销去重**：多行重叠时自动保留活跃行，单行稳定运行后自动将全窗口扫描退避至 60 秒一次。

## 本地测试与构建

要求 Node.js 20+：

```bash
# 运行全部单元测试
npm test

# 基于上游 Lober26 stable-en.json 重新构建并覆盖 duobar-dual.json
node build-duobar-dual.mjs stable-en.json --force

# 校验 duobar-dual.json 是否与构建脚本及 nethud-contrast.js 一致
node build-duobar-dual.mjs stable-en.json --check
```

上游原版 `stable-en.json` 来自 `https://loberjailed.github.io/Lober26-Source/stable-en.json`（脚本会校验原版 Capsule 1.1.0 的 SHA-256 哈希）。
