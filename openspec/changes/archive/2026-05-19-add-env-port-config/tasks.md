# 任务清单

## 变更: add-env-port-config

---

## 1. 环境配置文件

- [x] 1.1 项目根目录创建 `.env` 文件（`SERVER_PORT=3001`、`CLIENT_PORT=5173`）
- [x] 1.2 项目根目录创建 `.env.example`（与 `.env` 内容相同，提交到 Git）
- [x] 1.3 `.gitignore` 添加 `.env`

## 2. 后端改造

- [x] 2.1 `server/package.json` 添加 `dotenv` 依赖并安装
- [x] 2.2 `server/src/index.ts` 顶部加载 dotenv，指向根目录 `.env`
- [x] 2.3 端口改为从 `process.env.SERVER_PORT` 读取（默认 3001）
- [x] 2.4 CORS origin 动态构造：`http://localhost:${CLIENT_PORT}`
- [x] 2.5 新增 `checkPort()` 函数：启动前用 `net` 模块检测端口占用
- [x] 2.6 端口被占用时打印详细报错信息（端口号、可能原因、Windows/macOS 排查命令、修改建议）并 `process.exit(1)`

## 3. 前端改造

- [x] 3.1 `client/vite.config.ts` 使用 `loadEnv` 从根目录 `.env` 读取端口
- [x] 3.2 `server.port` 改为 `Number(env.CLIENT_PORT) || 5173`
- [x] 3.3 `server.strictPort` 设为 `true`
- [x] 3.4 proxy target 改为 `http://localhost:${env.SERVER_PORT || 3001}`

## 4. 启动脚本

- [x] 4.1 根目录 `package.json` 的 `dev` 脚本加 `--kill-others-on-fail`

## 5. 回归验证

- [ ] 5.1 正常启动：`npm run dev` 前后端均正常，数据可加载
- [ ] 5.2 修改 `.env` 端口后重启，前后端使用新端口
- [ ] 5.3 模拟端口冲突：占用 3001 后启动，终端显示详细报错信息
- [ ] 5.4 后端崩溃时前端也自动停止（--kill-others-on-fail 生效）
- [ ] 5.5 `.env` 不存在时使用默认端口正常启动
