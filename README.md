# jinsb 插件合集

自用 [jinsb](https://github.com/34306/jinsb) 状态栏插件正式源，包含两个可按需分别安装的插件：

- **DuoBar 双卡胶囊** (`local.duobar.capsule.dualsim`, v1.2.4)：基于 Lober26 `DuoBar Capsule 1.1.0` 修改，新增双卡两排信号点、独立闪电图标、分层图像缓存、Wi-Fi 增量快路径与零毛刺维护、紧跟灵动岛 / 右侧居中 / 靠右对齐三种自动避让模式、副卡蜂窝数据识别与低电量模式黄环。
- **NetHUD 网速对比度** (`local.nethud.contrast`, v1.3.2)：配合内置 NetHUD 单行网速显示，低开销 1s 节拍与按需重绘，支持最低 20% 不透明度、动态深浅色自适应、重叠网速去重与稳定态 5 分钟低频扫描。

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

### DuoBar 双卡胶囊 (`1.2.4`)

- **双卡信号点可调**：支持直径（4–7 px）、排间距（2–6 px）、垂直偏移（−3 ~ +4 px）；仅检测到单路信号时自动回退单排。
- **极低主线程开销（零毛刺防掉帧）**：
  - 预计算胶囊静态轮廓与单卡点位、256 项 CRC32 查表、`Uint8Array` PNG 编码及 `ink` / `charge` / `wireless` 三层独立 LRU 缓存；
  - 仅对**可见窗口**执行 1s 轻量探针并跳过所有隐藏窗口；常态 10s 维护无变化时不触发全量重绘；
  - 已挂载且 AutoLayout 固定并在 Wi-Fi 下时走增量快路径，直接复用探针状态并跳过几何/信号视图遍历；`didMoveToWindow` 仅刷新未就绪的新挂载实例，Hook 生效后不再周期性全树扫描 `views('_UIBatteryView')`。
- **三种对齐基准（均自动避让灵动岛）**：支持「紧跟灵动岛」（默认，贴近灵动岛右侧）、「右侧居中」（在灵动岛与右边缘间通过 `UILayoutGuide` 动态居中）和「靠右对齐」；横向偏移范围 −60 ~ +60 pt。
- **更稳妥的状态兼容**：支持主卡待机/副卡蜂窝数据识别、无服务恢复后隐藏迟挂原生制式角标、飞行模式开 Wi-Fi 保持挂载、隐藏电量百分比时左侧独立闪电图标与低电量模式黄色进度环。

### NetHUD 网速对比度 (`1.3.2`)

- **低开销 1s 节拍与按需重绘**：与内置 NetHUD 刷新周期对齐，同长度网速更新跳过多余的 `setNeedsDisplay()`，常态校验精简至 4 次属性读取，静态黑白色不重复读取 `traitCollection`。
- **自动配色与亮度识别**：兼容 UIKit 动态语义色与科学计数法色彩描述，按相对亮度自动匹配白字深底或黑字浅底，并监听系统深浅模式切换。
- **更广不透明度调节**：支持 20%–100%（默认 72%）。
- **低开销去重**：多行重叠时自动保留活跃行，单行稳定运行后自动将全窗口扫描退避至 5 分钟一次。

## 本地测试与构建

要求 Node.js 20+：

```bash
# 运行全部单元测试
npm test

# 基于上游 Lober26 stable-en.json 重新构建 source.json（并同步更新 duobar-dual.json）
node build-duobar-dual.mjs stable-en.json --force

# 校验 source.json、duobar-dual.json 与源码是否一致
node build-duobar-dual.mjs stable-en.json --check
```

上游原版 `stable-en.json` 来自 `https://loberjailed.github.io/Lober26-Source/stable-en.json`（脚本会校验原版 Capsule 1.1.0 的 SHA-256 哈希）。
