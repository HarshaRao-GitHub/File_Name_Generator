/**
 * AI File Rename Tool - Frontend Application
 */

// API Base URL
const API_BASE = '/api';

// State
const state = {
  currentFolder: null,
  files: [],
  selectedFile: null,
  analyzedFiles: new Map(),
  renamedFiles: new Set()
};

// DOM Elements
const elements = {
  folderPath: document.getElementById('folderPath'),
  loadFolderBtn: document.getElementById('loadFolderBtn'),
  actionsSection: document.getElementById('actionsSection'),
  analyzeAllBtn: document.getElementById('analyzeAllBtn'),
  updateExcelBtn: document.getElementById('updateExcelBtn'),
  statusText: document.getElementById('statusText'),
  filesSection: document.getElementById('filesSection'),
  filesList: document.getElementById('filesList'),
  fileCount: document.getElementById('fileCount'),
  analysisSection: document.getElementById('analysisSection'),
  currentFileName: document.getElementById('currentFileName'),
  confidenceBadge: document.getElementById('confidenceBadge'),
  fileTheme: document.getElementById('fileTheme'),
  fileSummary: document.getElementById('fileSummary'),
  suggestedName: document.getElementById('suggestedName'),
  editSuggestedBtn: document.getElementById('editSuggestedBtn'),
  nameReasoning: document.getElementById('nameReasoning'),
  renameBtn: document.getElementById('renameBtn'),
  skipBtn: document.getElementById('skipBtn'),
  addToExcelBtn: document.getElementById('addToExcelBtn'),
  loadingOverlay: document.getElementById('loadingOverlay'),
  loadingText: document.getElementById('loadingText'),
  toastContainer: document.getElementById('toastContainer')
};

// Initialize
document.addEventListener('DOMContentLoaded', init);

function init() {
  // Event listeners
  elements.loadFolderBtn.addEventListener('click', loadFolder);
  elements.folderPath.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') loadFolder();
  });
  elements.analyzeAllBtn.addEventListener('click', analyzeAllFiles);
  elements.updateExcelBtn.addEventListener('click', updateExcelSummary);
  elements.editSuggestedBtn.addEventListener('click', toggleEditSuggested);
  elements.renameBtn.addEventListener('click', renameFile);
  elements.skipBtn.addEventListener('click', skipFile);
  elements.addToExcelBtn.addEventListener('click', addToExcel);
}

// Load folder and list files
async function loadFolder() {
  const folderPath = elements.folderPath.value.trim();

  if (!folderPath) {
    showToast('Please enter a folder path', 'error');
    return;
  }

  showLoading('Loading folder...');

  try {
    const response = await fetch(`${API_BASE}/files?path=${encodeURIComponent(folderPath)}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to load folder');
    }

    state.currentFolder = folderPath;
    state.files = data.files;
    state.analyzedFiles.clear();
    state.renamedFiles.clear();

    renderFiles();
    elements.actionsSection.style.display = 'flex';
    elements.filesSection.style.display = 'block';
    elements.analysisSection.style.display = 'none';

    showToast(`Loaded ${state.files.length} items`, 'success');
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    hideLoading();
  }
}

// Render files list
function renderFiles() {
  const files = state.files.filter(f => f.type === 'file');
  const dirs = state.files.filter(f => f.type === 'directory');

  elements.fileCount.textContent = `${files.length} files, ${dirs.length} folders`;

  elements.filesList.innerHTML = '';

  // Render directories first
  dirs.forEach(dir => {
    const item = createFileItem(dir, true);
    elements.filesList.appendChild(item);
  });

  // Render files
  files.forEach(file => {
    const item = createFileItem(file, false);
    elements.filesList.appendChild(item);
  });
}

// Create file item element
function createFileItem(file, isDir) {
  const item = document.createElement('div');
  item.className = 'file-item';

  if (isDir) {
    item.classList.add('directory');
  }

  if (state.analyzedFiles.has(file.path)) {
    item.classList.add('analyzed');
  }

  const icon = document.createElement('span');
  icon.className = 'file-icon';
  icon.textContent = isDir ? '&#128193;' : getFileIcon(file.name);
  icon.innerHTML = isDir ? '&#128193;' : getFileIcon(file.name);

  const name = document.createElement('span');
  name.className = 'file-name';
  name.textContent = file.name;

  item.appendChild(icon);
  item.appendChild(name);

  if (state.renamedFiles.has(file.path)) {
    const status = document.createElement('span');
    status.className = 'file-status renamed';
    status.textContent = 'Renamed';
    item.appendChild(status);
  }

  if (!isDir) {
    item.addEventListener('click', () => selectFile(file));
  } else {
    item.addEventListener('click', () => {
      elements.folderPath.value = file.path;
      loadFolder();
    });
  }

  return item;
}

// Get file icon based on extension
function getFileIcon(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const icons = {
    js: '&#128220;',
    ts: '&#128220;',
    py: '&#128013;',
    json: '&#128196;',
    md: '&#128196;',
    txt: '&#128196;',
    html: '&#127760;',
    css: '&#127912;',
    jpg: '&#128247;',
    jpeg: '&#128247;',
    png: '&#128247;',
    gif: '&#128247;',
    pdf: '&#128213;',
    xlsx: '&#128202;',
    xls: '&#128202;',
    doc: '&#128196;',
    docx: '&#128196;'
  };
  return icons[ext] || '&#128196;';
}

// Select file and analyze
async function selectFile(file) {
  // Update selection UI
  document.querySelectorAll('.file-item').forEach(item => {
    item.classList.remove('selected');
  });

  const selectedItem = Array.from(document.querySelectorAll('.file-item')).find(
    item => item.querySelector('.file-name')?.textContent === file.name
  );
  if (selectedItem) {
    selectedItem.classList.add('selected');
  }

  state.selectedFile = file;

  // Check if already analyzed
  if (state.analyzedFiles.has(file.path)) {
    displayAnalysis(state.analyzedFiles.get(file.path));
    return;
  }

  showLoading('Analyzing file...');

  try {
    // Get AI suggestion
    const response = await fetch(`${API_BASE}/suggest-name`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filePath: file.path,
        currentName: file.name
      })
    });

    const suggestion = await response.json();

    if (!response.ok) {
      throw new Error(suggestion.error || 'Failed to analyze file');
    }

    // Get full analysis
    const analysisResponse = await fetch(`${API_BASE}/analyze-file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath: file.path })
    });

    const analysis = await analysisResponse.json();

    const fullAnalysis = {
      ...suggestion,
      theme: analysis.theme || 'Unknown',
      summary: analysis.summary || 'Unable to generate summary',
      file
    };

    state.analyzedFiles.set(file.path, fullAnalysis);
    displayAnalysis(fullAnalysis);

    // Mark as analyzed in UI
    renderFiles();
  } catch (error) {
    showToast(error.message, 'error');
    elements.analysisSection.style.display = 'none';
  } finally {
    hideLoading();
  }
}

// Display analysis results
function displayAnalysis(analysis) {
  elements.analysisSection.style.display = 'block';
  elements.currentFileName.textContent = analysis.currentName || analysis.file?.name || 'Unknown';

  // Confidence badge
  const confidence = analysis.confidence || 'low';
  elements.confidenceBadge.textContent = confidence;
  elements.confidenceBadge.className = `badge ${confidence}`;

  elements.fileTheme.textContent = analysis.theme || 'Unknown';
  elements.fileSummary.textContent = analysis.summary || 'No summary available';
  elements.suggestedName.value = analysis.suggestedName || analysis.currentName;
  elements.suggestedName.readOnly = true;
  elements.editSuggestedBtn.textContent = 'Edit';
  elements.nameReasoning.textContent = analysis.reasoning || 'No reasoning provided';

  // Scroll to analysis section
  elements.analysisSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Toggle edit mode for suggested name
function toggleEditSuggested() {
  const isReadOnly = elements.suggestedName.readOnly;
  elements.suggestedName.readOnly = !isReadOnly;
  elements.editSuggestedBtn.textContent = isReadOnly ? 'Done' : 'Edit';

  if (isReadOnly) {
    elements.suggestedName.focus();
  }
}

// Rename the file
async function renameFile() {
  if (!state.selectedFile) {
    showToast('No file selected', 'error');
    return;
  }

  const newName = elements.suggestedName.value.trim();
  if (!newName) {
    showToast('Please enter a valid name', 'error');
    return;
  }

  if (newName === state.selectedFile.name) {
    showToast('New name is the same as current name', 'info');
    return;
  }

  showLoading('Renaming file...');

  try {
    const response = await fetch(`${API_BASE}/rename`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        oldPath: state.selectedFile.path,
        newName: newName
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Failed to rename file');
    }

    showToast(`File renamed to ${newName}`, 'success');

    // Update state
    const oldPath = state.selectedFile.path;
    state.renamedFiles.add(oldPath);

    // Reload folder to reflect changes
    await loadFolder();
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    hideLoading();
  }
}

// Skip current file
function skipFile() {
  elements.analysisSection.style.display = 'none';
  state.selectedFile = null;

  // Deselect in UI
  document.querySelectorAll('.file-item').forEach(item => {
    item.classList.remove('selected');
  });

  showToast('File skipped', 'info');
}

// Add current file to Excel
async function addToExcel() {
  if (!state.selectedFile) {
    showToast('No file selected', 'error');
    return;
  }

  const analysis = state.analyzedFiles.get(state.selectedFile.path);
  if (!analysis) {
    showToast('Please analyze the file first', 'error');
    return;
  }

  showLoading('Adding to Excel...');

  try {
    const response = await fetch(`${API_BASE}/update-excel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        folderPath: state.currentFolder,
        filesData: [{
          name: state.selectedFile.name,
          path: state.selectedFile.path,
          theme: analysis.theme,
          summary: analysis.summary,
          suggestedName: elements.suggestedName.value
        }]
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Failed to update Excel');
    }

    showToast('Added to Excel summary', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    hideLoading();
  }
}

// Analyze all files in folder
async function analyzeAllFiles() {
  if (!state.currentFolder) {
    showToast('No folder loaded', 'error');
    return;
  }

  showLoading('Analyzing all files...');
  elements.statusText.textContent = 'Analyzing files...';

  try {
    const response = await fetch(`${API_BASE}/analyze-folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderPath: state.currentFolder })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Failed to analyze folder');
    }

    // Store analyzed files
    if (result.filesData) {
      result.filesData.forEach(fileData => {
        state.analyzedFiles.set(fileData.path, {
          ...fileData,
          confidence: 'medium',
          reasoning: 'Analyzed as part of batch processing'
        });
      });
    }

    renderFiles();
    elements.statusText.textContent = `Analyzed ${result.totalFiles} files`;
    showToast(`Analyzed ${result.totalFiles} files and created Excel summary`, 'success');
  } catch (error) {
    showToast(error.message, 'error');
    elements.statusText.textContent = 'Analysis failed';
  } finally {
    hideLoading();
  }
}

// Update Excel summary
async function updateExcelSummary() {
  if (!state.currentFolder) {
    showToast('No folder loaded', 'error');
    return;
  }

  if (state.analyzedFiles.size === 0) {
    showToast('No files analyzed yet. Please analyze files first.', 'info');
    return;
  }

  showLoading('Updating Excel summary...');

  try {
    const filesData = Array.from(state.analyzedFiles.values()).map(analysis => ({
      name: analysis.currentName || analysis.file?.name || analysis.name,
      path: analysis.file?.path || analysis.path,
      theme: analysis.theme,
      summary: analysis.summary,
      suggestedName: analysis.suggestedName
    }));

    const response = await fetch(`${API_BASE}/update-excel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        folderPath: state.currentFolder,
        filesData
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Failed to update Excel');
    }

    showToast(`Excel summary updated with ${result.totalFiles} files`, 'success');
    elements.statusText.textContent = `Excel updated: ${result.totalFiles} files`;

    // Reload to show the new Excel file
    await loadFolder();
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    hideLoading();
  }
}

// Show loading overlay
function showLoading(text = 'Loading...') {
  elements.loadingText.textContent = text;
  elements.loadingOverlay.classList.add('active');
}

// Hide loading overlay
function hideLoading() {
  elements.loadingOverlay.classList.remove('active');
}

// Show toast notification
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;

  elements.toastContainer.appendChild(toast);

  // Auto remove after 4 seconds
  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
