import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';
import { MCPFileSystemClient } from './src/mcp-client.js';
import { AIService } from './src/ai-service.js';
import { ExcelService } from './src/excel-service.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, 'public')));

// Initialize services
let mcpClient = null;
let aiService = null;
let excelService = null;

async function initializeServices() {
  mcpClient = new MCPFileSystemClient();
  aiService = new AIService();
  excelService = new ExcelService();
  console.log('Services initialized');
}

// API Routes

// Set the working directory for MCP filesystem
app.post('/api/set-folder', async (req, res) => {
  try {
    const { folderPath } = req.body;
    if (!folderPath) {
      return res.status(400).json({ error: 'Folder path is required' });
    }
    await mcpClient.setWorkingDirectory(folderPath);
    res.json({ success: true, message: `Working directory set to: ${folderPath}` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// List files in the current directory
app.get('/api/files', async (req, res) => {
  try {
    const folderPath = req.query.path;
    if (!folderPath) {
      return res.status(400).json({ error: 'Folder path is required' });
    }
    const files = await mcpClient.listFiles(folderPath);
    res.json({ files });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Read file content
app.get('/api/file-content', async (req, res) => {
  try {
    const { path } = req.query;
    if (!path) {
      return res.status(400).json({ error: 'File path is required' });
    }
    const content = await mcpClient.readFile(path);
    res.json({ content });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get AI suggestion for file name
app.post('/api/suggest-name', async (req, res) => {
  try {
    const { filePath, content, currentName } = req.body;
    if (!content && !filePath) {
      return res.status(400).json({ error: 'File content or path is required' });
    }

    let fileContent = content;
    if (!fileContent && filePath) {
      fileContent = await mcpClient.readFile(filePath);
    }

    const suggestion = await aiService.suggestFileName(fileContent, currentName);
    res.json(suggestion);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Rename file
app.post('/api/rename', async (req, res) => {
  try {
    const { oldPath, newName } = req.body;
    if (!oldPath || !newName) {
      return res.status(400).json({ error: 'Old path and new name are required' });
    }
    const result = await mcpClient.renameFile(oldPath, newName);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Analyze file and get summary
app.post('/api/analyze-file', async (req, res) => {
  try {
    const { filePath } = req.body;
    if (!filePath) {
      return res.status(400).json({ error: 'File path is required' });
    }

    const content = await mcpClient.readFile(filePath);
    const analysis = await aiService.analyzeFile(content, filePath);
    res.json(analysis);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update Excel summary file
app.post('/api/update-excel', async (req, res) => {
  try {
    const { folderPath, filesData } = req.body;
    if (!folderPath || !filesData) {
      return res.status(400).json({ error: 'Folder path and files data are required' });
    }

    const result = await excelService.updateSummaryFile(folderPath, filesData);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Analyze all files and create/update Excel
app.post('/api/analyze-folder', async (req, res) => {
  try {
    const { folderPath } = req.body;
    if (!folderPath) {
      return res.status(400).json({ error: 'Folder path is required' });
    }

    const files = await mcpClient.listFiles(folderPath);
    const filesData = [];

    for (const file of files) {
      if (file.type === 'file' && !file.name.endsWith('.xlsx')) {
        try {
          const content = await mcpClient.readFile(file.path);
          const analysis = await aiService.analyzeFile(content, file.name);
          filesData.push({
            name: file.name,
            path: file.path,
            theme: analysis.theme,
            summary: analysis.summary,
            suggestedName: analysis.suggestedName
          });
        } catch (err) {
          console.error(`Error analyzing file ${file.name}:`, err.message);
          filesData.push({
            name: file.name,
            path: file.path,
            theme: 'Unable to analyze',
            summary: 'Error reading or analyzing file',
            suggestedName: file.name
          });
        }
      }
    }

    const result = await excelService.updateSummaryFile(folderPath, filesData);
    res.json({ ...result, filesData });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
initializeServices().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('AI File Rename Tool is ready!');
  });
}).catch(error => {
  console.error('Failed to initialize services:', error);
  process.exit(1);
});
