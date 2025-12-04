import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';

/**
 * MCP Filesystem Client
 * Provides file operations through the MCP filesystem server
 */
export class MCPFileSystemClient {
  constructor() {
    this.client = null;
    this.transport = null;
    this.workingDirectory = null;
    this.connected = false;
    this.allowedDirectories = new Set();
  }

  /**
   * Connect to the MCP filesystem server
   */
  async connect(allowedDir) {
    if (this.connected && this.allowedDirectories.has(allowedDir)) {
      return;
    }

    // Close existing connection if any
    if (this.client) {
      try {
        await this.client.close();
      } catch (e) {
        // Ignore close errors
      }
    }

    this.allowedDirectories.add(allowedDir);

    this.transport = new StdioClientTransport({
      command: 'npx',
      args: ['@modelcontextprotocol/server-filesystem', allowedDir],
    });

    this.client = new Client({
      name: 'ai-file-rename-client',
      version: '1.0.0',
    }, {
      capabilities: {}
    });

    await this.client.connect(this.transport);
    this.connected = true;
    console.log(`Connected to MCP filesystem server for: ${allowedDir}`);
  }

  /**
   * Set the working directory
   */
  async setWorkingDirectory(dirPath) {
    this.workingDirectory = dirPath;
    await this.connect(dirPath);
    return { success: true, path: dirPath };
  }

  /**
   * List files in a directory
   */
  async listFiles(dirPath) {
    const targetDir = dirPath || this.workingDirectory;
    if (!targetDir) {
      throw new Error('No directory specified');
    }

    // Ensure we're connected with access to this directory
    await this.connect(targetDir);

    try {
      // Use MCP tool to list directory
      const result = await this.client.callTool({
        name: 'list_directory',
        arguments: { path: targetDir }
      });

      // Parse the result
      if (result.content && result.content[0] && result.content[0].text) {
        const entries = result.content[0].text.split('\n').filter(line => line.trim());
        const files = [];

        for (const entry of entries) {
          const isDir = entry.startsWith('[DIR]');
          const name = entry.replace('[DIR] ', '').replace('[FILE] ', '').trim();
          if (name) {
            files.push({
              name,
              path: path.join(targetDir, name),
              type: isDir ? 'directory' : 'file'
            });
          }
        }

        return files;
      }

      return [];
    } catch (error) {
      // Fallback to native fs if MCP fails
      console.warn('MCP list_directory failed, using native fs:', error.message);
      return this.listFilesNative(targetDir);
    }
  }

  /**
   * Native filesystem fallback for listing files
   */
  async listFilesNative(dirPath) {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries.map(entry => ({
      name: entry.name,
      path: path.join(dirPath, entry.name),
      type: entry.isDirectory() ? 'directory' : 'file'
    }));
  }

  /**
   * Read file content
   */
  async readFile(filePath) {
    const dir = path.dirname(filePath);
    await this.connect(dir);

    try {
      // Use MCP tool to read file
      const result = await this.client.callTool({
        name: 'read_file',
        arguments: { path: filePath }
      });

      if (result.content && result.content[0] && result.content[0].text) {
        return result.content[0].text;
      }

      throw new Error('No content returned from MCP');
    } catch (error) {
      // Fallback to native fs
      console.warn('MCP read_file failed, using native fs:', error.message);
      return this.readFileNative(filePath);
    }
  }

  /**
   * Native filesystem fallback for reading files
   */
  async readFileNative(filePath) {
    const content = await fs.readFile(filePath, 'utf-8');
    return content;
  }

  /**
   * Rename a file
   */
  async renameFile(oldPath, newName) {
    const dir = path.dirname(oldPath);
    const newPath = path.join(dir, newName);

    await this.connect(dir);

    try {
      // Use MCP tool to move/rename file
      const result = await this.client.callTool({
        name: 'move_file',
        arguments: {
          source: oldPath,
          destination: newPath
        }
      });

      return {
        success: true,
        oldPath,
        newPath,
        message: `File renamed to ${newName}`
      };
    } catch (error) {
      // Fallback to native fs
      console.warn('MCP move_file failed, using native fs:', error.message);
      return this.renameFileNative(oldPath, newPath);
    }
  }

  /**
   * Native filesystem fallback for renaming files
   */
  async renameFileNative(oldPath, newPath) {
    await fs.rename(oldPath, newPath);
    return {
      success: true,
      oldPath,
      newPath,
      message: `File renamed successfully`
    };
  }

  /**
   * Write file content
   */
  async writeFile(filePath, content) {
    const dir = path.dirname(filePath);
    await this.connect(dir);

    try {
      // Use MCP tool to write file
      const result = await this.client.callTool({
        name: 'write_file',
        arguments: {
          path: filePath,
          content: content
        }
      });

      return { success: true, path: filePath };
    } catch (error) {
      // Fallback to native fs
      console.warn('MCP write_file failed, using native fs:', error.message);
      return this.writeFileNative(filePath, content);
    }
  }

  /**
   * Native filesystem fallback for writing files
   */
  async writeFileNative(filePath, content) {
    await fs.writeFile(filePath, content, 'utf-8');
    return { success: true, path: filePath };
  }

  /**
   * Get file info
   */
  async getFileInfo(filePath) {
    const dir = path.dirname(filePath);
    await this.connect(dir);

    try {
      const result = await this.client.callTool({
        name: 'get_file_info',
        arguments: { path: filePath }
      });

      if (result.content && result.content[0] && result.content[0].text) {
        return JSON.parse(result.content[0].text);
      }

      throw new Error('No info returned from MCP');
    } catch (error) {
      // Fallback to native fs
      const stats = await fs.stat(filePath);
      return {
        size: stats.size,
        created: stats.birthtime,
        modified: stats.mtime,
        isDirectory: stats.isDirectory(),
        isFile: stats.isFile()
      };
    }
  }

  /**
   * Close the connection
   */
  async close() {
    if (this.client) {
      await this.client.close();
      this.connected = false;
    }
  }
}
