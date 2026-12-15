# 在其他设备管理页复用 EdgePod

## 从两台小机柜开始

[最小示例](example.html) 用两个 6U 机柜、一种 1U 存储模板和一种 2U 计算模板演示清单和 U 位图。选择设备可以看到它的端口路径。它不使用 Three.js、采集接口或构建工具。

在仓库根目录运行以下命令，再打开 [示例页面](http://127.0.0.1:8088/example.html)。

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory twin
```

也可以把示例和所需文件复制到自己的静态站点。请按 JavaScript 的 MIME 类型提供 `.mjs` 文件。

| 需要的功能 | 文件 | 接入方式 |
| --- | --- | --- |
| 多机柜清单、U 位校验、端口归属和读数匹配 | [inventory.mjs](inventory.mjs) | 可在 Node 或浏览器中独立导入 |
| 当前服务器和路由器模板 | [profiles.mjs](profiles.mjs) | 可直接使用 `edgePlan` 和 `edgeProfiles`，也可自行实现设备模板 |
| 可点选的 U 位图 | [rack-map.mjs](rack-map.mjs) 和 [rack-map.css](rack-map.css) | 传入 DOM 容器、一个机柜和设备回调 |
| 可上下拖动的信息窗口 | [floating.mjs](floating.mjs) | 传入窗口、独立的把手和可移动范围 |

## 用自己的设备生成清单

```js
import { assembleRoom, assetReading } from './inventory.mjs'

const profiles = {
  storage: () => ({
    height: 1,
    modules: [{ key: 'nic', type: 'pcie' }],
    ports: [{ key: 'port1', parent: 'nic', dev: 'en0' }]
  })
}
const room = assembleRoom({
  id: 'LAB',
  racks: [{
    id: 'B', capacity: 42,
    devices: [{ id: 'nas', name: 'Storage', profile: 'storage', u: 16 }]
  }]
}, profiles)
const port = room.assets['LAB/B/nas/nic/port1']
const sample = { id: 'nas', online: true, nics: [{ dev: 'en0', rx_mbps: 0 }] }
console.log(assetReading(port, sample).rx_mbps) // 0
```

- U 位从底部 1 开始，`u` 是设备占用的最低单元。设备 ID 在机房内唯一，部件键在设备内唯一，端口键在其直接父级下唯一。ID 可以使用字母、数字、点、下划线和短横线，以字母或数字开头。
- 路径标识当前部署位置和槽位，不代表硬件序列号。设备在同机柜内换 U 时路径保持，移柜后路径随之改变。跨机柜追踪用稳定的设备 ID。更换网线只改变端口的 `link`。
- `connectionIndex(room.devices)` 按线缆 ID 索引两个端点。调用 `movePlug(device, link, dev)` 可更新同一适配器上的逻辑接线，随后重新生成索引。这两个函数只操作内存清单。
- `assetReading(asset, node)` 按网卡名、GPU 采集索引或内存逻辑槽取数。设备不可达、对象不匹配、传感器缺失时返回 `null`。调用方根据自己的刷新周期控制时效。若保留旧内存清单，使用 `dimmReading(asset, rows)`，并向用户明确标注上次识别时间。
- `mountRackMap(container, room.racks[0], inspect)` 返回的对象支持 `update('nas', '在线', true)` 和 `destroy()`。更新状态保留原按钮与键盘焦点。每台机柜可挂载一个实例。

## 给现有窗口加拖动把手

把手使用带有可访问名称的原生 button。父级可定位，窗口与把手使用如下样式。将滚动区放在把手外部，数据刷新时只替换滚动区内容。

```css
.stage { position: relative; height: 80dvh }
.info { position: absolute; top: var(--panel-top, 40px); bottom: 8px }
.handle { touch-action: none; cursor: grab }
```

```js
import { verticalPanel } from './floating.mjs'

const panel = document.querySelector('.info')
const motion = verticalPanel(panel, {
  grip: panel.querySelector('.handle'),
  limits: () => ({ min: 8, max: Math.max(8, panel.parentElement.clientHeight - 80), initial: 40 })
})
// 从隐藏状态恢复时调用 motion.refresh()，移除组件前调用 motion.destroy()
```

把手支持鼠标、触屏、单击切换、方向键和 Home、End、Page Up。窗口尺寸变化时按原比例重新定位。

## 三维版本的适配范围

当前三维场景以一台 12U 机柜和四个设备位为模板。通用清单和 U 位图支持多机柜与任意数量的设备。新增三维机型还需要为对应平台建模，并调整飞行镜头与监控行布局。

1. 在 [profiles.mjs](profiles.mjs) 定义部件、网口、PCI 地址和部署配对。未提供接线时模板不假设对端。
2. 在 [hardware.js](hardware.js) 注册机型，复用 [platform.js](platform.js) 的主板和 [backplane.js](backplane.js) 的网卡、电源、风扇与线缆。坐标以分米计，Y 向上，+Z 朝主要网络接口。通过模型的局部坐标绑定端口，实例化合批后仍保留拾取索引。
3. 在 [wiring.js](wiring.js) 调整走线路径。若设备数量或机柜尺寸改变，再调整 [rack.js](rack.js)、[facility.js](facility.js)、[scene.js](scene.js) 和监控布局。机房地板、桥架、理线口及空位为示意。
4. 采集适配器只需提供自身能读取的值。保持实际读数、历史识别、静态清单和布局推定的区分。没有接入单路电表或转速计时，不从整机功率分摊出每路数据。

运行 `node --test twin/inventory.test.mjs` 验证清单。完整浏览器测试见[前端说明](README.md)。
