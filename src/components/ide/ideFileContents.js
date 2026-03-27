// Default content for newly created files by extension
export const NEW_FILE_TEMPLATES = {
  py: `# New Python script — Qaulium Lab\n`,
  qasm: `OPENQASM 2.0;\ninclude "qelib1.inc";\n\nqreg q[1];\ncreg c[1];\n\n`,
  circuit: `{"version":1,"qubits":3,"ops":[]}`,
  ipynb: `{\n  "nbformat": 4,\n  "nbformat_minor": 5,\n  "cells": [\n    { "cell_type": "code", "source": ["# New notebook"] }\n  ]\n}`,
  md: `# New Document\n`,
  js: `// New JavaScript file\n`,
  ts: `// New TypeScript file\n`,
  txt: ``,
};

export const LANG_MAP = {
  qasm: 'plaintext',
  py: 'python',
  ipynb: 'json',
  md: 'markdown',
  txt: 'plaintext',
  js: 'javascript',
  ts: 'typescript',
  json: 'json',
  jsx: 'javascript',
  tsx: 'typescript',
  css: 'css',
  html: 'html',
};

export function getMonacoLang(filename) {
  const ext = filename.split('.').pop();
  return LANG_MAP[ext] || 'plaintext';
}

export function getNewFileContent(filename) {
  const ext = filename.split('.').pop();
  return NEW_FILE_TEMPLATES[ext] ?? '';
}
