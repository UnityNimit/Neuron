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
  loc: number;
  complexity: number;
  filePath: string;
}

export interface RawNetworkEndpoint {
  method: string;
  token: string;
  symbolName: string;
}

export interface RawNetworkCall {
  method: string;
  token: string;
  callerSymbol: string;
}

export interface RawFile {
  filePath: string;
  relativePath: string;
  name: string;
  extension: string;
  loc: number;
  complexity: number;
  symbols: RawSymbol[];
  imports: string[];
  calls: { caller: string; callee: string; line: number }[];
  endpoints: RawNetworkEndpoint[];
  networkCalls: RawNetworkCall[];
}

export interface ScanResult {
  files: RawFile[];
  directories: string[];
}

export interface ScanProgressInfo {
  phase: 'discovering' | 'parsing' | 'topology';
  current: number;
  total: number;
  detail: string;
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
  'env',
  '__pycache__',
  '.next',
  '.nuxt',
  'coverage',
  '.idea',
  '.cache',
  '.chroma',
  '.pytest_cache',
  'binaries',
  'bundle'
]);

const SUPPORTED_CODE_EXTS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
  '.py', '.rs', '.go', '.java', '.c', '.cpp', '.h', '.hpp',
  '.json', '.css', '.html', '.md', '.yaml', '.yml', '.sql', '.sh'
]);

const MAX_FILE_SIZE_BYTES = 1_000_000;

const yieldToEventLoop = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0));

function normalizeUri(raw: string): string {
  if (!raw) return '';
  let clean = raw.trim().replace(/^['"`]|['"`]$/g, '');
  clean = clean.replace(/^(https?:\/\/|wss?:\/\/)[^/]+\/?/, '');
  clean = clean.replace(/^\$\{[^}]+\}\/?/, '');
  clean = clean.split('?')[0].split('&')[0].trim().replace(/^\/+/, '');
  clean = clean.replace(/\{[^}]+\}/g, '*').replace(/:[\w]+/g, '*').replace(/\$\{[^}]+\}/g, '*');
  clean = clean.replace(/\/+/g, '/').replace(/\/$/, '');
  return clean;
}

export class AstScanner {
  public static async scanWorkspace(
    workspaceRoot: string,
    onProgress?: (info: ScanProgressInfo) => void
  ): Promise<ScanResult> {
    const candidateFiles: { fullPath: string; relPath: string; name: string; ext: string }[] = [];
    const directoriesSet = new Set<string>();

    onProgress?.({
      phase: 'discovering',
      current: 0,
      total: 0,
      detail: 'Discovering workspace files...'
    });
    await yieldToEventLoop();

    const dirStack: string[] = [workspaceRoot];
    let visitedDirs = 0;

    while (dirStack.length > 0) {
      const currentDir = dirStack.pop()!;
      let entries: fs.Dirent[] = [];
      try {
        entries = await fs.promises.readdir(currentDir, { withFileTypes: true });
      } catch {
        continue;
      }

      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        const relPath = path.relative(workspaceRoot, fullPath).replace(/\\/g, '/');

        if (entry.isDirectory()) {
          if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
            directoriesSet.add(relPath);
            dirStack.push(fullPath);
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (SUPPORTED_CODE_EXTS.has(ext)) {
            candidateFiles.push({ fullPath, relPath, name: entry.name, ext });
            const dirName = path.dirname(relPath).replace(/\\/g, '/');
            if (dirName && dirName !== '.') {
              directoriesSet.add(dirName);
            }
          }
        }
      }

      visitedDirs++;
      if (visitedDirs % 20 === 0) {
        onProgress?.({
          phase: 'discovering',
          current: candidateFiles.length,
          total: candidateFiles.length,
          detail: `Discovered ${candidateFiles.length} source files`
        });
        await yieldToEventLoop();
      }
    }

    const totalFiles = candidateFiles.length;
    const files: RawFile[] = [];

    onProgress?.({
      phase: 'parsing',
      current: 0,
      total: totalFiles,
      detail: totalFiles > 0 ? `Parsing ASTs (0/${totalFiles})` : 'No source files detected'
    });
    await yieldToEventLoop();

    const BATCH_SIZE = 8;
    for (let i = 0; i < totalFiles; i++) {
      const item = candidateFiles[i];
      const rawFile = await AstScanner.processFileAsync(item.fullPath, item.relPath, item.name, item.ext);
      if (rawFile) {
        files.push(rawFile);
      }

      if ((i + 1) % BATCH_SIZE === 0 || i === totalFiles - 1) {
        onProgress?.({
          phase: 'parsing',
          current: i + 1,
          total: totalFiles,
          detail: `Parsing ASTs (${i + 1}/${totalFiles})`
        });
        await yieldToEventLoop();
      }
    }

    return {
      files,
      directories: Array.from(directoriesSet)
    };
  }

  public static async processFileAsync(
    fullPath: string,
    relativePath: string,
    name: string,
    extension: string
  ): Promise<RawFile | null> {
    let content = '';
    try {
      const stat = await fs.promises.stat(fullPath);
      if (stat.size > MAX_FILE_SIZE_BYTES) {
        return null;
      }
      content = await fs.promises.readFile(fullPath, 'utf-8');
    } catch {
      return null;
    }

    const lines = content.split('\n');
    const loc = lines.length;

    const symbols: RawSymbol[] = [];
    const imports: string[] = [];
    const calls: { caller: string; callee: string; line: number }[] = [];
    const endpoints: RawNetworkEndpoint[] = [];
    const networkCalls: RawNetworkCall[] = [];
    let fileComplexity = 1;

    if (['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'].includes(extension)) {
      fileComplexity = AstScanner.parseJavaScriptTypeScript(
        content,
        relativePath,
        symbols,
        imports,
        calls,
        networkCalls
      );
    } else if (extension === '.py') {
      fileComplexity = AstScanner.parsePython(
        content,
        relativePath,
        symbols,
        imports,
        calls,
        endpoints
      );
    } else {
      // Heuristic decision count for non-JS/PY source files
      const branchMatches = content.match(/\b(if|else if|for|while|switch|case|catch)\b/g);
      fileComplexity = 1 + (branchMatches ? branchMatches.length : 0);
    }

    return {
      filePath: fullPath,
      relativePath,
      name,
      extension,
      loc,
      complexity: fileComplexity,
      symbols,
      imports,
      calls,
      endpoints,
      networkCalls
    };
  }

  private static parseJavaScriptTypeScript(
    content: string,
    relativePath: string,
    symbols: RawSymbol[],
    imports: string[],
    calls: { caller: string; callee: string; line: number }[],
    networkCalls: RawNetworkCall[]
  ): number {
    let ast: any;
    let totalComplexity = 1;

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
          'objectRestSpread',
          'optionalChaining',
          'nullishCoalescingOperator'
        ],
        errorRecovery: true
      });
    } catch {
      return totalComplexity;
    }

    interface ScopeFrame {
      name: string;
      symbolIndex: number;
      complexity: number;
    }

    const scopeStack: ScopeFrame[] = [];
    const recordedNames = new Set<string>();

    const pushScope = (fnName: string, kind: 'function' | 'class' | 'method', node: any) => {
      const startLine = node.loc?.start.line || 1;
      const endLine = node.loc?.end.line || startLine;
      const sym: RawSymbol = {
        name: fnName,
        kind,
        line: startLine,
        col: node.loc?.start.column || 0,
        endLine,
        loc: Math.max(1, endLine - startLine + 1),
        complexity: 1,
        filePath: relativePath
      };
      let symIdx = -1;
      if (!recordedNames.has(`${fnName}:${startLine}`)) {
        recordedNames.add(`${fnName}:${startLine}`);
        symIdx = symbols.length;
        symbols.push(sym);
      }
      scopeStack.push({ name: fnName, symbolIndex: symIdx, complexity: 1 });
    };

    const popScope = () => {
      const frame = scopeStack.pop();
      if (frame && frame.symbolIndex >= 0 && symbols[frame.symbolIndex]) {
        symbols[frame.symbolIndex].complexity = frame.complexity;
      }
    };

    const bumpComplexity = () => {
      totalComplexity++;
      const top = scopeStack[scopeStack.length - 1];
      if (top) top.complexity++;
    };

    try {
      traverse(ast, {
        ImportDeclaration(pathNode: any) {
          const source = pathNode.node.source?.value;
          if (source) {
            imports.push(source);
          }
        },

        IfStatement() { bumpComplexity(); },
        ForStatement() { bumpComplexity(); },
        ForInStatement() { bumpComplexity(); },
        ForOfStatement() { bumpComplexity(); },
        WhileStatement() { bumpComplexity(); },
        DoWhileStatement() { bumpComplexity(); },
        ConditionalExpression() { bumpComplexity(); },
        SwitchCase(p: any) { if (p.node.test) bumpComplexity(); },
        CatchClause() { bumpComplexity(); },

        FunctionDeclaration: {
          enter(pathNode: any) {
            const name = pathNode.node.id?.name;
            if (name) {
              pushScope(name, 'function', pathNode.node);
            } else {
              scopeStack.push({ name: '', symbolIndex: -1, complexity: 1 });
            }
          },
          exit() {
            popScope();
          }
        },

        ClassDeclaration: {
          enter(pathNode: any) {
            const name = pathNode.node.id?.name;
            if (name) {
              const startLine = pathNode.node.loc?.start.line || 1;
              const endLine = pathNode.node.loc?.end.line || startLine;
              if (!recordedNames.has(`${name}:${startLine}`)) {
                recordedNames.add(`${name}:${startLine}`);
                symbols.push({
                  name,
                  kind: 'class',
                  line: startLine,
                  col: pathNode.node.loc?.start.column || 0,
                  endLine,
                  loc: Math.max(1, endLine - startLine + 1),
                  complexity: 1,
                  filePath: relativePath
                });
              }
            }
          }
        },

        ClassMethod: {
          enter(pathNode: any) {
            const name = pathNode.node.key?.name;
            if (name && name !== 'constructor') {
              pushScope(name, 'method', pathNode.node);
            } else {
              scopeStack.push({ name: name || '', symbolIndex: -1, complexity: 1 });
            }
          },
          exit() {
            popScope();
          }
        },

        ObjectMethod: {
          enter(pathNode: any) {
            const name = pathNode.node.key?.name;
            if (name) {
              pushScope(name, 'method', pathNode.node);
            } else {
              scopeStack.push({ name: '', symbolIndex: -1, complexity: 1 });
            }
          },
          exit() {
            popScope();
          }
        },

        ArrowFunctionExpression: {
          enter(pathNode: any) {
            let assignedName = '';
            const parent = pathNode.parentPath?.node;
            if (parent?.type === 'VariableDeclarator' && parent.id?.name) {
              assignedName = parent.id.name;
            } else if (parent?.type === 'ObjectProperty' && parent.key?.name) {
              assignedName = parent.key.name;
            } else if (parent?.type === 'ExportDefaultDeclaration') {
              assignedName = 'defaultExport';
            }

            if (assignedName) {
              pushScope(assignedName, 'function', pathNode.node);
            } else {
              // Inherit nearest named scope so calls inside hooks/callbacks attribute to outer component/function
              const nearest = [...scopeStack].reverse().find(f => f.name)?.name || '';
              scopeStack.push({ name: nearest, symbolIndex: -1, complexity: 1 });
            }
          },
          exit() {
            popScope();
          }
        },

        FunctionExpression: {
          enter(pathNode: any) {
            let assignedName = pathNode.node.id?.name || '';
            const parent = pathNode.parentPath?.node;
            if (!assignedName && parent?.type === 'VariableDeclarator' && parent.id?.name) {
              assignedName = parent.id.name;
            }
            if (assignedName) {
              pushScope(assignedName, 'function', pathNode.node);
            } else {
              const nearest = [...scopeStack].reverse().find(f => f.name)?.name || '';
              scopeStack.push({ name: nearest, symbolIndex: -1, complexity: 1 });
            }
          },
          exit() {
            popScope();
          }
        },

        CallExpression(pathNode: any) {
          const node = pathNode.node;
          const activeFrame = [...scopeStack].reverse().find(f => f.name);
          const callerName = activeFrame?.name || '';

          let calleeName = '';
          if (node.callee?.type === 'Identifier') {
            calleeName = node.callee.name;
          } else if (node.callee?.type === 'MemberExpression' && node.callee.property?.name) {
            calleeName = node.callee.property.name;
          }

          // Track dynamic require imports as well
          if (
            calleeName === 'require' &&
            node.arguments?.[0]?.type === 'StringLiteral' &&
            node.arguments[0].value
          ) {
            imports.push(node.arguments[0].value);
          }

          if (calleeName && callerName && calleeName !== callerName) {
            calls.push({
              caller: callerName,
              callee: calleeName,
              line: node.loc?.start.line || 1
            });
          }

          // Cross-stack fetch / axios / WebSocket detection
          if (calleeName === 'fetch' || calleeName === 'get' || calleeName === 'post' || calleeName === 'put' || calleeName === 'delete') {
            const firstArg = node.arguments?.[0];
            if (firstArg?.type === 'StringLiteral' && firstArg.value) {
              const token = normalizeUri(firstArg.value);
              if (token) {
                networkCalls.push({
                  method: calleeName === 'fetch' ? 'GET' : calleeName.toUpperCase(),
                  token,
                  callerSymbol: callerName
                });
              }
            }
          }
        }
      });
    } catch {
      // Graceful error recovery on malformed AST branches
    }

    return totalComplexity;
  }

  private static parsePython(
    content: string,
    relativePath: string,
    symbols: RawSymbol[],
    imports: string[],
    calls: { caller: string; callee: string; line: number }[],
    endpoints: RawNetworkEndpoint[]
  ): number {
    const lines = content.split('\n');
    const defRegex = /^([ \t]*)(?:async\s+)?def\s+([a-zA-Z0-9_]+)\s*\(/;
    const classRegex = /^([ \t]*)class\s+([a-zA-Z0-9_]+)\s*[:\(]/;
    const importRegex = /^[ \t]*(?:from\s+([a-zA-Z0-9_.]+)\s+import|import\s+([a-zA-Z0-9_., ]+))/;
    const routeDecRegex = /^[ \t]*@(?:app|router)\.(get|post|put|delete|websocket|api_route)\s*\(\s*['"`]([^'"`]+)['"`]/;
    const callRegex = /\b([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g;
    const complexityRegex = /\b(if|elif|for|while|except|with|match)\b/;

    const PY_KEYWORDS = new Set([
      'def', 'class', 'if', 'elif', 'else', 'for', 'while', 'return', 'print',
      'len', 'str', 'int', 'float', 'bool', 'list', 'dict', 'set', 'tuple',
      'range', 'enumerate', 'zip', 'isinstance', 'hasattr', 'getattr', 'super',
      'open', 'min', 'max', 'sum', 'abs', 'round', 'sorted', 'any', 'all'
    ]);

    const scopeStack: { indent: number; name: string; symIdx: number }[] = [];
    let pendingRoute: { method: string; token: string } | null = null;
    let totalComplexity = 1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      const lineNum = i + 1;

      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }

      const indent = line.length - line.trimStart().length;

      // Pop scopes that ended based on indentation
      while (scopeStack.length > 0 && indent <= scopeStack[scopeStack.length - 1].indent) {
        const closed = scopeStack.pop()!;
        if (closed.symIdx >= 0 && symbols[closed.symIdx]) {
          symbols[closed.symIdx].endLine = Math.max(symbols[closed.symIdx].line, lineNum - 1);
          symbols[closed.symIdx].loc = symbols[closed.symIdx].endLine - symbols[closed.symIdx].line + 1;
        }
      }

      const routeMatch = line.match(routeDecRegex);
      if (routeMatch) {
        const tok = normalizeUri(routeMatch[2]);
        if (tok) {
          pendingRoute = { method: routeMatch[1].toUpperCase(), token: tok };
        }
        continue;
      }

      const defMatch = line.match(defRegex);
      if (defMatch) {
        const fnName = defMatch[2];
        const symIdx = symbols.length;
        symbols.push({
          name: fnName,
          kind: indent > 0 ? 'method' : 'function',
          line: lineNum,
          col: indent,
          endLine: lineNum,
          loc: 1,
          complexity: 1,
          filePath: relativePath
        });
        scopeStack.push({ indent, name: fnName, symIdx });

        if (pendingRoute) {
          endpoints.push({
            method: pendingRoute.method,
            token: pendingRoute.token,
            symbolName: fnName
          });
          pendingRoute = null;
        }
        continue;
      }

      const classMatch = line.match(classRegex);
      if (classMatch) {
        const clsName = classMatch[2];
        const symIdx = symbols.length;
        symbols.push({
          name: clsName,
          kind: 'class',
          line: lineNum,
          col: indent,
          endLine: lineNum,
          loc: 1,
          complexity: 1,
          filePath: relativePath
        });
        scopeStack.push({ indent, name: clsName, symIdx });
        continue;
      }

      const impMatch = line.match(importRegex);
      if (impMatch) {
        const rawMod = (impMatch[1] || impMatch[2] || '').trim();
        if (rawMod) {
          for (const part of rawMod.split(',')) {
            const cleanMod = part.trim().split(/\s+as\s+/)[0].trim();
            if (cleanMod) imports.push(cleanMod);
          }
        }
        continue;
      }

      if (complexityRegex.test(trimmed)) {
        totalComplexity++;
        const currentScope = scopeStack[scopeStack.length - 1];
        if (currentScope && symbols[currentScope.symIdx]) {
          symbols[currentScope.symIdx].complexity++;
        }
      }

      // Extract function calls inside current active scope
      const activeScope = scopeStack[scopeStack.length - 1];
      if (activeScope) {
        let m: RegExpExecArray | null;
        callRegex.lastIndex = 0;
        while ((m = callRegex.exec(trimmed)) !== null) {
          const callee = m[1];
          if (!PY_KEYWORDS.has(callee) && callee !== activeScope.name) {
            calls.push({
              caller: activeScope.name,
              callee,
              line: lineNum
            });
          }
        }
      }
    }

    // Close remaining open scopes at EOF
    while (scopeStack.length > 0) {
      const closed = scopeStack.pop()!;
      if (closed.symIdx >= 0 && symbols[closed.symIdx]) {
        symbols[closed.symIdx].endLine = Math.max(symbols[closed.symIdx].line, lines.length);
        symbols[closed.symIdx].loc = symbols[closed.symIdx].endLine - symbols[closed.symIdx].line + 1;
      }
    }

    return totalComplexity;
  }
}
