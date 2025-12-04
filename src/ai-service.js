import Anthropic from '@anthropic-ai/sdk';
import path from 'path';

/**
 * AI Service for file analysis and name suggestions
 * Uses Claude API for intelligent file naming
 */
export class AIService {
  constructor() {
    this.client = null;
    this.initialized = false;
    this.initializeClient();
  }

  /**
   * Initialize the Anthropic client
   */
  initializeClient() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (apiKey) {
      this.client = new Anthropic({ apiKey });
      this.initialized = true;
      console.log('AI Service initialized with Anthropic API');
    } else {
      console.warn('ANTHROPIC_API_KEY not set - using fallback suggestions');
      this.initialized = false;
    }
  }

  /**
   * Suggest a better file name based on content
   */
  async suggestFileName(content, currentName) {
    if (!this.initialized) {
      return this.fallbackSuggestion(content, currentName);
    }

    try {
      const extension = path.extname(currentName);
      const truncatedContent = content.substring(0, 4000); // Limit content size

      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [
          {
            role: 'user',
            content: `Analyze this file content and suggest a clear, descriptive filename. The current filename is "${currentName}".

File Content:
${truncatedContent}

Please respond in JSON format with the following structure:
{
  "suggestedName": "descriptive-file-name${extension}",
  "reasoning": "Brief explanation of why this name is better",
  "confidence": "high/medium/low"
}

Guidelines for the filename:
- Use kebab-case (words separated by hyphens)
- Keep it concise but descriptive (3-5 words max)
- Preserve the original file extension
- Make it clear what the file contains or does
- Avoid generic names like "document" or "file"`
          }
        ]
      });

      const responseText = response.content[0].text;

      // Try to parse JSON from the response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          suggestedName: parsed.suggestedName,
          reasoning: parsed.reasoning,
          confidence: parsed.confidence || 'medium',
          currentName
        };
      }

      return this.fallbackSuggestion(content, currentName);
    } catch (error) {
      console.error('AI suggestion failed:', error.message);
      return this.fallbackSuggestion(content, currentName);
    }
  }

  /**
   * Analyze file content for theme and summary
   */
  async analyzeFile(content, fileName) {
    if (!this.initialized) {
      return this.fallbackAnalysis(content, fileName);
    }

    try {
      const truncatedContent = content.substring(0, 6000);
      const extension = path.extname(fileName);

      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 800,
        messages: [
          {
            role: 'user',
            content: `Analyze this file and provide a summary. The filename is "${fileName}".

File Content:
${truncatedContent}

Please respond in JSON format:
{
  "theme": "Main theme or category of this file (e.g., 'Configuration', 'Utility Script', 'Data Processing', 'Documentation', etc.)",
  "summary": "A 1-2 sentence summary of what this file contains or does",
  "suggestedName": "better-filename${extension}",
  "keywords": ["keyword1", "keyword2", "keyword3"]
}

Keep the summary concise and informative.`
          }
        ]
      });

      const responseText = response.content[0].text;

      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          theme: parsed.theme || 'Unknown',
          summary: parsed.summary || 'Unable to generate summary',
          suggestedName: parsed.suggestedName || fileName,
          keywords: parsed.keywords || [],
          fileName
        };
      }

      return this.fallbackAnalysis(content, fileName);
    } catch (error) {
      console.error('AI analysis failed:', error.message);
      return this.fallbackAnalysis(content, fileName);
    }
  }

  /**
   * Fallback suggestion when AI is not available
   */
  fallbackSuggestion(content, currentName) {
    const extension = path.extname(currentName);
    const baseName = path.basename(currentName, extension);

    // Simple heuristics for file naming
    let suggestedName = currentName;
    let reasoning = 'AI service unavailable - keeping original name';

    // Try to extract meaningful info from content
    const lines = content.split('\n').slice(0, 10);
    const firstLine = lines[0] || '';

    // Check for common patterns
    if (content.includes('function') || content.includes('const') || content.includes('class')) {
      // Likely JavaScript/TypeScript
      const funcMatch = content.match(/(?:function|class)\s+(\w+)/);
      if (funcMatch) {
        suggestedName = `${this.toKebabCase(funcMatch[1])}${extension}`;
        reasoning = `Named after main function/class: ${funcMatch[1]}`;
      }
    } else if (firstLine.startsWith('#')) {
      // Markdown - use the heading
      const heading = firstLine.replace(/^#+\s*/, '').trim();
      suggestedName = `${this.toKebabCase(heading)}${extension}`;
      reasoning = `Named after document heading: ${heading}`;
    } else if (content.includes('{') && content.includes('}')) {
      // JSON-like content
      try {
        const parsed = JSON.parse(content);
        if (parsed.name) {
          suggestedName = `${this.toKebabCase(parsed.name)}${extension}`;
          reasoning = `Named after JSON name field`;
        }
      } catch (e) {
        // Not valid JSON
      }
    }

    return {
      suggestedName,
      reasoning,
      confidence: 'low',
      currentName,
      fallback: true
    };
  }

  /**
   * Fallback analysis when AI is not available
   */
  fallbackAnalysis(content, fileName) {
    const extension = path.extname(fileName).toLowerCase();
    let theme = 'Unknown';
    let summary = 'Unable to analyze file content';

    // Determine theme based on extension and content
    const extensionThemes = {
      '.js': 'JavaScript Code',
      '.ts': 'TypeScript Code',
      '.py': 'Python Script',
      '.json': 'JSON Data',
      '.md': 'Documentation',
      '.txt': 'Text Document',
      '.html': 'Web Page',
      '.css': 'Stylesheet',
      '.yml': 'Configuration',
      '.yaml': 'Configuration',
      '.xml': 'XML Data',
      '.sql': 'Database Script',
      '.sh': 'Shell Script',
      '.env': 'Environment Config'
    };

    theme = extensionThemes[extension] || 'Unknown';

    // Generate basic summary
    const lineCount = content.split('\n').length;
    const charCount = content.length;
    summary = `${theme} file with ${lineCount} lines and ${charCount} characters.`;

    return {
      theme,
      summary,
      suggestedName: fileName,
      keywords: [],
      fileName,
      fallback: true
    };
  }

  /**
   * Convert string to kebab-case
   */
  toKebabCase(str) {
    return str
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .replace(/[\s_]+/g, '-')
      .replace(/[^\w-]/g, '')
      .toLowerCase()
      .substring(0, 50); // Limit length
  }
}
