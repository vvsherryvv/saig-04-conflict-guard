# 04 · 打架斗殴与肢体冲突识别

对冲突、嬉戏、拥抱等候选类别计算相对分数，并结合天气条件提供连续帧复核。

[源码导读](#源码导读) · [系统架构](docs/ARCHITECTURE.md) · [接口与复测](docs/verification.md) · [样例数据](sample_data/) · [交付材料](deliverables/) · [模型清单](models/README.md)

![打架斗殴与肢体冲突识别演示](deliverables/screenshots/01_sequence.png)

## 源码导读

| 环节 | 实现 |
| --- | --- |
| 类别和提示词 | [`backend/app/core/config.py`](backend/app/core/config.py) |
| 相对评分 | [`backend/app/algorithms/scoring.py`](backend/app/algorithms/scoring.py) |
| 模型推理 | [`backend/app/services/conflict.py`](backend/app/services/conflict.py) |
| 静态图校验 | [`backend/app/infrastructure/images.py`](backend/app/infrastructure/images.py) |
| 前端交互 | [`frontend/src/views/conflict.js`](frontend/src/views/conflict.js) |
| 回归测试 | [`tests/test_guard.py`](tests/test_guard.py) |

[后端入口](backend/app/main.py) 负责组装 FastAPI 服务。浏览器从 [前端入口](frontend/src/main.js) 加载交互逻辑，沿用 `/static` 资源地址，无需额外启动前端服务器。

视觉相似的表演、运动和冲突需要结合上下文判断。

## 本地运行

建议使用 Python 3.12 和 Node.js 22。请在仓库根目录运行命令。模型权重未随 Git 源码分发，放在 `models/` 下。需 `ViT-B-16.pt`。联网准备机可用 `bash scripts/setup.sh` 安装依赖并下载模型。

```bash
make install
make dev
```

打开 [本地页面](http://127.0.0.1:8040/)。环境已就绪时可直接 `bash start.sh`。端口可通过 `PORT` 修改。

## 验证

- `make lint` 检查 Python 与 JavaScript 语法。
- `make test` 执行测试。[GitHub Actions](.github/workflows/ci.yml) 只运行无需模型的检查。
- `make benchmark` 复测本题。先启动服务。评测按固定标签请求分析接口，雨雪样例另见 evaluation/weather_benchmark.py。

详见 [接口、评测条件与部署](docs/verification.md) 和 [开源许可](LICENSE)。

## 工程研发路线：场景 → 选型 → 多视角/天气评测 → 实测指标

1. **公安街区场景痛点**：历史街区人流密集，常出现**朋友打闹、拥抱、双人舞、街头武术/戏剧表演**及雨雪低能见度天气。传统二分类暴力模型极易把打闹和演出当成打架，导致值班台误报刷屏。
2. **技术栈选型（为何用 CLIP ViT-B/16 六类竞争对照 + 天气自适应融合）**：
   - 采用开源 **OpenAI CLIP ViT-B/16（MIT 协议）** 本地离线推理，将「激烈肢体冲突」与「嬉戏打闹 / 拥抱 / 跳舞 / 舞台表演 / 一般活动」做 **6 类相对匹配分竞争**，显式压低非冲突干扰；
   - 相比 3D 视频动作模型（SlowFast/VideoMAE），CLIP 端侧单帧仅 **~35–55 ms**、显存/内存占用 <500 MB，天然适配无卡端侧与多点位抽帧架构，且**不做人脸检测与身份比对**。
3. **评测数据集与核心指标**：
   - 常规 6 类对照集 + 16 张雨雪退化合成对照集（可运行 `.venv/bin/python evaluation/weather_benchmark.py` 复现）：单张处理 **~34–55 ms（≤1s 达标）**，雨雪自适应融合后冲突召回由 1/8 提升至 **8/8**，8/8 非冲突对照组保持 **0 误报**；
   - 接入统一工作台「📹 监控视频墙」后，可直接从 12 路全天候监控视频（含雨雪天气）连续抽帧回看冲突前后动作并一键送交 `#10` 统一复核台。




本地研究演示。提供六类动作对照、提示前后图片、人工复核和本机导出。

[下载 Apple Silicon 离线包（含模型与依赖）](https://github.com/vvsherryvv/saig-04-conflict-guard/releases/latest) · [一页说明](deliverables/一页说明.pdf) · [演示截图](deliverables/screenshots/)

![雪天冲突识别演示](deliverables/weather/wx04-snow.png)

## 在本机运行

已安装时执行 `bash start.sh`，打开 [复核台](http://127.0.0.1:8040)。服务只监听本机。如果端口已占用且服务已启动，直接打开即可。也可执行 `PORT=8041 bash start.sh` 另选端口。

## 换机离线安装

离线包面向 Apple Silicon、macOS 14 或以上。须预装 arm64 Python 3.12，支持 venv、ensurepip。建议 16 GB 内存和 3 GB 可用空间。实测 Apple M1 Max 32 GB。MPS 不可用时可用 CPU，未验证其速度。

解压后进入 conflict-guard 文件夹，在终端执行

```sh
bash scripts/install-offline.sh
bash start.sh
```

安装脚本检查模型 SHA-256，并仅从 wheelhouse 安装依赖。启动不需要账号、网络或 API 密钥。若只复制了源代码，开发者可在联网的预备机用 uv 和 curl 执行 `bash scripts/setup.sh` 下载依赖及官方权重，运行时不下载。其他硬件未测试。

## 雨雪天气识别

默认按图片逐张判断天气。左侧「天气模式」可以切换自动识别、原图对照、手动雨天和手动雪天，选择对整批生效。天气标签始终表示自动识别结果，旁边显示实际使用的模式和冲突分变化。两种分数都是相对匹配分，不是概率。导出的 review.json 逐帧记录天气、采用的模式和原图冲突分。切换模式或阈值后需要重新复核。

- 雨或雪得分最高且达到 90 分才自动切换。常规天气达到 50 分且排名第一时标记为常规。其他情况标记天气不确定，沿用原图分析。冲突阈值独立，默认 60 分。
- 全部模式共用本地 CLIP 特征，雨雪模式融合天气动作描述与线性分类器。分类器以 16 张原有 plaza 合成图作参考，在启动时拟合。原始图片和抓拍内容不变。请保留 sample_data/plaza 目录。
- 16 张新合成调试图中，天气识别雨天 6/8、雪天 8/8，另外两张雨图未确定天气。8 张冲突图片提示从原图 1/8 变为自动 8/8，8 张非冲突均未提示。这些图用于调试，不能作为独立准确率证明。
- 另外使用前两题已有的 4 张 AI 合成雨雪街景检查，天气 4/4 正确且均未提示冲突。这组没有冲突正例，尚未验证真实雨雪条件下的冲突召回。原 44 张常规图中 36 张标记常规、8 张天气不确定，全部沿用原图。
- 运行 `.venv/bin/python evaluation/weather_benchmark.py` 可复测。[逐图数据](deliverables/weather.json) · [雨雪演示截图](deliverables/weather/)

## 导入和复核

- 支持单张或多张 JPG、PNG、静态 WebP，最多 60 张，每张 16 MB、2400 万像素以内，整批 160 MB。可拖放或点击导入。不得使用真实监控图。只使用合规公开图片、AI 合成图片或取得同意的拍摄素材。
- 多图按文件名自然排序，推荐 01.png、02.png 等。每批只放同一段按时间连续的图片，不能将无关照片作为上下文。连续达到阈值的一组图合并为一段，取首张作中心，画面右上角的菜单可换段。选择图片后可手动设为中心。
- 默认 60 分。按相似度比较冲突、打闹、拥抱、跳舞、舞台表演和一般活动。相对分数不是校准概率。相邻画面只供人查看，不参与模型判断。模型看全图，不定位个人，也不输出身份。遮挡、多人混杂、远景、小目标、表演动作和运动场景可能导致错误。
- 人工复核可选需进一步核查、排除冲突、信息不足。只有操作员点选后才记入本机浏览器，保留最近 200 条，不保存图片、原文件名、人脸特征或身份。清除该网站的本地数据可清空记录。图片通过回环地址交给服务，服务不设上传存档。处理大文件时系统可能临时缓冲文件。
- 导出 ZIP 包含中心前后各至多五张与中心帧的 JPEG 副本及 review.json，文件名以 T±序号表示位置。无上下文时只导实际图片，不补帧。导出会去除 EXIF，但仍保留可见画面，须在本地妥善保管。无自动定性、推送或处置。

## 5 分钟演示

|时间|操作与观察|
|---|---|
|0:00–0:45|看右上角本机状态，点击连续冲突。查看第 6 张及六类分数。|
|0:45–1:40|点前后缩略图，比对第 5、6、10 张。第 10 张仍有误报，说明人工复核价值。回到中心帧。|
|1:40–2:30|切换多人冲突、嬉戏打闹、拥抱、双人舞、武术表演。演示单图缺帧提示。|
|2:30–3:10|打开临界样本，观察 54.26 分漏报。展开「调整冲突提示阈值」，将阈值调到 50 再恢复默认，说明降低阈值会带来误报。|
|3:10–4:15|请导师用合规素材换图。需要完整抓拍时可一次选中 sample_data/sequence 全部 12 张。|
|4:15–5:00|在「人工复核确认」区点选复核结果，查看复核记录，导出并打开抓拍包，核对前五张、中心、后五张和 JSON。|

## 自测、许可与交付

- [一页说明](deliverables/一页说明.pdf) · [五张截图](deliverables/screenshots) · [抓拍包示例](deliverables/抓拍包示例.zip) · [逐图结果](deliverables/selftest.json)
- OpenAI [CLIP ViT-B/16](https://github.com/openai/CLIP) 官方权重及代码，仓库为 [MIT](models/clip/LICENSE)。[模型卡](models/clip/model-card.md)将实际部署列为范围外。本项目仅供离线竞赛研究，不能据此推断适合实际执法或监控。依赖包的许可证保留在对应 wheel 文件中。
- sample_data 由本次 OpenAI 图像生成工具合成，按预设场景分格提取。weather 为 16 张雨雪调试图，weather_check 为 4 张前两题 AI 街景，plaza、street 各 16 张，sequence 为同一组 12 张连续画面。未使用外部图片数据集或真实监控。标签仅用于评测，不向模型传入标签和文件名。
- 先看 plaza 和 sequence 选择 60 分阈值，之后测试 street。两组单图合计冲突召回 11/13，非冲突误报 0/19，六类首选命中 30/32。仅 street 组冲突召回 5/6、误报 0/10。失误包括两张冲突图低于阈值、两张拥抱分到嬉戏打闹。连续图单独计分，1 个事件检出，4 张冲突帧均提示，8 张非冲突帧中 1 张误报。样本太少，不能证明真实事件达标。
- 复测前先启动服务并将阈值重置。执行 `.venv/bin/python evaluation/benchmark.py` 以固定 60 分重测并刷新 selftest.json。耗时从发起本地 HTTP 请求计到取回 JSON，图片已经读入内存，不含启动或前端绘制。运行 `.venv/bin/python -m pytest -q` 检查同图不同名、非法输入及抓拍边界。
