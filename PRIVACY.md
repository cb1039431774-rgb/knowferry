# 知迁 KnowFerry · 隐私、网络和权限 / Privacy, networking and permissions

## 中文

为保留已有配对，知迁沿用 `OpenKnowledge-Beta` 目录和 `open-knowledge-beta` 接入 Skill 标识。请勿手动重命名这些目录。

程序默认没有统计、崩溃上报、开发者服务器、自动更新或云端管理接口。后台没有管理端口。打开控制面板时，程序临时监听本机 `127.0.0.1` 的随机端口，核对来源和窗口凭证。页面定期向本机刷新。没有有效请求约 15 分钟后面板服务退出。请勿分享面板地址，注意浏览器扩展和历史同步。

| 位置 | 用途与可见内容 |
| --- | --- |
| `%USERPROFILE%\AppData\Local\OpenKnowledge-Beta` | 应用副本、目录登记、本机编号、登录项校验记录、心跳、清单和测试回执。Windows 当前用户 DPAPI 保护配对材料。**本地正文、备份、工具文件及部分元数据为明文**。具备本用户权限的程序仍可能读取它们。 |
| 上述目录的 `data`、`catalog`、`sources`、`active` | 当前条目、备份、核对记录、加密历史、组件清单、已核准的原始工具和隔离恢复副本。资料变更保留历史。 |
| 选择的同步目录下的 `OpenKnowledge-Beta` | 空间标识、条目、清单、按需导入的工具分块及回执。文件内容经 AES-256-GCM 加密并用 Ed25519 签名。文件数量、类型、长度、时间与变更频率可能对同步服务可见。 |
| 当前用户的 Windows 启动文件夹 | 安装时创建独立的 `OpenKnowledge-Beta.lnk`。回退仅移走与本机登记匹配的快捷方式。 |
| `%USERPROFILE%\.agents\skills\open-knowledge-beta` | 仅在面板确认后安装接入说明。请求 Codex 读取时，所选内容可能发往宿主配置的模型服务。请先确认权限。 |

- 后台约每 15 秒核对资料及清单。仅读取用户目录下 `.codex/plugins/cache` 的目录层级和清单文件元数据、`bin` 和 `.local/bin` 的可执行文件元数据及本机 Node 版本。未知名称仅在本机映射，对端收到稳定的散列编号、版本和变动指纹。编号可能被猜出，不能视为彻底匿名。不会主动采集账号、命令参数、聊天或整个工作区。仅同步用户在面板录入的正文，请自行脱敏，基础过滤无法发现所有隐私内容。
- 同步客户端独立运行，能访问所选目录并依照自己的设置联网。访问官方安装链接会连接相应网站。用户自行取得并选择的 7zr 仅在配方核验通过后用于固定样例。插件、商业软件和未知程序不会自动取得、授权或运行。
- 同一空间的设备共享读写与签名能力。配对码长期有效，持有人拥有等同权限。回执证明配对端程序处理了记录，无法独立证明物理身份。回退、删文件或撤销共享都不能收回已有副本与配对码。泄露时请暂停各端，收紧访问并弃用旧空间。
- 暂停和回退会保留本机和同步历史，无自动清理。需要彻底移除时先回退，核对备份和其他设备，分别处理本机专用目录、同步客户端副本、版本历史与回收站。勿删除无关库或将本机备份同步给其他设备。

## English

KnowFerry retains the `OpenKnowledge-Beta` folder and `open-knowledge-beta` skill ID for existing pairings. Keep these names unchanged.

No analytics, crash reporting, developer endpoint, automatic updates or cloud management interface is enabled. The worker has no management listener. Opening the panel starts a random loopback port on `127.0.0.1` with origin checks and a per-window credential. It closes after about 15 minutes without authenticated requests. Keep the URL private. Consider browser extensions and history sync.

- The local folder `%USERPROFILE%\AppData\Local\OpenKnowledge-Beta` contains the app, configuration, device ID, startup records, status, inventory and receipts. Windows CurrentUser DPAPI protects the pairing material. **Current notes, backups, tool files and some metadata are plaintext locally.** Other processes running as your Windows user can access them. The data, catalog, sources and active folders also retain local history, original approved tools and isolated copies.
- The selected sync folder gets an `OpenKnowledge-Beta` subfolder with an encrypted space marker, entries, inventories, approved tool chunks and receipts. AES-256-GCM and Ed25519 protect content. File count, type, size, times and change frequency may be visible to the sync provider.
- Setup creates a per-user Startup shortcut named `OpenKnowledge-Beta.lnk`. Rollback moves only a matching registered link. The optional Codex integration writes to `%USERPROFILE%\.agents\skills\open-knowledge-beta` after confirmation. Content you ask Codex to read can reach the host's model service.
- About every 15 seconds the worker checks the library, Node version, plugin cache layout and manifest metadata in `.codex/plugins/cache`, plus executable metadata in `bin` and `.local/bin` under the user profile. Unknown names are mapped locally to stable hashed IDs. Other installations receive IDs, versions and change fingerprints. Such IDs may be guessable. The worker does not collect accounts, command arguments, chats or entire workspaces. Remove sensitive details before entering notes. Filters cannot guarantee redaction.
- Your independent sync client controls transport. Official download links contact their respective sites when opened. Only the verified 7zr recipe may run the fixed sample checks. Plugins, commercial applications and unknown tools are not installed or activated automatically.
- Paired devices share read, write and signing authority. The code stays valid. A receipt establishes application-level processing without proving physical identity. If the code leaks, pause every installation, restrict access and retire the space. Removing files or rolling back cannot revoke existing copies or codes.
- Local and shared histories persist after pause and rollback. For full removal, roll back first, check backups and other PCs, then review local storage, synced copies, provider version history and trash separately. Keep local backups off the shared folder.
