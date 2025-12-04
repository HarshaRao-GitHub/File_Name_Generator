# AI File Rename Tool

An intelligent file renaming tool that uses Claude AI and MCP (Model Context Protocol) filesystem integration to analyze files and suggest better, more descriptive names.

## Features

- **Folder Selection**: Browse and select any folder on your local filesystem
- **AI-Powered Analysis**: Uses Claude AI to understand file content and suggest meaningful names
- **Smart Rename**: One-click rename with AI-suggested names
- **Excel Summary**: Automatically generates an Excel file with:
  - File names
  - Theme/category of each file
  - Brief summary of file contents
  - Suggested names
- **MCP Integration**: Uses @modelcontextprotocol/server-filesystem for secure file operations
- **Batch Processing**: Analyze all files in a folder at once

## Installation

1. Clone the repository:
```bash
git clone https://github.com/HarshaRao-GitHub/File_Name_Generator.git
cd File_Name_Generator
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file with your Anthropic API key:
```bash
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
```

## Configuration

Create a `.env` file in the root directory:

```env
ANTHROPIC_API_KEY=your_anthropic_api_key_here
PORT=3000
```

Get your Anthropic API key from: https://console.anthropic.com/

## Usage

1. Start the server:
```bash
npm start
```

2. Open your browser and navigate to `http://localhost:3000`

3. Enter a folder path in the input field and click "Load Folder"

4. Click on any file to:
   - View AI-generated analysis
   - See suggested file name
   - Get theme and summary

5. Click "Rename" to rename the file, or "Skip" to move to the next file

6. Use "Analyze All Files" to process all files in the folder at once

7. Click "Update Excel Summary" to create/update the Excel file with all analyzed files

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/files` | GET | List files in a directory |
| `/api/file-content` | GET | Read file content |
| `/api/suggest-name` | POST | Get AI suggestion for file name |
| `/api/rename` | POST | Rename a file |
| `/api/analyze-file` | POST | Get full file analysis |
| `/api/update-excel` | POST | Create/update Excel summary |
| `/api/analyze-folder` | POST | Analyze all files and create Excel |

## Tech Stack

- **Backend**: Node.js, Express
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **AI**: Anthropic Claude API
- **MCP**: @modelcontextprotocol/server-filesystem
- **Excel**: xlsx library

## Project Structure

```
File_Name_Generator/
├── server.js              # Express server
├── src/
│   ├── mcp-client.js      # MCP filesystem client
│   ├── ai-service.js      # Claude AI integration
│   └── excel-service.js   # Excel file generation
├── public/
│   ├── index.html         # Main UI
│   ├── styles.css         # Styling
│   └── app.js             # Frontend JavaScript
├── package.json
├── .env.example
└── README.md
```

## Screenshots

### Main Interface
The main interface allows you to:
- Enter a folder path
- View files in the folder
- Click files to analyze them

### File Analysis
When you select a file:
- See AI-generated theme and summary
- Get a suggested filename
- Rename or skip the file

### Excel Summary
The generated Excel file includes:
- File names and paths
- Themes and categories
- Brief summaries
- Suggested names
- Statistics sheet

## License

MIT License - see [LICENSE](LICENSE) for details.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
