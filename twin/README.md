# EdgePod 前端开发

生产入口为仓库根目录的 `index.html`，服务端每次请求读盘。请在本目录编辑源文件，重新构建后再部署。

| 文件 | 用途 |
| --- | --- |
| `shell.html` 和 `style.css` | 悬浮导航、检视面板、响应式布局和过渡 |
| `app.js` | 同源遥测、历史曲线、链路采样、超时重试 |
| `ports.js` | 四台设备的网口位置、连线映射、选中状态与网口读数 |
| `navigation.js` | 机柜、展开、透视三级交互，互联线缆与性能抽屉 |
| `monitor.js` | 设备横排选择、集群与设备指标、历史曲线和时间游标 |
| `scene.js` 和 `scanner.js` | Three.js 镜头、拾取、扫描透镜、布线和渲染调度 |
| `hardware.js` 和 `rack.js` | 主机、组件、内层机架和外壳。长度单位为分米，+Z 朝向线缆侧 |
| `audio.js` | Web Audio 合成立体声、空间声像和负载响应 |
| `rack.webp` 和 `rack-portrait.webp` | 无遥测状态下渲染的横竖屏加载预览 |
| `geist.woff2` 和 `geist-LICENSE` | Geist 字体及许可 |

## 验证和部署

构建需要 Python 3。浏览器测试使用 Playwright 和 Chromium，需先在仓库根目录按说明安装 vendor 依赖。测试假设服务位于本机 5106 端口。可在另一个终端运行 `PORT=5106 python3 panel.py --demo`。

```sh
cd twin
python3 build.py
python3 smoke.py
python3 resilience.py --staged
python3 build.py --deploy
modern-web-guidance legacy-scan ../index.html --telemetry=false --json
```

若改动了模型造型，先运行一次 `python3 build.py`，然后用 `python3 preview.py` 刷新两张预览并重新构建。部署时自动备份旧入口到 `.work/backup-<时间戳>.html`，再原子替换入口。可在根目录运行 `python3 -m unittest test_panel` 检查采集状态。

## 数据含义

12U 外壳中从下到上依次为 GPU-1、GPU-2、Agent、CCR2004，共占 11U。按实际机柜调整 `hardware.js` 中的 `rackPose`。显卡序号对应采集索引。主板布局、内存条和走线为示意，CPU 和内存显示主机汇总值。展开图显示指定接口的收发合计。透视中可点选网口、插头、线缆和端口标签。详情按当前设备的网卡分别显示收发速率，CCR2004 使用对端服务器网卡的方向和读数。端口配对按模型示意，未映射的端口没有读数。端到端状态无法判断时显示不可测。

声音优先使用整机功率，其次使用显卡和 CPU 封装功耗。传感器不可用时，GPU 主机依据显卡功耗及 CPU 负载，Agent 依据 CPU 负载。详情列出当前来源。音频默认关闭，隐藏页面时暂停播放。
