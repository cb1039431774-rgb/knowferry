# 知迁 KnowFerry · Beta 1

**换一台电脑，不必重新教一遍 AI。**

**v0.1.0-beta.1 · Windows x64 · 预发布版 / Pre-release**

## 中文

在一台电脑上保存一条经验，换到另一台电脑后，可以在新的 Codex 会话中要求接入 Skill 读取并应用这条经验。

知迁延续已验收的 RC2 同步协议、数据格式及配对，保留 `OpenKnowledge-Beta` 目录和 `open-knowledge-beta` 接入 Skill 标识。已使用 RC2 的用户无需重新安装或配对。

- 在本机中文面板选择自定义同步目录、配对设备、查看同步状态与冲突，或暂停和恢复同步。
- 已有同步客户端负责跨电脑传送加密文件。**百度网盘同步空间已完成两台实体 Windows 电脑的实测。其他同步方式尚未验证。**
- 接入 Skill 按需读取指定共享条目。程序不会自动导入聊天记录、加载整库或安装资料中描述的 Agent 和 Skill。
- 工具恢复仅限已审核支持的组件。本版仅支持独立的 **7zr 26.06**，需从官方取得初始副本。双机现场验收覆盖共享资料的读取与应用，未验证跨机工具恢复。

### 安装

展开下方 **Assets**，下载 `knowferry-v0.1.0-beta.1-windows-x64.zip`，解压到同步目录之外，双击 `Start.cmd`。需要 Node.js 24。图文教程见压缩包内的 `START-HERE.html`。点「安装接入 Skill」后，在新 Codex 会话中试试“请用 open-knowledge-beta 只读取 agent/atlas，说明这个虚构助手的用途”。

默认不向项目开发者回传资料。本机正文和备份为明文。配对码具有长期读写权限，请勿公开。需要停用时，在面板底部选择「安全回退」，资料和同步历史会保留。

## English

**Switch computers without teaching your AI all over again.**

Save a note on one PC, then ask the integration skill to retrieve and apply it in a new Codex session on another PC.

KnowFerry keeps the RC2 protocol, data format, `OpenKnowledge-Beta` folder and `open-knowledge-beta` skill ID. Existing RC2 users can keep their installation and pairing.

- Choose a custom local folder, pair devices, inspect conflicts and pause or resume sync in a Chinese-language panel.
- Your sync client transfers encrypted files. **Field verification covered two physical Windows PCs using Baidu Netdisk. Other sync methods remain unverified.**
- The integration skill reads selected entries on request. It does not import chat history, load the entire library automatically or install Agents and Skills described in notes.
- Restoration is restricted to reviewed components. Only standalone **7zr 26.06** is supported in this release. Obtain the initial copy from the official source. The two-PC check covered shared notes and did not verify tool restoration between PCs.

### Install

Under **Assets**, download `knowferry-v0.1.0-beta.1-windows-x64.zip`, extract it outside the sync folder and double-click `Start.cmd`. Node.js 24 is required. See `START-HERE.html` in the archive for illustrated instructions. Install the integration skill from the panel and ask it to read the fictional entry `agent/atlas` in a new Codex session.

The project collects no telemetry. Local notes and backups are plaintext. Keep the long-lived pairing code private. Select **安全回退** to disable the worker while preserving data and history.

### Files

- `knowferry-v0.1.0-beta.1-windows-x64.zip` — Windows 运行包 / Windows application
- `knowferry-v0.1.0-beta.1-source.zip` — 完整源码和文档 / Source and documentation
- `SHA256SUMS.txt` — 两份压缩包的 SHA-256 / SHA-256 checksums for both archives
