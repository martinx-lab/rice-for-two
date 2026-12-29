# 饭搭子 · Rice for Two

<img src="docs/logo.png" alt="饭搭子 Logo" width="112"/>

一个轻量的双人饮食日记。和搭子一起记录每一餐，关注每天的营养摄入和运动消耗。

最初是为了和另一半一起记录日常饮食而做的小工具，适合食堂、外卖和在家吃饭的场景。

## 界面预览

![饭搭子 v2.0.0：首页、AI 记餐、双人共享](docs/screenshots/preview-overview.png)

*公开版 v2.0.0 实际运行截图，使用合成示例数据与模拟 AI，无真实个人信息。*

[每日饮食与运动](docs/screenshots/preview-home.png) · [AI 估算核对](docs/screenshots/preview-ai.png) · [搭子与近 7 天](docs/screenshots/preview-shared.png)

## 功能

- 双人独立账号、配对共享，各自管理自己的记录。
- 早餐、午餐、晚餐、加餐分类，查看每日营养和近期趋势。
- 手动记餐、可选 DeepSeek AI 识别餐食。
- 手动记录运动、AI 识别健身截图。
- 邀请制好友空间，各组数据和 AI 额度独立。

目前公开的是历史版本 [v2.0.0](https://github.com/martinx-lab/rice-for-two/releases/tag/v2.0.0)，后续按实际迭代继续发布。

## 本地构建与测试

Node.js 24 LTS：

```sh
npm ci
npm run build
npm test
```

技术栈：React、TypeScript、Node.js、腾讯云 CloudBase、PostgreSQL。

## 说明

本项目为小规模自用及好友内测开发，不含任何实际使用记录、密钥或私人配置。启用 AI 时，提交的文字或图片将发送至所配置的 DeepSeek 服务。营养及运动数值仅供参考。

欢迎通过 [Issues](https://github.com/martinx-lab/rice-for-two/issues) 分享建议或反馈问题。

## 许可证

[MIT](LICENSE)
