# KnowFerry (知迁) user guide

[简体中文](GUIDE.zh-CN.md) · [Release notes](../RELEASE.md) · [Requirements and official downloads](../THIRD_PARTY.md) · [MIT license](../LICENSE)

**Switch computers without teaching your AI all over again.**

Save a working preference as a memory on one PC. Ask Codex to read and apply it in a new session on another. KnowFerry encrypts, verifies and merges entries. Your existing sync client transfers files between PCs.

**Already using the earlier Beta?** You can keep using it without reinstalling or pairing again. To preserve existing pairings and Codex integration settings, KnowFerry keeps the folder name `OpenKnowledge-Beta` and the skill ID `open-knowledge-beta`. Leave those names unchanged. Older panels may still display the previous product name.

**First-time setup** requires Windows x64 and Node.js 24. For use across two PCs you control, set up your sync client on both. Check that the same folder is writable on both PCs and its files are fully downloaded. A regular local folder works for a single-PC trial. The panel uses Chinese. The labels below match the buttons on screen.

## 1. Install and create a library

Open **Releases** in the `knowferry` repository on GitHub. Find `v0.1.0-beta.1`, marked **Pre-release**. Expand **Assets** and download the Windows package, `knowferry-v0.1.0-beta.1-windows-x64.zip`.

![Create a new library on the first PC](images/setup.png)

1. On PC A, **extract the entire archive** to a local folder outside your sync folder. Double-click `Start.cmd` to open the panel in your default browser. Keep the panel URL private.
2. If prompted for Node.js 24, open the official download page and select the Windows installer ending in `-x64.msi`. Use the default location, then open `Start.cmd` again. The launcher checks the standard installation first and can also use an accessible, compatible Codex runtime.
3. Select **新建知识库** (Create library), then **选择文件夹** (Choose folder). For example, create a dedicated folder called `MyNotes` in your sync space and select it. Avoid drive roots, network paths, links, the extracted program folder and Codex settings folders.
4. Select **安装并新建知识库** (Install and create). Check the last check time, sign-in startup and folder in **同步概览** (Overview). Look for the fictional agent `atlas` under **资料库 → Agent**.

The panel creates `MyNotes\OpenKnowledge-Beta` for encrypted exchange files. When creating a library, choose a dedicated folder to keep files from other libraries separate. Each Windows user can set up one space. You cannot switch folders from the panel after setup.

**Field verification** covered two physical Windows PCs using a Baidu Netdisk sync folder. In a new Codex session on one PC, the integration skill retrieved and applied a shared note from the other PC on request. Other cloud drives, NAS systems and sync methods remain unverified. See the [redacted field report](ACCEPTANCE.md).

Local files live in `%USERPROFILE%\AppData\Local\OpenKnowledge-Beta`. Paste that path into the File Explorer address bar to open it. **Local notes and backups are readable as plain text.** Protect your Windows account and keep this folder out of sync storage.

## 2. Pair a second PC

1. Wait for `MyNotes\OpenKnowledge-Beta\space.bin` to download fully on PC B. Drive letters can differ.
2. Extract the same release on B and open `Start.cmd`. Select **加入已有知识库** (Join library). Choose `MyNotes`, the **parent** of `OpenKnowledge-Beta`.
3. On A, select **查看配对码** (Show pairing code). Type the entire code directly into B and select **安装并配对** (Install and pair). On A, select **隐藏配对码** (Hide code).
4. Wait for both background checks. Open `atlas` on B and compare the text. If verification fails, check the parent folder, download status and code. Keep the files in place and avoid creating a second library.

![Join the library on the second PC with a blank code field](images/join.png)

**The code grants read and write access to the library.** The display hides after about a minute. The code stays valid. Keep it off screenshots, chat, synced clipboards and shared storage. If you suspect exposure, pause each PC, restrict access to the shared folder and stop adding material to that space. Rolling back a PC does not revoke the code.

## 3. Everyday use

Once configured, the background worker starts at Windows sign-in and normally checks about every 15 seconds. You can close the page. To reopen it, double-click `app\Start.cmd` in the local folder above. Transfer time also depends on your sync client.

- Under **资料库** (Library), choose **Agent**, **长期记忆** (Long-term memory) or **Skill**. Select **新增资料** (Add), enter an ID and text, then **保存资料** (Save). Use **查看 / 编辑** (View or edit) to change the text. IDs start with a lowercase English letter and contain up to 40 lowercase letters, digits or hyphens. Each entry holds up to 4,000 characters. A library holds up to 600 entries.
- Entries are reference text. Saving an Agent or Skill description leaves Codex settings and installed software unchanged. Keep accounts, passwords, keys, private paths and sensitive business information out of entries.
- **暂停同步** (Pause) stops exchanges on this PC. You can save edits locally while paused. Select **恢复同步** (Resume) to exchange changes again. Other PCs and your sync client run independently.

![Unsaved example using a fictional travel note](images/note.png)

| Panel label | Meaning |
| --- | --- |
| 已连接本机 / 本机最近检查 | Local panel connection and latest worker check time. Read any accompanying warning. |
| 本轮投递 / 收到 / 应用 / 拦截 | Written to the local sync folder, received, applied locally or blocked in the latest check. These counts can include verification messages. |
| 已接入设备 | Devices whose inventories have arrived and when those inventories last changed. Open the entry on the other PC to confirm delivery. |
| 后台未运行 / 本机未连接 | Worker stopped or local connection lost. Check your folder, free space and sign-in startup. Reopen the panel and select Resume if needed. Preserve originals if the panel reports changes or blocked files. |

## 4. Resolve a conflict

Open **冲突** (Conflicts) and compare device IDs, versions and text. To combine details from both, keep the text you need in a safe local file first. Select **采用这个版本** (Use this version) and confirm. Once both PCs receive the result, add any missing details through **查看 / 编辑**. If versions changed, refresh and compare again. Leave files in the sync folder intact.

## 5. Tools and plugins

**工具** (Tools) and **插件** (Plugins) show detected versions and device records. Open **工具待办** (Tool tasks) for reasons. **待审核** means no matching approved installation rule is available. Handle authorization and sign-in in the original application. Unknown names may appear as anonymous IDs on other PCs. Inventory records alone cannot confirm installation, activation or licensing.

This release supports on-demand restoration of standalone **7zr 26.06** on Windows x64 with x86 support. The Baidu Netdisk field check did not cover cross-PC tool restoration.

1. On A, select **恢复并核验工具** (Restore and verify). If neither PC has a copy, obtain the approved version from the [official source](../THIRD_PARTY.md) and select `7zr.exe` in the file dialog. Stop if the version or file check fails.
2. Wait for A to verify the tool and for B to show an available copy. Select **恢复并核验工具** on B. The program verifies the file, compresses a fixed sample, tests the archive and checks the extracted bytes. Allow the client to finish if files are still arriving.
3. Check B’s latest action and time. **复用本机文件** means a local copy was reused. For a cross-PC restore, look for **从配对端恢复** on B and a restore receipt on A.

## 6. Read an entry in Codex

Install Codex on each PC where you want to use this feature. The first time you connect it, select **安装接入 Skill** (Install integration skill) in KnowFerry and confirm. The skill goes in `%USERPROFILE%\.agents\skills\open-knowledge-beta`. An existing folder with that name is preserved. If you already have the skill, go straight to a new Codex session and try this request.

> Use open-knowledge-beta to read only agent/atlas from my local library. Tell me what this fictional assistant does.

To share a preference, create a memory named `travel-notes` with the text “Start with the date and location, then give one observation.” Once the second panel shows the new note, open a new Codex session on that PC.

> Use open-knowledge-beta to read only memory/travel-notes. Apply the format to this fictional entry. “On May 6, I saw a swallow flying home by the lake.”

Request only content you allow the model to see. Use `agent`, `memory` or `skill` followed by a slash and the ID. The skill reads the local copy on request. Use the panel for edits and restoration.

## 7. Check two physical PCs

Use fictional entries to check your own setup. The [redacted field report](ACCEPTANCE.md) covers retrieving and applying a shared note over Baidu Netdisk.

1. On A, under **已接入设备**, select **发起双机核对** (Start two-PC check). Wait for a fresh reply. Compare its device ID with the local ID shown on B. This confirms a request and a reply.
2. On A, add a memory with the ID `trip-a` and a unique fictional phrase. Close A’s panel. Open the entry on B and compare the full text.
3. On B, add `trip-b` and open it on A. If using Codex, read the other PC’s entry in a new session on each PC. For tool recovery, complete section 5 and check the receipt.
4. Record the two PCs, time, client version, actual results and any missing checks. Omit pairing codes and private paths. Two folders on one PC cannot establish cross-PC delivery.

## 8. Roll back or update manually

**Disable this PC.** Select **安全回退** (Safe rollback) at the bottom of the panel and confirm. Wait for **已回退** (Rolled back). This stops the worker, moves the matching sign-in shortcut aside and isolates restored tools and the unmodified integration skill installed by this release. Local records, history and sync files remain. Preserve and inspect any files reported as modified. To enable the PC again, select **恢复同步** and reinstall the integration skill or restore tools as needed.

If pairing data or local notes cannot be read, keep the local directory and backups intact. Select **安全回退** in the recovery view.

**Interface example.** The image shows the previously verified rollback state in the updated KnowFerry interface. No new test was performed for this illustration.

![Example of the recovery view after disabling the worker](images/rollback.png)

**Manual updates.** You can skip these steps for the name change. For a future update, proceed one PC at a time only when the new release explicitly supports your existing data format.

1. Perform safe rollback and close every panel. Back up the entire local folder to a secure location outside sync storage. The key is protected for the current Windows user. Use pairing to add other PCs.
2. In the local folder, rename the old `app` to an unused name such as `app-previous`. Create a new empty `app` folder.
3. From the verified release, copy `Start.cmd`, `panel.mjs`, `worker.mjs` and the full `engine`, `web` and `skill` folders into the new `app`. Leave existing data and settings in place.
4. Open the new `app\Start.cmd`, check the folder and records, then select **恢复同步**. If the new program fails to open, keep sync disabled, close the panel, rename the new `app` and rename the old program folder back to `app`. If the data format has changed, preserve both copies and follow the release’s recovery instructions before running an older program.
