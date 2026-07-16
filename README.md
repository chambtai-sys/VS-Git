# VS Git (IDE) — Web-Based Git Client 🚀

```text
 __      __ _____    _____  _  _
 \ \    / // ____|  / ____|(_)| |
  \ \  / /| (___   | |  __  _ | |_
   \ \/ /  \___ \  | | |_ || || __|
    \  /   ____) | | |__| || || |_
     \/   |_____/   \_____||_| \__|  [BETA]
```

**VS Git** is a lightweight, responsive, full-featured web-based IDE designed specifically to visualize and interact with your Git repositories. Bringing the native-feeling developer experience of VS Code's Source Control directly into your web browser, VS Git also packs an integrated Git CLI Console and a modern web code editor for real-time file management.

Whether you're staging changes, comparing line-by-line colored diffs, writing commit messages, browsing repository histories, or executing raw Git commands, VS Git provides an unparalleled visual client experience.

---

## ✨ Features

- **📂 Interactive File Explorer**:
  - View full workspace directory tree.
  - Create new files and folders dynamically.
  - Open files in the built-in editor or permanently delete files.
  - Color-coded indicators highlight modified (M), untracked (U), and deleted (D) files.

- **📝 Live Code Editor**:
  - Full-featured workspace text editor with real-time dynamic line numbers.
  - Auto-scrolling synchronization and full keyboard support.
  - Instantly save modifications back to your local repository workspace.

- **🌿 VS Code Style Source Control (Git)**:
  - Separate sections for **Staged Changes** and **Changes / Untracked**.
  - One-click Stage (`+`) and Unstage (`-`) buttons.
  - One-click Discard/Restore (`↺`) to revert uncommitted local file modifications.
  - Built-in commit panel with multi-line commit message input.

- **🔍 Line-by-Line Colored Diff Viewer**:
  - Beautiful, syntax-enhanced visual diff comparing current edits with the Git index.
  - Green-colored highlight additions and red-colored highlight deletions.
  - Interactive toolbar to stage, unstage, or discard the target file's changes on-the-fly.

- **📜 Repository Commit History**:
  - Seamlessly browse through previous commits (`git log`).
  - View details such as commit hash, relative timestamp, author name, and message.
  - Click on any commit in the history sidebar to inspect details directly in the console.

- **💻 Integrated Git Terminal / Console**:
  - Execute custom Git commands (`git branch`, `git status`, `git checkout`, etc.) directly from the browser.
  - Real-time command-line response logs with automatic stdout and stderr capture.
  - Auto-updates the workspace UI immediately upon completion of commands that modify repository state.

- **🎨 High-Fidelity UI/UX**:
  - Gorgeous VS Code Dark Modern themed layout with responsive activity tabs and status bar indicators.

---

## 🛠️ Quick Start

### 1. Prerequisites
- **Node.js** (v18 or higher recommended)
- **Git** installed on the host system

### 2. Installation
Clone your workspace or copy the directory, then install the Express dependencies:
```bash
npm install
```

### 3. Launching VS Git
To start the server, execute the following command in the repository root:
```bash
npm start
```

By default, the server runs at **[http://localhost:3000](http://localhost:3000)**. Open your favorite web browser and start managing your repository with beautiful interactive visualizations!

---

## 📂 API Reference

VS Git is powered by a robust Express backend API that interfaces directly with your system's Git binary:

- **Git Commands**:
  - `GET /api/status` - Gets the porcelain output of the current git status.
  - `GET /api/log` - Retrieves the commit log with custom formattings.
  - `GET /api/diff` - Retrieves the active diff for unstaged or staged files.
  - `POST /api/add` - Stages a single file or stages all changes.
  - `POST /api/restore` - Unstages or discards file changes using `git restore`.
  - `POST /api/commit` - Commits staged modifications with a message.
  - `POST /api/run-git` - Run custom Git commands through child processes safely.

- **Workspace File Management**:
  - `GET /api/files` - Lists all recursive workspace files (excluding `.git` and `node_modules`).
  - `GET /api/file` - Reads file content.
  - `POST /api/file` - Overwrites file content.
  - `POST /api/file/create` - Creates empty new files.
  - `POST /api/file/delete` - Deletes files.

---

## 📜 MIT License

This project is licensed under the terms of the MIT License. See the [LICENSE](./LICENSE) file for details.

---

<p align="center">
  Made with ❤️ by VS Git Contributors.
</p>
