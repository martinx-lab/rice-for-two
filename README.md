# 饭搭子 · Rice for Two

一个面向两个人的轻量饮食日记。食堂、外卖、自己做饭都能记录：各自记餐、互相查看、一起关注每日摄入。

> **v1.0.0 · 历史首版**：源自 2026 年 12 月 23 日首次腾讯云上线的版本。这是对最初可用版的公开整理，不是当前生产最新版。后续版本陆续加入好友空间、运动记录、份量记忆等功能。

## 首版功能

- 双人独立会话，一次性配对码；各自只能编辑自己的餐食。
- 早餐、午餐、晚餐、加餐分类，查看近七天记录。
- 手动记录热量、蛋白质、碳水、脂肪和份量。
- 可选 DeepSeek AI 识别餐食（由部署者提供自己的 API Key；具体图片识别能力以所用模型当前支持为准）。
- 手机浏览器使用，无需 ChatGPT 登录。

## 本地构建与测试

建议 Node.js 24 LTS、npm。使用现有依赖锁定文件：

```sh
npm ci
npm run build
npm test
```

测试使用合成记录和内存存储，不连接任何真实数据库或 AI API。直接启动需要配置独立数据库环境；浏览器会话使用 Secure Cookie，实际使用须提供 HTTPS。

## 独立部署到腾讯云 CloudBase

请创建自己的 CloudBase 环境，启用 PostgreSQL 数据库及 HTTP 云函数。历史首版使用 Node.js 24、HTTP 云函数、PostgreSQL REST API。套餐和计费政策可能变化，确认资源点、预算、超额计费后再部署；数据库闲置也可能消耗资源点。

1. 将 `cloudbase/migrations/20261223164600_rice_init.sql` 应用于**全新的空数据库**，不要在已有生产数据的环境重复执行；确认表和提交函数已创建。
2. 创建仅供服务端使用的数据库 API Key；不要使用公开客户端密钥。设置以下函数环境变量，实际值只存在云端配置。
   - `RICE_DB_ENV`：自己的环境 ID
   - `RICE_DB_KEY`：服务端数据库 API Key
   - `RICE_OWNER_CODE`：高熵随机管理码，至少 20 个字符
   - `DIARY_KEY_WRAP`：随机 32 字节的 Base64 密钥，用于加密 AI Key；安全备份，否则无法解密已有密钥
   - `RICE_PUBLIC_ORIGIN`：部署后的 HTTPS 源站，不带末尾斜杠
3. 生成独立运行包：

```sh
npm run build
node package-cloudbase.mjs
```

4. 将 `release/` 内的文件上传为 HTTP 云函数，入口 `scf_bootstrap`，端口 9000；不要开启云端安装依赖。历史部署使用 60 秒超时、1024 MB 内存，并将 HTTPS 根路径映射到该函数（路径透传）。
5. 打开自己的 HTTPS 地址，用管理码创建日记；另一台设备用生成的配对码加入。务必验证未登录不能读取数据、两人只能修改自己的记录。AI 关闭时手动记餐仍可使用。

生成随机值（每次部署单独生成，不要把值提交到 Git）：

```sh
node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

## 隐私与适用边界

仓库仅含源代码、空数据库初始化 SQL 和合成测试，不含任何实际账号、配对码、真实记录、云环境 ID 或个人 API Key。部署者自行管理数据、凭据、备份和访问权限；启用 AI 时，所提交的食物文字或图片将发送至 DeepSeek。首版为单组自用，不适合直接用作公共多用户服务。热量和营养为估算，不构成医疗建议，历史首版的营养公式也不是后续中国人群本地化版本。

## 许可证

[MIT](LICENSE)。第三方依赖保留各自许可证。
