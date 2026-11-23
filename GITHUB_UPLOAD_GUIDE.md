# 上传到 GitHub 指南

本文说明如何将本项目上传到 GitHub，以及上传前需要排除的本地文件。

## 一、上传前需要排除的内容

以下内容不建议上传到 GitHub：

| 路径 | 原因 |
| --- | --- |
| `node_modules/`、`client/node_modules/` | 依赖目录，可以通过 `npm install` 重建 |
| `client/dist/`、`server/dist/` | 编译产物，可以通过构建命令重建 |
| `data/cache/` | HKEX 本地缓存，运行时会自动下载，当前约 1 GB |
| `data/bitcoin/` | Bitcoin/AHR999 本地缓存，首次运行时会自动生成 |
| `data/snapshots/` | 本地生成的图表快照；如需保留历史快照，可单独备份 |
| `data/stock数据.zip` | 约 123 MB，超过 GitHub 普通文件 100 MB 的限制 |
| `chrome-test-profile*/` | 浏览器测试配置，可能包含 Cookie、缓存和本地存储 |
| `*.log` | 本地启动、测试和冒烟检查日志 |
| `.env` | 本地环境配置，未来可能包含密钥或私有地址 |

`.codex/` 和 `.codebuddy/` 是本地 AI 工具配置，不参与项目运行。若仓库只用于发布应用源码，也可以排除这两个目录。`openspec/` 是项目规范和变更记录，建议保留。

## 二、建议使用的 `.gitignore`

在项目根目录的 `.gitignore` 中确认包含以下内容：

```gitignore
# Dependencies
node_modules/

# Build output
dist/
*.tsbuildinfo

# Local/runtime data
data/cache/
data/bitcoin/
data/snapshots/
data/*.zip

# Local configuration
.env

# Logs and test artifacts
*.log
chrome-test-profile*/

# Optional local AI tooling
# .codex/
# .codebuddy/

# Operating system and editor files
.DS_Store
Thumbs.db
.vscode/
.idea/
```

如果确定不需要把本地 AI 工具配置上传，可以取消最后两行的注释：

```gitignore
.codex/
.codebuddy/
```

## 三、建议上传的内容

以下内容属于项目源码、配置、文档或依赖锁定信息，建议上传：

- `client/src/`
- `server/src/`
- `shared/`
- `mcp-server/src/`
- `scripts/`
- 根目录及各子项目的 `package.json`
- `package-lock.json`
- 各目录下的 `tsconfig.json`
- `README.md`
- `PROJECT_GUIDE.md`
- `mcp-server/README.md`
- `openspec/`
- `.env.example`
- `.gitignore`

`工程实现问题分析.md` 和 `crypto_long_short_historical_data.md` 属于项目文档，不是运行必需文件。是否上传取决于是否希望公开这些内容。

## 四、初始化本地 Git 仓库

在 PowerShell 中执行：

```powershell
cd E:\AI\cavas\openspec\stock

git init
git branch -M main
git add .
git status
```

执行 `git status` 后，确认以下内容没有出现在待提交列表中：

- `node_modules/`
- `dist/`
- `data/cache/`
- `data/bitcoin/`
- `data/snapshots/`
- `data/stock数据.zip`
- `chrome-test-profile*/`
- `.env`
- `*.log`

## 五、提交代码

```powershell
git commit -m "Initial commit"
```

如果 Git 提示没有配置用户信息，先执行：

```powershell
git config --global user.name "你的 GitHub 用户名"
git config --global user.email "你的 GitHub 邮箱"
```

然后重新执行提交命令。

## 六、创建 GitHub 仓库并推送

在 GitHub 新建一个空仓库，例如 `stock-dashboard`。首次创建时不要勾选 README、`.gitignore` 或 License，避免产生首次合并冲突。

将远程仓库绑定到本地：

```powershell
git remote add origin https://github.com/你的用户名/stock-dashboard.git
```

推送 `main` 分支：

```powershell
git push -u origin main
```

GitHub 不再支持使用账号密码进行 HTTPS 推送。Windows 上通常可以使用 Git Credential Manager 完成浏览器登录；也可以改用 SSH 地址：

```powershell
git remote set-url origin git@github.com:你的用户名/stock-dashboard.git
git push -u origin main
```

## 七、如果必须保存大 ZIP 文件

不建议把 `data/stock数据.zip` 直接放进普通 Git 历史。如果必须版本化，可以使用 Git LFS：

```powershell
git lfs install
git lfs track "data/stock数据.zip"
git add .gitattributes data/stock数据.zip
git commit -m "Track stock data archive with Git LFS"
git push
```

Git LFS 会占用 GitHub 的存储和带宽额度。对于本项目，更适合把该 ZIP 文件留在本地，或作为 GitHub Release 附件单独发布。

## 八、上传后的基本检查

```powershell
git status
git remote -v
git log --oneline -1
```

然后在 GitHub 页面确认源码、文档和配置文件已上传，同时确认没有出现本地缓存、浏览器配置、日志、密钥或大 ZIP 文件。
