# KnowFerry · 知迁

**Switch computers without teaching your AI all over again.**

[简体中文](README.md) · [Installation and usage](docs/GUIDE.en.md) · [Release notes](RELEASE.md) · [Field acceptance](docs/ACCEPTANCE.md)

**Beta 1 · Windows x64 · Chinese interface · MIT**

KnowFerry is a personal knowledge library for Windows and Codex. Save a working preference on one PC and ask Codex to use it in a new session on another. Choose your local sync folder. The library encrypts, signs, verifies and merges entries. Your existing sync client transfers the files between PCs.

**Field verification** covered two physical Windows PCs using a Baidu Netdisk sync folder. A new Codex session used the integration skill to retrieve and apply a shared note from the other PC. Other sync methods remain unverified.

![First-run panel showing the create and join options](docs/images/setup.png)

## Quick start

Open **Releases → v0.1.0-beta.1 → Assets** on GitHub. Download **`knowferry-v0.1.0-beta.1-windows-x64.zip`**. The source archive and `SHA256SUMS.txt` are listed alongside it. After extraction, open `START-HERE.html` for an illustrated offline guide.

1. **Pick a folder.** Create a dedicated folder such as `MyNotes` in a space that already syncs both ways. Keep files available locally. An ordinary local folder works for one PC only.
2. **First PC.** Extract the complete Windows archive outside the sync folder. Double-click `Start.cmd`. Select **新建知识库** (Create), choose `MyNotes` and confirm. If you need Node.js 24, use the x64 MSI from the [official download directory](https://nodejs.org/download/release/latest-v24.x/).
3. **Second PC.** Wait for `MyNotes\OpenKnowledge-Beta\space.bin` to arrive. Open the same release, select **加入已有知识库** (Join), choose `MyNotes` and enter the pairing code displayed on the first PC. Local paths may differ.
4. **Connect Codex.** Select **安装接入 Skill** (Install integration skill) on each PC where you want to use it. Try this in a new session.

> Use open-knowledge-beta to read agent/atlas and tell me what this fictional assistant can do.

KnowFerry keeps the `OpenKnowledge-Beta` folder and `open-knowledge-beta` skill ID for compatibility. Existing RC2 users can keep their pairing.

The worker starts when you sign in to Windows and continues when the panel closes. See the [illustrated guide](docs/GUIDE.en.md) for pairing, conflict handling, pause and rollback.

## Scope

| Content | What Beta 1 does |
| --- | --- |
| Agent descriptions, memory notes and Skill descriptions | Syncs text entered through the panel. Codex reads a selected local copy on request. |
| Tools and plugins | Shows detected versions and pending actions. Only reviewed components can be restored. This release covers standalone 7zr 26.06 only. |
| Chats, account credentials and global settings | The app does not import these automatically or turn shared text into installed code. |

Each Windows user can configure one library. There is no in-panel folder switch after setup. Direct network shares are unsupported. The skill does not automatically load the entire library into every conversation.

## Before you pair

- The long-lived pairing code grants read and write access. Use trusted PCs only. Local rollback cannot revoke a shared code.
- Exchange files are encrypted. Current local notes and backups are plaintext. No project telemetry is enabled. Content requested through Codex may reach the configured model service.
- This is an independent community project. Obtain external software from its respective publisher. The archives contain no third-party executables.

[Privacy and permissions](PRIVACY.md) · [Third-party components and downloads](THIRD_PARTY.md) · [MIT license](LICENSE)
