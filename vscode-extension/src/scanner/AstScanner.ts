// vscode-extension/src/scanner/AstScanner.ts
import * as fs from 'fs';
import * as path from 'path';
import { parse as babelParse } from '@babel/parser';
import traverseModule from '@babel/traverse';

// Handle esm/cjs interoperability for babel traverse
const traverse = (traverseModule as any).default || traverseModule;

export interface RawSymbol {
  name: string;
  kind: 'function' | 'class' | 'method';
  line: number;
  col: number;
  endLine: number;
  filePath: string;
}

export interface RawFile {
  filePath: string;
  relativePath: string;
  name: string;
  extension: string;
  loc: number;
  symbols: RawSymbol[];
  imports: string[];
  calls: { caller: string; callee: string; line: number }[];
}

export interface ScanResult {
  files: RawFile[];
  directories: string[];
}

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.vscode',
  '.neuron',
  'dist',
  'build',
  'target',
  'venv',
  '.venv',
  '__pycache__',
  '.next',
  '.nuxt',
  'coverage',
  '.idea'
]);

const SUPPORTED_CODE_EXTS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
  '.py', '.rs', '.go', '.java', '.c', '.cpp', '.h', '.hpp',
  '.json', '.css', '.html', '.md', '.yaml', '.yml'
]);

export class AstScanner {
  public static async scanWorkspace(workspaceRoot: string): Promise<ScanResult> {
    const files: RawFile[] = [];
    const directoriesSet = new Set<string>();

    function walkDir(currentDir: string) {
      let entries: fs.Dirent[] = [];
      try {
        entries = fs.readdirSync(currentDir, { withFileTypes: true });
      } catch (err) {
        return;
      }

      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        const relPath = path.relative(workspaceRoot, fullPath).replace(/\\/g, '/');

        if (entry.isDirectory()) {
          if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
            directoriesSet.add(relPath);
            walkDir(fullPath);
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (SUPPORTED_CODE_EXTS.has(ext)) {
            const rawFile = AstScanner.processFile(fullPath, relPath, entry.name, ext);
            if (rawFile) {
              files.push(rawFile);
              const dirName = path.dirname(relPath).replace(/\\/g, '/');
              if (dirName && dirName !== '.') {
                directoriesSet.add(dirName);
              }
            }
          }
        }
      }
    }

    walkDir(workspaceRoot);

    return {
      files,
      directories: Array.from(directoriesSet)
    };
  }

  public static processFile(
    fullPath: string,
    relativePath: string,
    name: string,
    extension: string
  ): RawFile | null {
    let content = '';
    try {
      content = fs.readFileSync(fullPath, 'utf-8');
    } catch {
      return null;
    }

    const lines = content.split('\n');
    const loc = lines.length;

    const symbols: RawSymbol[] = [];
    const imports: string[] = [];
    const calls: { caller: string; callee: string; line: number }[] = [];

    if (['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'].includes(extension)) {
      AstScanner.parseJavaScriptTypeScript(content, relativePath, symbols, imports, calls);
    } else if (extension === '.py') {
      AstScanner.parsePython(content, relativePath, symbols, imports, calls);
    }

    return {
      filePath: fullPath,
      relativePath,
      name,
      extension,
      loc,
      symbols,
      imports,
      calls
    };
  }

  private static parseJavaScriptTypeScript(
    content: string,
    relativePath: string,
    symbols: RawSymbol[],
    imports: string[],
    calls: { caller: string; callee: string; line: number }[]
  ) {
    let ast: any;
    try {
      ast = babelParse(content, {
        sourceType: 'module',
        plugins: [
          'jsx',
          'typescript',
          ['decorators', { decoratorsBeforeExport: true }],
          'classProperties',
          'asyncGenerators',
          'dynamicImport',
          'objectRestSpread'
        ],
        errorRecovery: true
      });
    } catch {
      return;
    }

    let currentFunction: string | null = null;

    try {
      traverse(ast, {
        ImportDeclaration(pathNode: any) {
          const source = pathNode.node.source?.value;
          if (source) {
            imports.push(source);
          }
        },

        FunctionDeclaration(pathNode: any) {
          const node = pathNode.node;
          if (node.id?.name) {
            const sym: RawSymbol = {
              name: node.id.name,
              kind: 'function',
              line: node.loc?.start.line || 1,
              col: node.loc?.start.column || 0,
              endLine: node.loc?.end.line || 1,
              filePath: relativePath
            };
            symbols.push(sym);
          }
        },

        ClassDeclaration(pathNode: any) {
          const node = pathNode.node;
          if (node.id?.name) {
            symbols.push({
              name: node.id.name,
              kind: 'class',
              line: node.loc?.start.line || 1,
              col: node.loc?.start.column || 0,
              endLine: node.loc?.end.line || 1,
              filePath: relativePath
            });
          }
        },

        ClassMethod(pathNode: any) {
          const node = pathNode.node;
          const name = node.key?.name;
          if (name) {
            symbols.push({
              name,
              kind: 'method',
              line: node.loc?.start.line || 1,
              col: node.loc?.start.column || 0,
              endLine: node.loc?.end.line || 1,
              filePath: relativePath
            });
          }
        },

        VariableDeclarator(pathNode: any) {
          const node = pathNode.node;
          const isFunc =
            node.init &&
            (node.init.type === 'ArrowFunctionExpression' ||
              node.init.type === 'FunctionExpression');
          if (isFunc && node.id?.name) {
            symbols.push({
              name: node.id.name,
              kind: 'function',
              line: node.loc?.start.line || 1,
              col: node.loc?.start.column || 0,
              endLine: node.loc?.end.line || 1,
              filePath: relativePath
            });
          }
        },

        CallExpression(pathNode: any) {
          const node = pathNode.node;
          let calleeName = '';
          if (node.callee?.type === 'Identifier') {
            calleeName = node.callee.name;
          } else if (node.callee?.type === 'MemberExpression' && node.callee.property?.name) {
            calleeName = node.callee.property.name;
          }

          if (calleeName && currentFunction) {
            calls.push({
              caller: currentFunction,
              callee: calleeName,
              line: node.loc?.start.line || 1
            });
          }
        }
      });
    } catch {
      // Graceful error recovery on malformed AST branches
    }
  }

  private static parsePython(
    content: string,
    relativePath: string,
    symbols: RawSymbol[],
    imports: string[],
    calls: { caller: string; callee: string; line: number }[]
  ) {
    const lines = content.split('\n');
    const funcRegex = /^[ \t]*def\s+([a-zA-Z0-9_]+)\s*\(/;
    const classRegex = /^[ \t]*class\s+([a-zA-Z0-9_]+)\s*[:\(]/;
    const importRegex = /^[ \t]*(?:from\s+([a-zA-Z0-9_.]+)\s+import|import\s+([a-zA-Z0-9_., ]+))/;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNum = i + 1;

      const funcMatch = line.match(funcRegex);
      if (funcMatch) {
        symbols.push({
          name: funcMatch[1],
          kind: line.startsWith('    ') || line.startsWith('\t') ? 'method' : 'function',
          line: lineNum,
          col: line.indexOf(funcMatch[1]),
          endLine: lineNum,
          filePath: relativePath
        });
        continue;
      }

      const classMatch = line.match(classRegex);
      if (classMatch) {
        symbols.push({
          name: classMatch[1],
          kind: 'class',
          line: lineNum,
          col: line.indexOf(classMatch[1]),
          endLine: lineNum,
          filePath: relativePath
        });
        continue;
      }

      const impMatch = line.match(importRegex);
      if (impMatch) {
        const module = (impMatch[1] || impMatch[2] || '').trim();
        if (module) {
          imports.push(module);
        }
      }
    }
  }
}
