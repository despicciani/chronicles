import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? sources(file) : /\.tsx?$/.test(file) ? [file] : [];
  });
}

test('shared rules and services do not depend on React components or campaign providers', () => {
  for (const file of [...sources('src/shared'), ...sources('src/services')]) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /from\s+['"][^'"]*(?:components\/|context\/|react(?:['"/]))/, file);
  }
  for (const file of sources('src/context')) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /from\s+['"][^'"]*components\//, file);
  }
});

test('UI consumers declare their fields and do not import the campaign coordinator', () => {
  for (const file of sources('src/components')) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /from\s+['"][^'"]*CampaignContext['"]/, file);
    assert.doesNotMatch(source, /\buseCampaign\(/, file);
  }
});

test('component modules expose renderers rather than commands used by their siblings', () => {
  for (const file of sources('src/components')) {
    const source = readFileSync(file, 'utf8');
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    for (const node of ast.statements) {
      if (!ts.isImportDeclaration(node) || !node.importClause?.namedBindings || !ts.isNamedImports(node.importClause.namedBindings)) continue;
      if (!/^\.\//.test((node.moduleSpecifier as ts.StringLiteral).text)) continue;
      for (const binding of node.importClause.namedBindings.elements) {
        assert.ok(!/^open[A-Z]/.test(binding.name.text), `${file}: import command ${binding.name.text} from services`);
      }
    }
  }
});
