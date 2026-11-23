## 为什么

当前项目的前端端口（5173）和后端端口（3001）全部硬编码在代码中，没有 `.env` 配置文件。当开发者同时运行多个项目时，端口冲突导致后端启动失败（EADDRINUSE），前端能打开但数据全部加载不出来。后端崩溃时 concurrently 仍继续运行前端，开发者无法第一时间定位问题。

## 变更内容

1. 新增根目录 `.env` 文件，统一配置 `SERVER_PORT` 和 `CLIENT_PORT`
2. 新增 `.env.example` 文件（提交到 Git，供新开发者参考）
3. 后端 `server/src/index.ts` 改用 `dotenv` 读取 `.env`，端口从 `SERVER_PORT` 读取
4. 后端启动时新增端口占用检测，被占用时输出详细报错信息和解决建议
5. 后端 CORS origin 动态根据 `CLIENT_PORT` 构造，不再硬编码
6. 前端 `client/vite.config.ts` 通过 `loadEnv` 从根目录 `.env` 读取端口，加 `strictPort: true`
7. 根目录 `package.json` 的 `dev` 脚本加 `--kill-others-on-fail`，后端崩溃时前端也停止
8. `.gitignore` 添加 `.env`

## 功能 (Capabilities)

### 新增功能

无（基础设施改进，不引入新的功能规范）

### 修改功能

- `hkex-data-fetcher`: 后端服务启动行为变更（端口配置化 + 冲突检测 + 报错信息）

## 影响

- 后端入口文件：`server/src/index.ts`
- 前端构建配置：`client/vite.config.ts`
- 项目根配置：`package.json`、`.gitignore`
- 新增文件：`.env`、`.env.example`
- 新增依赖：`dotenv`（server）
- 无 API 接口变更、无数据模型变更
