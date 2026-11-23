## 技术决策

### D1: 单一 `.env` 文件放在项目根目录

**决策**：在项目根目录放一个 `.env` 文件，server 和 client 共用。server 用 `dotenv` 指定 `path: '../.env'`（相对于 server/src），client 用 Vite 的 `envDir: '../'` 指向根目录。

**理由**：端口配置需要前后端协调一致（前端代理目标 = 后端端口），放在同一个文件避免不同步。

### D2: 变量命名

**决策**：
- `SERVER_PORT` — 后端 Express 监听端口（默认 3001）
- `CLIENT_PORT` — 前端 Vite 开发服务器端口（默认 5173）

不使用 `VITE_` 前缀，因为这些变量只在构建配置层使用（`vite.config.ts` 的 `loadEnv`），不需要暴露到浏览器运行时。

### D3: 端口占用检测方式

**决策**：后端启动前，使用 Node.js 内置 `net` 模块创建临时 TCP server 测试端口。如果 `EADDRINUSE` 则打印详细报错并 `process.exit(1)`。

报错信息模板：
```
❌ 端口 {PORT} 已被占用！

可能原因：
  - 其他项目正在使用此端口
  - 上次启动的进程未正确关闭

解决方法：
  1. 查找占用进程：
     Windows:  netstat -ano | findstr :{PORT}
               taskkill /PID <PID> /F
     macOS:    lsof -i :{PORT}
               kill -9 <PID>
  2. 或修改 .env 使用其他端口：
     SERVER_PORT={PORT+1}
```

**理由**：比起静默 fallback 到其他端口（可能导致前端代理目标不匹配），明确报错让开发者知道发生了什么并给出解决路径。

### D4: Vite strictPort

**决策**：`client/vite.config.ts` 设置 `strictPort: true`。端口被占用时 Vite 直接报错退出，而不是自动递增到 5174 等。

**理由**：自动递增会导致 CORS 白名单不匹配（后端只允许 `CLIENT_PORT` 对应的 origin）。强制报错更安全。

### D5: concurrently --kill-others-on-fail

**决策**：根目录 `package.json` 的 `dev` 脚本改为 `concurrently --kill-others-on-fail "npm run dev:server" "npm run dev:client"`。

**理由**：后端端口冲突崩溃时，前端也立即停止。开发者在终端看到错误信息，不会误以为一切正常。

### D6: CORS origin 动态化

**决策**：后端 CORS origin 从硬编码 `['http://localhost:5173', 'http://localhost:3000']` 改为动态构造 `[`http://localhost:${CLIENT_PORT}`]`。保留 `http://localhost:3000` 作为生产 fallback。

**理由**：开发者修改 `CLIENT_PORT` 后 CORS 自动跟着变，无需改代码。

### D7: dotenv 加载路径

**决策**：在 `server/src/index.ts` 顶部 `import dotenv from 'dotenv'` 并调用 `dotenv.config({ path: path.resolve(__dirname, '../../.env') })`，确保从项目根目录读取。

**理由**：server 的工作目录是 `server/`，需要显式指定 `.env` 的绝对路径。
