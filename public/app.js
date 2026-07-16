// Global State
let activeFile = null;
let activeFileContent = '';
let currentDiffFile = null;
let currentDiffStaged = false;
let workspaceFiles = [];
let gitStatusFiles = [];
let gitLogCommits = [];

// DOM Elements
const fileListEl = document.getElementById('file-list');
const gitBadgeEl = document.getElementById('git-badge');
const gitStagedListEl = document.getElementById('git-staged-list');
const gitUnstagedListEl = document.getElementById('git-unstaged-list');
const gitLogListEl = document.getElementById('git-log-list');
const welcomePaneEl = document.getElementById('welcome-pane');
const editorPaneEl = document.getElementById('editor-pane');
const diffPaneEl = document.getElementById('diff-pane');
const editorTextareaEl = document.getElementById('editor-textarea');
const editorFileInfoEl = document.getElementById('editor-file-info');
const diffFileInfoEl = document.getElementById('diff-file-info');
const diffContentEl = document.getElementById('diff-content');
const diffActionButtonsEl = document.getElementById('diff-action-buttons');
const lineNumbersEl = document.getElementById('line-numbers');
const terminalOutputEl = document.getElementById('terminal-output');
const terminalInputEl = document.getElementById('terminal-input');
const commitMsgEl = document.getElementById('commit-msg');
const stagedCountEl = document.getElementById('staged-count');
const unstagedCountEl = document.getElementById('unstaged-count');
const currentBranchEl = document.getElementById('current-branch');
const statusBarMsgEl = document.getElementById('statusBarMsg');

// Initial setup on window load
window.addEventListener('DOMContentLoaded', () => {
  refreshAll();

  // Update line numbers as user types in textarea
  editorTextareaEl.addEventListener('input', updateLineNumbers);
  editorTextareaEl.addEventListener('scroll', () => {
    lineNumbersEl.scrollTop = editorTextareaEl.scrollTop;
  });
});

// Refresh all IDE components
async function refreshAll() {
  const refreshIcon = document.getElementById('refresh-icon');
  if (refreshIcon) refreshIcon.classList.add('fa-spin');

  showStatus('Refreshing workspace...');
  await Promise.all([
    fetchBranchName(),
    fetchWorkspaceFiles(),
    fetchGitStatus(),
    fetchGitLog()
  ]);

  if (refreshIcon) refreshIcon.classList.remove('fa-spin');
  showStatus('Workspace updated');
}

function showStatus(msg) {
  if (statusBarMsgEl) {
    statusBarMsgEl.textContent = msg;
  }
}

// Sidebar Tab switching
function switchSidebarTab(tabName) {
  // Hide all sidebar views
  document.getElementById('sidebar-explorer').classList.add('hidden');
  document.getElementById('sidebar-git').classList.add('hidden');
  document.getElementById('sidebar-log').classList.add('hidden');

  // Remove active styling from all activity buttons
  document.getElementById('btn-tab-explorer').className = "w-10 h-10 rounded flex items-center justify-center text-gray-400 hover:text-white hover:bg-[#2d2d2d] transition";
  document.getElementById('btn-tab-git').className = "w-10 h-10 rounded flex items-center justify-center text-gray-400 hover:text-white hover:bg-[#2d2d2d] relative transition";
  document.getElementById('btn-tab-log').className = "w-10 h-10 rounded flex items-center justify-center text-gray-400 hover:text-white hover:bg-[#2d2d2d] transition";

  // Show target sidebar and set active button style
  if (tabName === 'explorer') {
    document.getElementById('sidebar-explorer').classList.remove('hidden');
    document.getElementById('btn-tab-explorer').className = "w-10 h-10 rounded flex items-center justify-center text-white bg-[#2d2d2d] hover:bg-[#333] transition";
  } else if (tabName === 'git') {
    document.getElementById('sidebar-git').classList.remove('hidden');
    document.getElementById('btn-tab-git').className = "w-10 h-10 rounded flex items-center justify-center text-white bg-[#2d2d2d] hover:bg-[#333] relative transition";
  } else if (tabName === 'log') {
    document.getElementById('sidebar-log').classList.remove('hidden');
    document.getElementById('btn-tab-log').className = "w-10 h-10 rounded flex items-center justify-center text-white bg-[#2d2d2d] hover:bg-[#333] transition";
  }
}

// Fetch current active Git branch
async function fetchBranchName() {
  try {
    const res = await fetch('/api/run-git', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'git branch --show-current' })
    });
    const data = await res.json();
    if (data.success && data.stdout.trim()) {
      currentBranchEl.textContent = data.stdout.trim();
    } else {
      currentBranchEl.textContent = 'detached/unknown';
    }
  } catch (err) {
    currentBranchEl.textContent = 'error';
  }
}

// Fetch files list from workspace
async function fetchWorkspaceFiles() {
  try {
    const res = await fetch('/api/files');
    const data = await res.json();
    workspaceFiles = data.files || [];
    renderWorkspaceFiles();
  } catch (err) {
    fileListEl.innerHTML = `<div class="text-red-500 italic p-2">Failed to load workspace files.</div>`;
  }
}

// Render the files explorer list
function renderWorkspaceFiles() {
  if (workspaceFiles.length === 0) {
    fileListEl.innerHTML = `<div class="text-gray-500 italic p-2">Empty workspace folder.</div>`;
    return;
  }

  fileListEl.innerHTML = '';
  workspaceFiles.forEach(file => {
    // Find git status for indicator
    const gitFileStatus = gitStatusFiles.find(g => g.file === file);
    let badgeHtml = '';
    let itemColorClass = 'text-gray-300 hover:text-white';

    if (gitFileStatus) {
      const code = gitFileStatus.code.trim();
      if (code === 'M') {
        badgeHtml = `<span class="text-yellow-500 text-[10px] font-bold">M</span>`;
        itemColorClass = 'text-yellow-400 hover:text-yellow-300';
      } else if (code === 'A' || code === '??') {
        badgeHtml = `<span class="text-green-500 text-[10px] font-bold">U</span>`;
        itemColorClass = 'text-green-400 hover:text-green-300';
      } else if (code === 'D') {
        badgeHtml = `<span class="text-red-500 text-[10px] font-bold">D</span>`;
        itemColorClass = 'text-red-400 hover:text-red-300 line-through';
      }
    }

    const div = document.createElement('div');
    div.className = `group flex items-center justify-between p-1.5 rounded cursor-pointer transition ${activeFile === file ? 'bg-[#2a2d2e] font-semibold' : 'hover:bg-[#2d2d2d]'}`;

    div.innerHTML = `
      <div class="flex items-center space-x-2 min-w-0" onclick="openFile('${file}')">
        <i class="fa-regular fa-file text-[#007acc] shrink-0"></i>
        <span class="truncate ${itemColorClass} text-xs font-mono">${file}</span>
      </div>
      <div class="flex items-center space-x-2 shrink-0">
        ${badgeHtml}
        <button onclick="deleteFilePrompt('${file}')" class="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-500 transition px-1" title="Delete File">
          <i class="fa-regular fa-trash-can"></i>
        </button>
      </div>
    `;
    fileListEl.appendChild(div);
  });
}

// Fetch Git Status
async function fetchGitStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    gitStatusFiles = data.files || [];
    renderGitStatus();
    // Render file explorer again to update colors & badges
    renderWorkspaceFiles();
  } catch (err) {
    console.error('Error fetching git status', err);
  }
}

// Render Git status panel
function renderGitStatus() {
  const staged = gitStatusFiles.filter(f => f.code[0] !== ' ' && f.code[0] !== '?' && f.code[0] !== 'M');
  // Anything staged has a code[0] that is A, M, D, R, etc.
  // Anything unstaged has code[1] as M, D or code is ??
  const unstaged = gitStatusFiles.filter(f => f.code[1] === 'M' || f.code[1] === 'D' || f.code === '??');

  stagedCountEl.textContent = staged.length;
  unstagedCountEl.textContent = unstaged.length;

  const totalGitChanges = gitStatusFiles.length;
  if (totalGitChanges > 0) {
    gitBadgeEl.textContent = totalGitChanges;
    gitBadgeEl.classList.remove('hidden');
  } else {
    gitBadgeEl.classList.add('hidden');
  }

  // Render Staged Changes List
  if (staged.length === 0) {
    gitStagedListEl.innerHTML = `<div class="text-gray-500 italic px-2 py-1.5">No staged changes</div>`;
  } else {
    gitStagedListEl.innerHTML = '';
    staged.forEach(item => {
      const div = document.createElement('div');
      div.className = 'group flex items-center justify-between p-1 hover:bg-[#2d2d2d] rounded cursor-pointer';
      div.innerHTML = `
        <div class="flex items-center space-x-2 min-w-0" onclick="viewDiff('${item.file}', true)">
          <span class="text-green-500 font-bold font-mono text-[10px] w-4 text-center shrink-0">${item.code[0]}</span>
          <span class="truncate text-gray-300 font-mono">${item.file}</span>
        </div>
        <div class="flex items-center space-x-1 shrink-0 opacity-0 group-hover:opacity-100 transition">
          <button onclick="unstageFile('${item.file}')" class="text-gray-400 hover:text-white px-1.5 py-0.5 rounded hover:bg-[#3e3e3e]" title="Unstage Change">
            <i class="fa-solid fa-minus"></i>
          </button>
        </div>
      `;
      gitStagedListEl.appendChild(div);
    });
  }

  // Render Unstaged Changes List
  if (unstaged.length === 0) {
    gitUnstagedListEl.innerHTML = `<div class="text-gray-500 italic px-2 py-1.5">No modifications</div>`;
  } else {
    gitUnstagedListEl.innerHTML = '';
    unstaged.forEach(item => {
      const code = item.code.trim();
      let color = 'text-yellow-500';
      if (code === '??') color = 'text-green-500';
      if (code === 'D') color = 'text-red-500';

      const div = document.createElement('div');
      div.className = 'group flex items-center justify-between p-1 hover:bg-[#2d2d2d] rounded cursor-pointer';
      div.innerHTML = `
        <div class="flex items-center space-x-2 min-w-0" onclick="viewDiff('${item.file}', false)">
          <span class="${color} font-bold font-mono text-[10px] w-4 text-center shrink-0">${code}</span>
          <span class="truncate text-gray-300 font-mono">${item.file}</span>
        </div>
        <div class="flex items-center space-x-1 shrink-0 opacity-0 group-hover:opacity-100 transition">
          <button onclick="stageFile('${item.file}')" class="text-green-400 hover:text-green-300 px-1.5 py-0.5 rounded hover:bg-[#3e3e3e]" title="Stage Change">
            <i class="fa-solid fa-plus"></i>
          </button>
          <button onclick="discardChanges('${item.file}')" class="text-red-400 hover:text-red-300 px-1.5 py-0.5 rounded hover:bg-[#3e3e3e]" title="Discard / Restore File">
            <i class="fa-solid fa-arrow-rotate-left"></i>
          </button>
        </div>
      `;
      gitUnstagedListEl.appendChild(div);
    });
  }
}

// Fetch Git Log
async function fetchGitLog() {
  try {
    const res = await fetch('/api/log');
    const data = await res.json();
    gitLogCommits = data.commits || [];
    renderGitLog();
  } catch (err) {
    console.error('Error fetching git log', err);
  }
}

// Render Git Log
function renderGitLog() {
  if (gitLogCommits.length === 0) {
    gitLogListEl.innerHTML = `<div class="text-gray-500 italic p-3 text-center">No commits in this repository yet.</div>`;
    return;
  }

  gitLogListEl.innerHTML = '';
  gitLogCommits.forEach(commit => {
    const div = document.createElement('div');
    div.className = 'p-2 bg-[#1e1e1e] border border-[#2b2b2b] rounded hover:border-[#424242] transition cursor-pointer';
    div.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <span class="font-mono text-[#007acc] font-bold text-xs">${commit.hash}</span>
        <span class="text-[10px] text-gray-500">${commit.date}</span>
      </div>
      <div class="text-xs text-white font-medium mb-1 truncate">${commit.message}</div>
      <div class="text-[10px] text-gray-400 flex items-center justify-between">
        <span>By: ${commit.author}</span>
      </div>
    `;
    div.onclick = () => {
      // Show commit details in custom console command
      terminalInputEl.value = `show ${commit.hash}`;
      executeGitCommand();
    };
    gitLogListEl.appendChild(div);
  });
}

// ----------------------------------------------------
// FILE OPERATIONS
// ----------------------------------------------------

// Open a file for editing
async function openFile(filename) {
  try {
    showStatus(`Opening ${filename}...`);
    const res = await fetch(`/api/file?file=${encodeURIComponent(filename)}`);
    const data = await res.json();

    if (data.error) {
      alert(`Error reading file: ${data.error}`);
      return;
    }

    activeFile = filename;
    activeFileContent = data.content;

    // Hide diff and welcome pane, show editor
    welcomePaneEl.classList.add('hidden');
    diffPaneEl.classList.add('hidden');
    editorPaneEl.classList.remove('hidden');

    editorFileInfoEl.textContent = `Editing: ${filename}`;
    editorTextareaEl.value = data.content;

    // Render dynamic active file tab
    renderActiveTab(filename);
    updateLineNumbers();

    showStatus(`File ${filename} loaded`);
  } catch (err) {
    alert(`Failed to load file: ${err.message}`);
  }
}

// Create file tab
function renderActiveTab(filename) {
  const container = document.getElementById('editor-tabs');
  container.innerHTML = `
    <div class="vscode-tab active px-4 h-full flex items-center text-xs text-gray-300 font-mono">
      <i class="fa-regular fa-file-code text-[#007acc] mr-2"></i>
      <span>${filename}</span>
      <button onclick="closeCurrentFile()" class="ml-3 text-gray-500 hover:text-white"><i class="fa-solid fa-times"></i></button>
    </div>
  `;
}

// Close active file
function closeCurrentFile() {
  activeFile = null;
  activeFileContent = '';
  editorPaneEl.classList.add('hidden');
  welcomePaneEl.classList.remove('hidden');

  const container = document.getElementById('editor-tabs');
  container.innerHTML = `
    <div class="vscode-tab active px-4 h-full flex items-center text-xs text-gray-300">
      <span class="italic text-gray-400">Welcome to VS Git</span>
    </div>
  `;
}

// Save active file content to workspace
async function saveCurrentFile() {
  if (!activeFile) return;

  const content = editorTextareaEl.value;
  try {
    showStatus(`Saving ${activeFile}...`);
    const res = await fetch('/api/file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file: activeFile, content })
    });

    const data = await res.json();
    if (data.success) {
      activeFileContent = content;
      showStatus(`Saved ${activeFile} successfully!`);
      // Update workspace and status
      refreshAll();
    } else {
      alert(`Failed to save: ${data.error}`);
    }
  } catch (err) {
    alert(`Error saving file: ${err.message}`);
  }
}

// Create new file
async function createNewFilePrompt() {
  const file = prompt("Enter path for new file (e.g. src/index.js):");
  if (!file || file.trim().length === 0) return;

  try {
    showStatus(`Creating file ${file}...`);
    const res = await fetch('/api/file/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file: file.trim() })
    });
    const data = await res.json();

    if (data.success) {
      showStatus(`Created ${file}`);
      await refreshAll();
      openFile(file.trim());
    } else {
      alert(`Error creating file: ${data.error}`);
    }
  } catch (err) {
    alert(`Error: ${err.message}`);
  }
}

// Delete file
async function deleteFilePrompt(file) {
  if (!confirm(`Are you absolutely sure you want to delete ${file}? This will permanently remove the file from your disk!`)) {
    return;
  }

  try {
    showStatus(`Deleting file ${file}...`);
    const res = await fetch('/api/file/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file })
    });
    const data = await res.json();

    if (data.success) {
      showStatus(`Deleted ${file}`);
      if (activeFile === file) {
        closeCurrentFile();
      }
      await refreshAll();
    } else {
      alert(`Error deleting file: ${data.error}`);
    }
  } catch (err) {
    alert(`Error: ${err.message}`);
  }
}

// Update line numbers left-column decoration
function updateLineNumbers() {
  const lines = editorTextareaEl.value.split('\n');
  const lineCount = lines.length;
  let lineNumbersHtml = '';
  for (let i = 1; i <= lineCount; i++) {
    lineNumbersHtml += `<div>${i}</div>`;
  }
  lineNumbersEl.innerHTML = lineNumbersHtml;
}

// ----------------------------------------------------
// GIT OPERATIONS
// ----------------------------------------------------

// Stage an individual file
async function stageFile(file) {
  try {
    showStatus(`Staging file ${file}...`);
    const res = await fetch('/api/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file })
    });
    const data = await res.json();
    if (data.success) {
      showStatus(`Staged ${file}`);
      await refreshAll();
      if (diffPaneEl.classList.contains('hidden') === false && currentDiffFile === file) {
        viewDiff(file, true);
      }
    } else {
      alert(`Failed to stage: ${data.error}`);
    }
  } catch (err) {
    console.error(err);
  }
}

// Stage all modified files
async function stageAllChanges() {
  try {
    showStatus(`Staging all modifications...`);
    const res = await fetch('/api/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true })
    });
    const data = await res.json();
    if (data.success) {
      showStatus('Staged all changes');
      await refreshAll();
    } else {
      alert(`Failed to stage all: ${data.error}`);
    }
  } catch (err) {
    console.error(err);
  }
}

// Unstage individual file
async function unstageFile(file) {
  try {
    showStatus(`Unstaging file ${file}...`);
    const res = await fetch('/api/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file, staged: true })
    });
    const data = await res.json();
    if (data.success) {
      showStatus(`Unstaged ${file}`);
      await refreshAll();
      if (diffPaneEl.classList.contains('hidden') === false && currentDiffFile === file) {
        viewDiff(file, false);
      }
    } else {
      alert(`Failed to unstage: ${data.error}`);
    }
  } catch (err) {
    console.error(err);
  }
}

// Discard local changes / restore file to index head state
async function discardChanges(file) {
  if (!confirm(`Are you sure you want to DISCARD all unstaged changes for ${file}? This action cannot be undone!`)) {
    return;
  }

  try {
    showStatus(`Discarding changes in ${file}...`);
    const res = await fetch('/api/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file, staged: false })
    });
    const data = await res.json();
    if (data.success) {
      showStatus(`Restored ${file} to original state.`);
      await refreshAll();
      if (activeFile === file) {
        openFile(file); // reload current file content
      }
    } else {
      alert(`Failed to discard: ${data.error}`);
    }
  } catch (err) {
    console.error(err);
  }
}

// Commit staged modifications
async function commitChanges() {
  const msg = commitMsgEl.value.trim();
  if (!msg) {
    alert("Please write a commit message first.");
    return;
  }

  try {
    showStatus("Committing staged modifications...");
    const res = await fetch('/api/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: msg })
    });
    const data = await res.json();
    if (data.success) {
      showStatus("Committed successfully!");
      commitMsgEl.value = '';

      // Print commit log result to our integrated console
      const p = document.createElement('div');
      p.className = 'text-green-400 mt-2 font-mono';
      p.innerHTML = `<strong>&gt; git commit -m "${msg}"</strong><br>${data.stdout.replace(/\n/g, '<br>')}`;
      terminalOutputEl.appendChild(p);
      terminalOutputEl.scrollTop = terminalOutputEl.scrollHeight;

      await refreshAll();
    } else {
      alert(`Commit failed: ${data.error}`);
    }
  } catch (err) {
    alert(`Error: ${err.message}`);
  }
}

// View Diff of a modified file
async function viewDiff(filename, isStaged) {
  try {
    showStatus(`Loading diff for ${filename}...`);
    const res = await fetch(`/api/diff?file=${encodeURIComponent(filename)}&staged=${isStaged}`);
    const data = await res.json();

    currentDiffFile = filename;
    currentDiffStaged = isStaged;

    welcomePaneEl.classList.add('hidden');
    editorPaneEl.classList.add('hidden');
    diffPaneEl.classList.remove('hidden');

    diffFileInfoEl.innerHTML = `Diff for <strong class="text-white">${filename}</strong> (${isStaged ? 'Staged' : 'Unstaged'})`;

    // Parse diff content with line-by-line formatting
    if (!data.diff || data.diff.trim().length === 0) {
      diffContentEl.innerHTML = `<div class="text-gray-500 italic">No differences. The file matches the index.</div>`;
    } else {
      const lines = data.diff.split('\n');
      const formattedLines = lines.map(line => {
        let className = 'text-gray-400';
        if (line.startsWith('+') && !line.startsWith('+++')) {
          className = 'diff-addition px-1 py-0.5 rounded-sm block';
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          className = 'diff-deletion px-1 py-0.5 rounded-sm block';
        } else if (line.startsWith('@@')) {
          className = 'diff-header px-1 py-0.5 block';
        } else if (line.startsWith('diff --git')) {
          className = 'text-blue-400 font-bold block border-b border-[#2b2b2b] pb-1';
        }

        // Escape HTML
        const safeLine = line
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');

        return `<span class="${className}">${safeLine}</span>`;
      });
      diffContentEl.innerHTML = formattedLines.join('');
    }

    // Populate action buttons in diff toolbar
    if (isStaged) {
      diffActionButtonsEl.innerHTML = `
        <button onclick="unstageFile('${filename}')" class="px-3 py-1 text-xs bg-yellow-600 hover:bg-yellow-700 text-white font-medium rounded transition flex items-center space-x-1">
          <i class="fa-solid fa-minus"></i>
          <span>Unstage File</span>
        </button>
      `;
    } else {
      diffActionButtonsEl.innerHTML = `
        <button onclick="discardChanges('${filename}')" class="px-3 py-1 text-xs bg-red-600 hover:bg-red-700 text-white font-medium rounded transition">
          Discard Changes
        </button>
        <button onclick="stageFile('${filename}')" class="px-3 py-1 text-xs bg-green-600 hover:bg-green-700 text-white font-medium rounded transition flex items-center space-x-1">
          <i class="fa-solid fa-plus"></i>
          <span>Stage File</span>
        </button>
      `;
    }

    // Create active tab representing the diff
    const container = document.getElementById('editor-tabs');
    container.innerHTML = `
      <div class="vscode-tab active px-4 h-full flex items-center text-xs text-yellow-400 font-mono">
        <i class="fa-solid fa-code-branch mr-2"></i>
        <span>Diff: ${filename}</span>
        <button onclick="closeDiffView()" class="ml-3 text-gray-500 hover:text-white"><i class="fa-solid fa-times"></i></button>
      </div>
    `;

    showStatus(`Diff loaded for ${filename}`);
  } catch (err) {
    alert(`Failed to load diff: ${err.message}`);
  }
}

// Close active diff viewer
function closeDiffView() {
  currentDiffFile = null;
  currentDiffStaged = false;
  diffPaneEl.classList.add('hidden');
  welcomePaneEl.classList.remove('hidden');

  const container = document.getElementById('editor-tabs');
  container.innerHTML = `
    <div class="vscode-tab active px-4 h-full flex items-center text-xs text-gray-300">
      <span class="italic text-gray-400">Welcome to VS Git</span>
    </div>
  `;
}

// ----------------------------------------------------
// INTEGRATED GIT TERMINAL / CLI CONSOLE
// ----------------------------------------------------

async function executeGitCommand() {
  const cmd = terminalInputEl.value.trim();
  if (!cmd) return;

  terminalInputEl.value = '';

  // Render command in terminal
  const commandLine = document.createElement('div');
  commandLine.className = 'text-white mt-3 font-semibold';
  commandLine.innerHTML = `<span class="text-green-500">$</span> git ${cmd}`;
  terminalOutputEl.appendChild(commandLine);

  try {
    const res = await fetch('/api/run-git', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: cmd })
    });
    const data = await res.json();

    const outputDiv = document.createElement('pre');
    outputDiv.className = 'pl-4 py-1 text-xs font-mono overflow-x-auto whitespace-pre-wrap select-text';

    if (data.stdout && data.stdout.trim()) {
      outputDiv.innerHTML = `<code class="text-gray-300">${escapeHTML(data.stdout)}</code>`;
    }

    if (data.stderr && data.stderr.trim()) {
      const errorSpan = document.createElement('div');
      errorSpan.className = 'text-red-400 mt-1';
      errorSpan.innerHTML = `<code>${escapeHTML(data.stderr)}</code>`;
      outputDiv.appendChild(errorSpan);
    }

    if (!data.stdout && !data.stderr) {
      outputDiv.innerHTML = `<code class="text-gray-500 italic">(Command executed successfully with no output)</code>`;
    }

    terminalOutputEl.appendChild(outputDiv);
    terminalOutputEl.scrollTop = terminalOutputEl.scrollHeight;

    // Auto-update workspace changes in case the manual git command altered repository state (e.g., git commit, git checkout, etc.)
    await refreshAll();
  } catch (err) {
    const errorDiv = document.createElement('pre');
    errorDiv.className = 'pl-4 text-red-500 font-mono';
    errorDiv.innerHTML = `<code>Error running command: ${err.message}</code>`;
    terminalOutputEl.appendChild(errorDiv);
    terminalOutputEl.scrollTop = terminalOutputEl.scrollHeight;
  }
}

function clearTerminal() {
  terminalOutputEl.innerHTML = `
    <div class="text-gray-400">Welcome to the interactive VS Git Console. Run custom git commands directly.</div>
    <div class="text-gray-500 italic">E.g., try 'git branch' or 'git status'</div>
  `;
}

function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showSettings() {
  alert("VS Git IDE [BETA]\nVersion: 0.1.0\nTheme: VS Code Dark Modern\nDesigned with passion for Git visualized tracking.");
}
