# EdgePod 前端开发

生产入口为仓库根目录的 `index.html`，服务端每次请求读盘。请在本目录编辑源文件，重新构建后再部署。

| 文件 | 用途 |
| --- | --- |
| `shell.html` 和 `style.css` | 悬浮导航、检视面板、响应式布局和过渡 |
| `app.js` | 同源遥测、历史曲线、链路采样、超时重试 |
| `inventory.mjs` 和 `profiles.mjs` | 独立清单、型号模板、U 位、部件路径、接线和采样索引 |
| `rack-map.mjs` 和 `rack-map.css` | 可单独挂载的 U 位图 |
| `floating.mjs` 和 `modules.js` | 信息窗口拖动、CPU 与内存槽、适配器和供电检视 |
| `ports.js` | 配对更新、选中状态与网口读数 |
| `facility.js` 和 `backplane.js` | 机房示意、背板、风扇模组、PCIe 卡和交流电源线 |
| `navigation.js` | 机房、机柜、展开、透视和背板交互，互联线缆与性能抽屉 |
| `monitor.js` | 设备横排选择、集群与设备指标、历史曲线和时间游标 |
| `scene.js` 和 `scanner.js` | Three.js 镜头、拾取、扫描透镜、布线和渲染调度 |
| `platform.js` | 双路 CPU、EDAC 插条、风道、风扇墙、显卡和转接架 |
| `wiring.js` | 机柜与展开两套走线路径、线缆动画、选择和拾取 |
| `hardware.js` 和 `rack.js` | 主机、组件、内层机架和外壳。长度单位为分米，+Z 朝向线缆侧 |
| `audio.js` | Web Audio 合成立体声、空间声像和负载响应 |
| `rack.webp` 和 `rack-portrait.webp` | 无遥测状态下渲染的横竖屏加载预览 |
| `geist.woff2` 和 `geist-LICENSE` | Geist 字体及许可 |

[组件复用指南](COMPONENTS.md) 包含可独立运行的双机柜示例。

## 验证和部署

构建需要 Python 3。浏览器测试使用 Playwright 和 Chromium，需先在仓库根目录按说明安装 vendor 依赖。测试假设服务位于本机 5106 端口。可在另一个终端运行 `PORT=5106 python3 panel.py --demo`。

```sh
cd twin
node --test inventory.test.mjs
python3 build.py
python3 smoke.py
python3 panel_test.py
python3 inventory_test.py
python3 resilience.py --staged
python3 build.py --deploy
```

若改动了模型造型，先运行一次 `python3 build.py`，然后用 `python3 preview.py` 刷新两张预览并重新构建。部署时自动备份旧入口到 `.work/backup-<时间戳>.html`，再原子替换入口。可在根目录运行 `python3 -m unittest test_panel` 检查采集状态。

## 数据含义

12U 外壳中从下到上依次为 GPU-1、GPU-2、Agent、CCR2004，共占 11U。在 `profiles.mjs` 的 `edgePlan` 中调整设备 U 位。12U 机柜和机房的几何尺寸为示意。显卡序号对应采集索引。主板布局参考实拍，CPU 和内存负载显示主机汇总值。展开图显示指定接口的收发合计。透视中可点选网口、插头、线缆和端口标签。详情按当前设备的网卡分别显示收发速率，CCR2004 使用对端服务器网卡的方向和读数。未配对的端口若有对应的本机采样接口，仍可查看本机读数。接口状态按采样判断，无法判断时显示不可测。

- `nodes[].layout` 根据白名单主板的 DMI 和 EDAC 生成。`dimm_mib` 的两个数组分别表示两个逻辑插槽组，每组按控制器、通道、DIMM 编号排列。缺少完整位置读数时页面标注示意布局。
- `dac_peers` 仅输出三台已配置设备中有唯一双向 ARP 缓存匹配且两端接口均启用的 25G 接口名。采集不会主动发包探测。缓存可能过期，不能证明物理直连。缺少证据时保留浏览器内上次配对并标记示意。管理口和 IB 按示意配对，路由器端口没有单独的流量采样。
- `panel_test.py` 使用鼠标、键盘和触摸事件检验上下拖动、刷新与旋转窗口。
- `inventory_test.py` 用演示数据交换两个 25G 端口、变更内存条数并撤掉匹配证据，覆盖正常动画。常规浏览器测试覆盖减少动态效果和触屏。

声音优先使用整机功率，其次使用显卡和 CPU 封装功耗。传感器不可用时，GPU 主机依据显卡功耗及 CPU 负载，Agent 依据 CPU 负载。详情列出当前来源。音频默认关闭，隐藏页面时暂停播放。
