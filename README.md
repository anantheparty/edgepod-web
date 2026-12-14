# EdgePod

一套可以打开机柜、逐台透视服务器的三维只读监控台。Three.js 在浏览器里绘制机箱、网门、主板和互联线缆，Python 标准库提供同源遥测接口。浏览器运行时从本机获取所有依赖。

![机柜视图，使用内置演示数据](docs/rack.jpg)

| 四台设备螺旋展开 | 机箱内部与单卡遥测 |
| --- | --- |
| ![展开后的四台设备](docs/exploded.jpg) | ![单台八卡服务器的内部布局](docs/inside.jpg) |

## 本地体验

需要 Python 3.10 或更高版本、npm 和支持 WebGL 2 的现代浏览器。仓库已包含构建好的入口文件。

```sh
npm ci --prefix vendor --ignore-scripts
python3 panel.py --demo
```

打开 [本地面板](http://127.0.0.1:5098/)。右上角显示「演示数据」。演示模式生成独立的 10 分钟样本，无需 SSH、BMC 或 GPU。上图均来自此模式。

- 鼠标停在设备上，网门会自动打开。点设备展开整个机柜，再点一台进入透视。点空白或按 Esc 逐级返回。
- 拖动旋转，滚轮或双指缩放。展开后按住空格扫描。透视时点选 GPU、CPU 或内存。开启系统的减少动态效果设置后可直接切换视角。
- 点击底部指标或向上拉出性能曲线，点上方场景收起。镜头和已选卡位会保留。
- 顶部扬声器开启合成风扇声。设置内可调音量。三路声像随设备位置移动，机柜内的低通滤波会衰减高频。

## 接入自己的设备

本项目按两台八卡 GPU 主机、一台 CPU Agent 和一台 RouterOS 路由器设计。先在面板主机配置能以只读权限访问设备的 SSH 别名，然后复制样例并填入自己的别名。

```sh
mkdir -p ~/.config/edgepod
cp -n hosts.example.json ~/.config/edgepod/hosts.json
chmod 600 ~/.config/edgepod/hosts.json
PORT=5106 python3 panel.py
```

- Linux 节点需提供 Python 3，显卡数据使用 nvidia-smi。路由器读取系统资源。可在 `panel.py` 调整硬件信息、挂载点和网卡名，在 `twin/app.js` 的 `linkData()` 指定链路配对。
- 可在主机条目中选填 `sn`，页面只显示末四位。若需通过 GPU-2 读取 GPU-1 的带外电源状态，在清单顶层配置 `bmc_target` 为带接口名的 IPv6 链路本地地址，在 `~/.config/edgepod/bmc.json` 中配置 `username` 和 `password` 两个字段，权限设为 600。默认跳过该探测。
- `GET /api/status` 返回集群摘要、三台主机、路由器和 120 个历史点。服务器每 5 秒采集，路由器约每 10 秒采集。短时失败保留上次样本并提示重试，连续三次失败或 45 秒未更新后标记不可达。
- 后端默认绑定回环地址，无内置登录。接入真实硬件后请根据监控数据的可见范围配置反向代理和访问控制。可选的 Pages 转发函数从环境变量 `ORIGIN` 读取上游 HTTPS 地址。

[前端源文件、测试和构建说明](twin/README.md)
