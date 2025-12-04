import XLSX from 'xlsx';
import path from 'path';
import fs from 'fs/promises';

/**
 * Excel Service for creating and updating file summary spreadsheets
 */
export class ExcelService {
  constructor() {
    this.summaryFileName = 'file-summary.xlsx';
  }

  /**
   * Create or update the summary Excel file
   */
  async updateSummaryFile(folderPath, filesData) {
    const excelPath = path.join(folderPath, this.summaryFileName);

    // Prepare the data for Excel
    const headers = ['File Name', 'Theme', 'Summary', 'Suggested Name', 'Full Path', 'Last Updated'];
    const timestamp = new Date().toISOString();

    const rows = filesData.map(file => [
      file.name || '',
      file.theme || 'Unknown',
      file.summary || '',
      file.suggestedName || file.name || '',
      file.path || '',
      timestamp
    ]);

    let workbook;
    let existingData = [];

    // Check if file exists and read existing data
    try {
      await fs.access(excelPath);
      workbook = XLSX.readFile(excelPath);
      const worksheet = workbook.Sheets['File Summary'];
      if (worksheet) {
        existingData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        // Remove header row from existing data for merging
        if (existingData.length > 0 && existingData[0][0] === 'File Name') {
          existingData = existingData.slice(1);
        }
      }
    } catch (e) {
      // File doesn't exist, create new workbook
      workbook = XLSX.utils.book_new();
    }

    // Merge existing data with new data (update existing entries, add new ones)
    const mergedData = this.mergeData(existingData, rows);

    // Create worksheet with headers
    const wsData = [headers, ...mergedData];
    const worksheet = XLSX.utils.aoa_to_sheet(wsData);

    // Set column widths
    worksheet['!cols'] = [
      { wch: 30 }, // File Name
      { wch: 20 }, // Theme
      { wch: 60 }, // Summary
      { wch: 30 }, // Suggested Name
      { wch: 50 }, // Full Path
      { wch: 25 }  // Last Updated
    ];

    // Style the header row (bold)
    const headerStyle = { font: { bold: true } };

    // Add or replace the worksheet
    if (workbook.SheetNames.includes('File Summary')) {
      workbook.Sheets['File Summary'] = worksheet;
    } else {
      XLSX.utils.book_append_sheet(workbook, worksheet, 'File Summary');
    }

    // Add a Statistics sheet
    const statsSheet = this.createStatsSheet(mergedData);
    if (workbook.SheetNames.includes('Statistics')) {
      workbook.Sheets['Statistics'] = statsSheet;
    } else {
      XLSX.utils.book_append_sheet(workbook, statsSheet, 'Statistics');
    }

    // Write the file
    XLSX.writeFile(workbook, excelPath);

    return {
      success: true,
      path: excelPath,
      totalFiles: mergedData.length,
      message: `Excel summary updated with ${mergedData.length} files`
    };
  }

  /**
   * Merge existing data with new data
   */
  mergeData(existing, newData) {
    const dataMap = new Map();

    // Add existing data to map (use file path as key)
    for (const row of existing) {
      if (row && row[4]) { // Use full path as key
        dataMap.set(row[4], row);
      }
    }

    // Update with new data
    for (const row of newData) {
      if (row && row[4]) {
        dataMap.set(row[4], row);
      }
    }

    return Array.from(dataMap.values());
  }

  /**
   * Create a statistics sheet
   */
  createStatsSheet(data) {
    // Count themes
    const themeCounts = {};
    for (const row of data) {
      const theme = row[1] || 'Unknown';
      themeCounts[theme] = (themeCounts[theme] || 0) + 1;
    }

    const statsData = [
      ['File Summary Statistics', ''],
      ['', ''],
      ['Total Files', data.length],
      ['', ''],
      ['Files by Theme', ''],
      ...Object.entries(themeCounts).map(([theme, count]) => [theme, count]),
      ['', ''],
      ['Generated On', new Date().toISOString()]
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(statsData);

    worksheet['!cols'] = [
      { wch: 30 },
      { wch: 15 }
    ];

    return worksheet;
  }

  /**
   * Read existing summary file
   */
  async readSummaryFile(folderPath) {
    const excelPath = path.join(folderPath, this.summaryFileName);

    try {
      await fs.access(excelPath);
      const workbook = XLSX.readFile(excelPath);
      const worksheet = workbook.Sheets['File Summary'];

      if (!worksheet) {
        return { files: [], exists: true };
      }

      const data = XLSX.utils.sheet_to_json(worksheet);
      return {
        files: data,
        exists: true,
        path: excelPath
      };
    } catch (e) {
      return {
        files: [],
        exists: false,
        path: excelPath
      };
    }
  }

  /**
   * Add a single file entry to the summary
   */
  async addFileEntry(folderPath, fileData) {
    return this.updateSummaryFile(folderPath, [fileData]);
  }

  /**
   * Remove a file entry from the summary
   */
  async removeFileEntry(folderPath, filePath) {
    const excelPath = path.join(folderPath, this.summaryFileName);

    try {
      const workbook = XLSX.readFile(excelPath);
      const worksheet = workbook.Sheets['File Summary'];

      if (!worksheet) {
        return { success: false, message: 'No data to remove' };
      }

      let data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      const headers = data[0];
      const pathIndex = headers.indexOf('Full Path');

      // Filter out the file to remove
      data = data.filter((row, index) => {
        if (index === 0) return true; // Keep header
        return row[pathIndex] !== filePath;
      });

      // Recreate worksheet
      const newWorksheet = XLSX.utils.aoa_to_sheet(data);
      newWorksheet['!cols'] = worksheet['!cols'];
      workbook.Sheets['File Summary'] = newWorksheet;

      XLSX.writeFile(workbook, excelPath);

      return {
        success: true,
        message: `Removed entry for ${filePath}`
      };
    } catch (e) {
      return {
        success: false,
        message: e.message
      };
    }
  }
}
