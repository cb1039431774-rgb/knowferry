# 知迁 KnowFerry · 第三方组件与许可 / Third-party notices

核对日期 / Reviewed on 2026-12-30

本项目的 [LICENSE](LICENSE) 适用于自有代码、接入 Skill、文档与虚构示例。发布包不附带 npm 依赖、第三方程序、插件、模型或字体文件。以下组件由用户另行取得，保留各自条款。产品名仅用于说明兼容性。

The project [LICENSE](LICENSE) covers its own code, integration skill, documentation and fictional examples. The release bundles no npm dependencies, third-party executables, plugins, models or font files. Separately obtained components keep their own terms. Product names identify compatibility only.

## 必需环境 / Required environment

| 组件 / Component | 用途、来源与限制 / Use, source and limits |
| --- | --- |
| Node.js 24 LTS x64 | 从 [Node.js 官方目录](https://nodejs.org/download/release/latest-v24.x/)选择 Windows `-x64.msi` 安装程序。项目调用内置模块，无须运行 npm。Node.js 自有部分采用 MIT 许可，外部库有独立条款。见 [Node.js 24.24.0 许可与署名](https://github.com/nodejs/node/blob/v24.24.0/LICENSE)及[版本周期](https://nodejs.org/en/about/previous-releases)。<br>Use the official Windows x64 MSI. Only built-in modules are required. The Node.js contributors license their code under MIT. Its external libraries have separate notices in the linked license file. |
| Windows x64 | 使用本机授权的 Windows、Windows PowerShell、.NET、Shell 与浏览器。目录选择和登录启动在本地进行。[DPAPI CurrentUser](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.dataprotectionscope?view=netframework-4.8.1) 将密钥保护关联到当前用户。同一用户权限下的其他程序也可能解密。参见 [Microsoft 许可条款](https://www.microsoft.com/en-us/useterms)。<br>Use separately licensed Windows, Windows PowerShell, .NET, shell and browser components. Folder selection and login startup are local. CurrentUser protection also permits other processes running as that user to unprotect data. |
| 系统字体 / System fonts | 界面使用设备已有字体。依照 [Microsoft 字体常见问题](https://learn.microsoft.com/en-us/typography/fonts/font-faq)，显示文字和再分发字体文件的权限不同。<br>The browser renders text using installed fonts. Display rights do not imply permission to redistribute the font files. |

## 可选工具 / Optional tool

**Igor Pavlov · 7zr.exe 26.06 · Windows x86**  
仅用于 7z 归档，需要能运行 x86 程序的 x64 Windows。按 [7-Zip 官方下载页](https://www.7-zip.org/download.html)选择 [26.06 独立程序](https://github.com/ip7z/7zip/releases/download/26.06/7zr.exe)，无需安装整套 7-Zip。检查[上游发布摘要](https://github.com/ip7z/7zip/releases/expanded_assets/26.06)后，按控制面板提示使用。仅在本人信任的配对设备之间加密传递。遇到其他版本、长度或摘要不符时，保留原件并停止导入和执行。

For 7z archives only. Use x64 Windows with x86 support. Obtain the standalone executable from the official release linked above. Check the upstream digest and follow the control panel instructions. Transfer encrypted copies only between your own trusted, paired devices. Keep the original and stop before importing or executing a different version or a mismatched file.

| 文件 / File | 字节 / Bytes | SHA-256 |
| --- | ---: | --- |
| `7zr.exe` | 600064 | `e80db2dad715a6c5adabe292d31ed54e11f4e9b99ca349827b50573b175891bc` |

[LZMA SDK 官方许可](https://www.7-zip.org/sdk.html)列出精简版 7zr，声明 SDK 为公有领域，允许复制、修改、商用和分发原始 SDK 代码及编译件。完整 [7-Zip 26.06 源码许可](https://github.com/ip7z/7zip/blob/26.06/DOC/License.txt)另含 LGPL、BSD 和 unRAR 限制。此配方只适用于上表文件。公开包仅提供配方。

The LZMA SDK page lists the reduced 7zr tool and places the SDK in the public domain, allowing copying, modification, commercial use and distribution of original SDK source and compiled code. The full 7-Zip source has separate LGPL, BSD and unRAR conditions. This recipe covers only the file above. The public package ships just the recipe.

## 可选集成与网络 / Optional integrations and network access

- **Codex** 由用户另行安装。使用接入 Skill 前，检查宿主权限和允许发送给模型的内容。参见 [Skill 文档](https://developers.openai.com/codex/skills/)和[适用服务条款](https://openai.com/policies/terms-of-use/)。企业用户应核对组织协议。
- **同步客户端与插件** 由用户按供应商条款自行安装、登录及更新。同步客户端可访问所选目录，并按其设置传输文件。打开官方下载链接会连接对应网站。工具清单中的名称或版本不授予安装、商用或再分发权。新增配方前需核对来源、版本、完整性、许可、署名、数据访问、网络行为及更新方式。

Install Codex separately. Check host permissions and the content you permit the model to receive before invoking the skill. See the linked skill documentation and service terms, or your organization’s agreement. Obtain, sign in to and update sync clients and plugins under their vendors’ terms. Your sync client can read the selected folder and transfer files under its settings. Opening official download links contacts the linked sites. An inventory entry grants no installation, commercial use or redistribution rights. Review source, version, integrity, licensing, attribution, data access, network activity and updates before adding a recipe.
