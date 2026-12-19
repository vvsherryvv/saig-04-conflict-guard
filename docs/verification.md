# 打架斗殴与肢体冲突识别 · 运行与复测

## HTTP 入口

| 方法 | 路径 | 代码 |
| --- | --- | --- |
| GET | `/` | [main](../backend/app/main.py) |
| GET | `/api/status` | [main](../backend/app/main.py) |
| POST | `/api/analyze` | [main](../backend/app/main.py) |
| POST | `/api/export` | [main](../backend/app/main.py) |

[请求与断言示例](../tests/test_guard.py) · [全部测试](../tests/)

## 评测条件

先启动服务。评测按固定标签请求分析接口，雨雪样例另见 evaluation/weather_benchmark.py。

视觉相似的表演、运动和冲突需要结合上下文判断。

## 部署

本地端口为 `8040`。先按 [启动指南](../README.md) 准备模型。镜像从仓库根目录构建，`docker compose -f deploy/compose.yaml up --build` 仅将端口映射到本机。镜像包含构建时放入的本地模型，请按许可管理。

在已配置模型和依赖的环境中运行 `make check`。只有轻量测试通过时，不能据此认定完整推理可用。
