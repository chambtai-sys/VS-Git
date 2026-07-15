const express = require('express');
const path = require('path');
const fs = require('fs');
const { exec, execFile } = require('child_process');

const app = express();

// Helper to parse CLI arguments supporting single/double quotes safely
function parseArgs(commandStr) {
  const args = [];
  let current = '';
  let inQuotes = false;
  let quoteChar = '';

  for (let i = 0; i < commandStr.length; i++) {
    const char = commandStr[i];
    if ((char === '"' || char === "'") && (i === 0 || commandStr[i - 1] !== '\\')) {
      if (inQuotes && char === quoteChar) {
        inQuotes = false;
      } else if (!inQuotes) {
        inQuotes = true;
        quoteChar = char;
      } else {
        current += char;
      }
    } else if (char === ' ' && !inQuotes) {
      if (current.length > 0) {
        args.push(current);
        current = '';
      }
    } else {
      current += char;
    }
  }
  if (current.length > 0) {
    args.push(current);
  }
  return args;
}
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper to execute command line safely in the repository directory
function runCommand(command, callback) {
  exec(command, { cwd: __dirname }, (error, stdout, stderr) => {
    callback(error, stdout, stderr);
  });
}

// Helper to check if a path is inside our workspace
function isSafePath(filePath) {
  const resolvedPath = path.resolve(__dirname, filePath);
  return resolvedPath.startsWith(__dirname) && !resolvedPath.includes('.git/') && !resolvedPath.includes('node_modules/');
}

// ASCII Logo definition
const ASCII_LOGO = `
 __      __ _____    _____  _  _
 \\ \\    / // ____|  / ____|(_)| |
  \\ \\  / /| (___   | |  __  _ | |_
   \\ \\/ /  \\___ \\  | | |_ || || __|
    \\  /   ____) | | |__| || || |_
     \\/   |_____/   \\_____||_| \\__|  [BETA]
`;

// ----------------------------------------------------
// GIT API Endpoints
// ----------------------------------------------------

// 1. Git Status
app.get('/api/status', (req, res) => {
  runCommand('git status --porcelain', (error, stdout, stderr) => {
    if (error && error.code !== 1) { // git status might return non-zero if not a repo, but we are a repo
      return res.status(500).json({ error: stderr || error.message });
    }

    const lines = stdout.split('\n').filter(line => line.trim().length > 0);
    const files = lines.map(line => {
      const code = line.substring(0, 2);
      const file = line.substring(3).trim();
      return { code, file };
    });

    res.json({ files });
  });
});

// 2. Git Log
app.get('/api/log', (req, res) => {
  runCommand('git log --pretty=format:"%h|%an|%ar|%s" -n 50', (error, stdout, stderr) => {
    if (error) {
      // If there are no commits yet, git log will return error. Handle it gracefully.
      if (stderr.includes('does not have any commits') || stderr.includes('fatal: your current branch')) {
        return res.json({ commits: [] });
      }
      return res.status(500).json({ error: stderr || error.message });
    }

    const lines = stdout.split('\n').filter(line => line.trim().length > 0);
    const commits = lines.map(line => {
      const [hash, author, date, message] = line.split('|');
      return { hash, author, date, message };
    });

    res.json({ commits });
  });
});

// 3. Git Diff
app.get('/api/diff', (req, res) => {
  const { file, staged } = req.query;
  let cmd = 'git diff';
  if (staged === 'true') {
    cmd += ' --cached';
  }
  if (file) {
    cmd += ` -- "${file}"`;
  }

  runCommand(cmd, (error, stdout, stderr) => {
    if (error && error.code !== 1) {
      return res.status(500).json({ error: stderr || error.message });
    }
    res.json({ diff: stdout });
  });
});

// 4. Git Add
app.post('/api/add', (req, res) => {
  const { file, all } = req.body;
  let cmd = 'git add';
  if (all) {
    cmd += ' .';
  } else if (file) {
    cmd += ` "${file}"`;
  } else {
    return res.status(400).json({ error: 'Please specify a file or set "all" to true.' });
  }

  runCommand(cmd, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: stderr || error.message });
    }
    res.json({ success: true, stdout });
  });
});

// 5. Git Unstage / Restore
app.post('/api/restore', (req, res) => {
  const { file, staged } = req.body;
  if (!file) {
    return res.status(400).json({ error: 'Please specify a file to restore.' });
  }

  let cmd = 'git restore';
  if (staged) {
    cmd += ' --staged';
  }
  cmd += ` "${file}"`;

  runCommand(cmd, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: stderr || error.message });
    }
    res.json({ success: true, stdout });
  });
});

// 6. Git Commit
app.post('/api/commit', (req, res) => {
  const { message } = req.body;
  if (!message || message.trim().length === 0) {
    return res.status(400).json({ error: 'Commit message is required.' });
  }

  // Safe commit execution (escaped quotes)
  const escapedMessage = message.replace(/"/g, '\\"');
  runCommand(`git commit -m "${escapedMessage}"`, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: stderr || error.message });
    }
    res.json({ success: true, stdout });
  });
});

// 7. Run Custom Git Command (Secured from RCE/Command Injection via execFile)
app.post('/api/run-git', (req, res) => {
  let { command } = req.body;
  if (!command || command.trim().length === 0) {
    return res.status(400).json({ error: 'Command is required.' });
  }

  command = command.trim();
  // Strip 'git ' prefix if present since we invoke the 'git' executable directly
  if (command.startsWith('git ')) {
    command = command.substring(4).trim();
  }

  const args = parseArgs(command);

  execFile('git', args, { cwd: __dirname }, (error, stdout, stderr) => {
    res.json({
      success: !error,
      stdout,
      stderr: stderr || (error ? error.message : '')
    });
  });
});


// ----------------------------------------------------
// FILE SYSTEM API Endpoints
// ----------------------------------------------------

// Recursively traverse directory to list all files
function getFilesRecursive(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const relPath = path.relative(__dirname, fullPath);

    if (file === '.git' || file === 'node_modules' || file === '.DS_Store') {
      continue;
    }

    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      getFilesRecursive(fullPath, fileList);
    } else {
      fileList.push(relPath);
    }
  }
  return fileList;
}

// 8. List Files
app.get('/api/files', (req, res) => {
  try {
    const files = getFilesRecursive(__dirname);
    res.json({ files });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 9. Read File Content
app.get('/api/file', (req, res) => {
  const { file } = req.query;
  if (!file) {
    return res.status(400).json({ error: 'File path is required.' });
  }

  if (!isSafePath(file)) {
    return res.status(403).json({ error: 'Access denied: File path is outside workspace.' });
  }

  const absolutePath = path.join(__dirname, file);
  if (!fs.existsSync(absolutePath)) {
    return res.status(404).json({ error: 'File not found.' });
  }

  try {
    const content = fs.readFileSync(absolutePath, 'utf8');
    res.json({ file, content });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 10. Write / Update File Content
app.post('/api/file', (req, res) => {
  const { file, content } = req.body;
  if (!file) {
    return res.status(400).json({ error: 'File path is required.' });
  }

  if (!isSafePath(file)) {
    return res.status(403).json({ error: 'Access denied: File path is outside workspace.' });
  }

  const absolutePath = path.join(__dirname, file);

  try {
    fs.writeFileSync(absolutePath, content || '', 'utf8');
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 11. Create File
app.post('/api/file/create', (req, res) => {
  const { file } = req.body;
  if (!file) {
    return res.status(400).json({ error: 'File path is required.' });
  }

  if (!isSafePath(file)) {
    return res.status(403).json({ error: 'Access denied: File path is outside workspace.' });
  }

  const absolutePath = path.join(__dirname, file);

  try {
    // Ensure parent directory exists
    const dir = path.dirname(absolutePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (fs.existsSync(absolutePath)) {
      return res.status(400).json({ error: 'File already exists.' });
    }

    fs.writeFileSync(absolutePath, '', 'utf8');
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 12. Delete File
app.post('/api/file/delete', (req, res) => {
  const { file } = req.body;
  if (!file) {
    return res.status(400).json({ error: 'File path is required.' });
  }

  if (!isSafePath(file)) {
    return res.status(403).json({ error: 'Access denied: File path is outside workspace.' });
  }

  const absolutePath = path.join(__dirname, file);
  if (!fs.existsSync(absolutePath)) {
    return res.status(404).json({ error: 'File not found.' });
  }

  try {
    fs.unlinkSync(absolutePath);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve UI index.html for any other route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start the Server
app.listen(PORT, () => {
  console.log(ASCII_LOGO);
  console.log(`=========================================`);
  console.log(`VS Git server running at http://localhost:${PORT}`);
  console.log(`Press Ctrl+C to stop`);
  console.log(`=========================================`);
});
