function createPreviewDataUrl(circuit) {
    const width = 440;
    const height = 210;
    const steps = Math.max(circuit.depth || 1, 8);
    const qubits = Math.max(circuit.qubits || 1, 3);
    const gateSize = 12;
    const laneGap = 34;

    const wires = Array.from({ length: qubits }).map((_, row) => {
        const y = 34 + row * laneGap;
        return `<line x1="24" y1="${y}" x2="${width - 24}" y2="${y}" stroke="#5d6d84" stroke-width="2" stroke-linecap="round" />`;
    });

    const gates = Array.from({ length: Math.min(steps, 14) }).map((_, idx) => {
        const x = 42 + idx * ((width - 82) / Math.min(steps, 14));
        const y = 28 + (idx % qubits) * laneGap;
        return `<rect x="${x}" y="${y}" width="${gateSize}" height="${gateSize}" rx="3" fill="#0f766e" opacity="${0.55 + (idx % 3) * 0.12}" />`;
    });

    const svg = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
        '<defs>',
        '<linearGradient id="hubg" x1="0" y1="0" x2="1" y2="1">',
        '<stop offset="0%" stop-color="#0f172a"/>',
        '<stop offset="100%" stop-color="#0f766e"/>',
        '</linearGradient>',
        '</defs>',
        '<rect width="100%" height="100%" fill="url(#hubg)" rx="14"/>',
        `<text x="20" y="20" fill="#dbeafe" font-size="11" font-family="IBM Plex Sans">QauliumHub circuit preview</text>`,
        ...wires,
        ...gates,
        '</svg>',
    ].join('');

    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const mockRepoData = {
    'qaulium-labs/quantum-finance-primitives': {
        repo: {
            owner: 'qaulium-labs',
            name: 'quantum-finance-primitives',
            visibility: 'private',
            primaryLanguage: 'Python',
            updatedAt: '2026-03-15T10:04:00.000Z',
            defaultBranch: 'main',
            branches: ['main', 'release/2026-q1'],
            description: 'Hybrid quantum-classical experiments for finance models.',
            badgeCounts: {
                circuits: 12,
                models: 4,
                runs: 21,
            },
        },
        files: {
            'README.md': '# Quantum Finance Primitives\n\nContains baseline options pricing experiments.',
            'circuits/pricing.qasm': 'OPENQASM 2.0;\ninclude "qelib1.inc";\nqreg q[3];\ncreg c[3];\nh q[0];\ncx q[0],q[1];\nrz(0.52) q[1];\nmeasure q -> c;',
            'circuits/hedging.qasm3': 'OPENQASM 3;\nqubit[4] q;\nbit[4] c;\nh q[0];\ncz q[0], q[2];\nrx(0.33) q[1];\nmeasure q -> c;',
            'models/greeks.py': 'def estimate_delta(samples):\n    return sum(samples) / max(len(samples), 1)',
            'runs/summary.json': '{"latest":"run_2026_03_14","status":"success"}',
        },
        pullRequests: [
            {
                id: 'pr-482',
                title: 'Refine transpilation path for pricing.qasm',
                author: 'ada.l',
                state: 'open',
                updatedAt: '2026-03-15T09:14:00.000Z',
                comments: 4,
            },
            {
                id: 'pr-476',
                title: 'Cache circuit metadata snapshots in worker',
                author: 'leo.k',
                state: 'review',
                updatedAt: '2026-03-14T18:22:00.000Z',
                comments: 9,
            },
        ],
        issues: [
            {
                id: 'issue-991',
                title: 'Support QASM include path rewriting',
                author: 'team-hub',
                severity: 'high',
                status: 'open',
                updatedAt: '2026-03-15T08:45:00.000Z',
            },
            {
                id: 'issue-988',
                title: 'Drift between metadata and tree after force push',
                author: 'infra.ops',
                severity: 'medium',
                status: 'investigating',
                updatedAt: '2026-03-14T21:01:00.000Z',
            },
        ],
    },
    'quantum-foundry/noise-bench-suite': {
        repo: {
            owner: 'quantum-foundry',
            name: 'noise-bench-suite',
            visibility: 'internal',
            primaryLanguage: 'TypeScript',
            updatedAt: '2026-03-14T16:41:00.000Z',
            defaultBranch: 'main',
            branches: ['main', 'benchmark/q2'],
            description: 'Benchmark corpus for noise-aware circuit behavior.',
            badgeCounts: {
                circuits: 34,
                models: 7,
                runs: 84,
            },
        },
        files: {
            'README.md': '# Noise Bench Suite\n\nA repository of benchmark workloads for noise models.',
            'circuits/t1_relaxation.qasm': 'OPENQASM 2.0;\ninclude "qelib1.inc";\nqreg q[5];\ncreg c[5];\nfor i in [0:4] {\n  h q[i];\n}\nmeasure q -> c;',
            'circuits/t2_decoherence.qasm': 'OPENQASM 2.0;\ninclude "qelib1.inc";\nqreg q[4];\ncreg c[4];\nx q[0];\nbarrier q;\nmeasure q -> c;',
            'metadata/calibration.yaml': 'provider: internal-sim\nversion: 1.3.2\nwindow: nightly',
            'scripts/report.ts': 'export function summarizeDepth(depths: number[]) {\n  return Math.max(...depths);\n}',
        },
        pullRequests: [
            {
                id: 'mr-82',
                title: 'Add benchmark tags for depth-balanced circuits',
                author: 'nina.r',
                state: 'open',
                updatedAt: '2026-03-15T07:11:00.000Z',
                comments: 2,
            },
        ],
        issues: [
            {
                id: 'issue-412',
                title: 'Model adapter fails for dynamic shot schedules',
                author: 'runner-bot',
                severity: 'high',
                status: 'open',
                updatedAt: '2026-03-15T06:22:00.000Z',
            },
            {
                id: 'issue-401',
                title: 'Need ingestion validation on malformed qasm payloads',
                author: 'nina.r',
                severity: 'medium',
                status: 'open',
                updatedAt: '2026-03-13T17:18:00.000Z',
            },
        ],
    },
};

export const QAULIUM_HUB_INLINE_FILE_LIMIT_BYTES = 512 * 1024;
const RESERVED_REPO_NAMES = new Set(['.', '..', '.git']);
const PATH_FRAGMENT_FORBIDDEN = /(^\/|\\|\.\.|\/\.git(?:\/|$)|^\.git$)/;

function nowIso() {
    return new Date().toISOString();
}

function estimateBytes(content) {
    return new TextEncoder().encode(String(content || '')).length;
}

function assertInlineFileSize(content) {
    if (estimateBytes(content) > QAULIUM_HUB_INLINE_FILE_LIMIT_BYTES) {
        throw new Error('File is too large for Hub inline editing.');
    }
}

function ensureRecordInitialized(record) {
    if (record.__initialized) return;

    const defaultBranch = record.repo.defaultBranch || 'main';
    const sourceFiles = { ...(record.files || {}) };
    record.branchFiles = record.branchFiles || {};
    record.branchFiles[defaultBranch] = { ...sourceFiles };
    record.repo.branches = Array.from(new Set([...(record.repo.branches || []), defaultBranch]));
    record.commits = record.commits || [];
    record.__initialized = true;
}

function getBranchFiles(record, ref = '') {
    ensureRecordInitialized(record);
    const activeRef = ref || record.repo.defaultBranch || 'main';
    if (!record.branchFiles[activeRef]) {
        const baseRef = record.repo.defaultBranch || 'main';
        record.branchFiles[activeRef] = { ...(record.branchFiles[baseRef] || {}) };
        if (!record.repo.branches.includes(activeRef)) {
            record.repo.branches = [...record.repo.branches, activeRef];
        }
    }
    return record.branchFiles[activeRef];
}

function validateRepoInput({ owner, name }) {
    const normalizedOwner = String(owner || '').trim();
    const normalizedName = String(name || '').trim();

    if (!normalizedOwner || !normalizedName) {
        throw new Error('Owner and repository name are required.');
    }
    if (!/^[a-z0-9._-]+$/i.test(normalizedOwner)) {
        throw new Error('Owner contains invalid characters.');
    }
    if (!/^[a-z0-9._-]+$/i.test(normalizedName)) {
        throw new Error('Repository name contains invalid characters.');
    }
    if (RESERVED_REPO_NAMES.has(normalizedName.toLowerCase())) {
        throw new Error('Repository name is reserved.');
    }
    return { owner: normalizedOwner, name: normalizedName };
}

function validatePath(path) {
    const normalized = String(path || '').trim();
    if (!normalized) throw new Error('Path is required.');
    if (PATH_FRAGMENT_FORBIDDEN.test(normalized)) {
        throw new Error('Path contains forbidden fragments.');
    }
    return normalized.replace(/\/+/g, '/');
}

function pushCommit(record, { ref, message, author, changedPaths }) {
    const commit = {
        id: `c_${Math.random().toString(36).slice(2, 10)}`,
        ref,
        message: String(message || 'Update repository').trim(),
        author: String(author || 'qauliumhub-bot').trim(),
        changedPaths: [...new Set(changedPaths || [])],
        committedAt: nowIso(),
    };
    record.commits.unshift(commit);
    record.repo.updatedAt = commit.committedAt;
    return commit;
}

function keyFromRepo(owner, repo) {
    return `${owner}/${repo}`;
}

function isCircuitPath(path) {
    const lowered = (path || '').toLowerCase();
    return lowered.endsWith('.qasm') || lowered.endsWith('.qasm3');
}

function inferContentType(path) {
    if (path.endsWith('.qasm') || path.endsWith('.qasm3')) return 'text/x-qasm';
    if (path.endsWith('.md')) return 'text/markdown';
    if (path.endsWith('.json')) return 'application/json';
    if (path.endsWith('.py')) return 'text/x-python';
    if (path.endsWith('.yaml') || path.endsWith('.yml')) return 'text/yaml';
    if (path.endsWith('.ts')) return 'text/typescript';
    return 'text/plain';
}

function buildTree(paths, basePath = '') {
    const seen = new Map();
    const normalizedBase = basePath ? `${basePath.replace(/\/+$/, '')}/` : '';

    paths
        .filter((path) => !normalizedBase || path.startsWith(normalizedBase))
        .forEach((path) => {
            const relative = normalizedBase ? path.slice(normalizedBase.length) : path;
            const firstToken = relative.split('/')[0];
            if (!firstToken) return;

            const fullPath = normalizedBase ? `${normalizedBase}${firstToken}` : firstToken;
            if (relative.includes('/')) {
                seen.set(fullPath, { type: 'dir', name: firstToken, path: fullPath });
                return;
            }

            seen.set(fullPath, {
                type: 'file',
                name: firstToken,
                path: fullPath,
                size: path.length * 7,
            });
        });

    return Array.from(seen.values()).sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
    });
}

function parseCircuitStats(content = '') {
    const lines = content.split(/\r?\n/);
    const qubitMatch = content.match(/qreg\s+\w+\[(\d+)\]/i) || content.match(/qubit\[(\d+)\]/i);
    const qubits = qubitMatch ? Number(qubitMatch[1]) : 1;

    const gateTokens = ['h', 'x', 'y', 'z', 'rx', 'ry', 'rz', 'u3', 'u2', 'u1', 'cx', 'cz', 'swap', 'measure'];
    const gateBreakdown = gateTokens.reduce((acc, token) => {
        const expression = new RegExp(`\\b${token}\\b`, 'gi');
        const matches = content.match(expression);
        if (matches?.length) acc[token] = matches.length;
        return acc;
    }, {});

    const gates = Object.values(gateBreakdown).reduce((sum, count) => sum + count, 0);
    const depth = Math.max(lines.filter((line) => line.trim() && !line.trim().startsWith('//')).length - 2, 1);

    return {
        qubits,
        depth,
        gates,
        twoQubitGates: (gateBreakdown.cx || 0) + (gateBreakdown.cz || 0) + (gateBreakdown.swap || 0),
        gateBreakdown,
        indexedAt: new Date().toISOString(),
    };
}

function withDelay(result, ms = 120) {
    return new Promise((resolve) => {
        setTimeout(() => resolve(result), ms);
    });
}

export function createQauliumHubClient({ mode = 'mock', baseUrl = '/api/hub', token = '' } = {}) {
    const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

    const fetchLive = async (path, options = {}) => {
        const response = await fetch(`${baseUrl}${path}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...authHeaders,
                ...(options.headers || {}),
            },
        });

        if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            const message = payload?.error?.message || `Hub API error (${response.status})`;
            throw new Error(message);
        }

        return response.json();
    };

    const mock = {
        async getCurrentUser() {
            return withDelay({
                userId: 'u_123',
                username: 'ada.l',
                displayName: 'Ada Lovelace',
                orgs: ['qaulium-labs', 'quantum-foundry'],
            });
        },
        async listRepos({ query = '', sort = 'updated' } = {}) {
            const items = Object.values(mockRepoData).map((entry) => ({ ...entry.repo }));
            const term = query.trim().toLowerCase();
            const filtered = term
                ? items.filter((repo) => {
                    const key = `${repo.owner}/${repo.name}`.toLowerCase();
                    return key.includes(term) || (repo.description || '').toLowerCase().includes(term);
                })
                : items;

            filtered.sort((a, b) => {
                if (sort === 'name') {
                    return `${a.owner}/${a.name}`.localeCompare(`${b.owner}/${b.name}`);
                }
                return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
            });

            return withDelay(filtered);
        },
        async getRepoDetails(owner, repo) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            ensureRecordInitialized(record);
            return withDelay({ ...record.repo });
        },
        async getRepoTree(owner, repo, { ref = '', path = '' } = {}) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            const files = getBranchFiles(record, ref);
            return withDelay(buildTree(Object.keys(files), path));
        },
        async getFile(owner, repo, { ref = '', path }) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            const safePath = validatePath(path);
            const files = getBranchFiles(record, ref);
            const content = files[safePath];
            if (typeof content !== 'string') throw new Error('File not found');
            return withDelay({
                path: safePath,
                contentType: inferContentType(safePath),
                encoding: 'utf-8',
                content,
            });
        },
        async getPullRequests(owner, repo) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            return withDelay(record.pullRequests);
        },
        async getIssues(owner, repo) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            return withDelay(record.issues);
        },
        async getCircuitMetadata(owner, repo, { ref = '', path }) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            const safePath = validatePath(path);
            const files = getBranchFiles(record, ref);
            const content = files[safePath];
            if (!isCircuitPath(safePath) || typeof content !== 'string') {
                throw new Error('Metadata not available for this file');
            }
            return withDelay(parseCircuitStats(content));
        },
        async getCircuitPreview(owner, repo, { ref = '', path }) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            const safePath = validatePath(path);
            const files = getBranchFiles(record, ref);
            const content = files[safePath];
            if (!isCircuitPath(safePath) || typeof content !== 'string') {
                throw new Error('Preview not available for this file');
            }
            const metadata = parseCircuitStats(content);
            return withDelay({
                url: createPreviewDataUrl(metadata),
                expiresAt: new Date(Date.now() + 1000 * 60 * 10).toISOString(),
            });
        },
        async createRepo(payload) {
            const { owner, name } = validateRepoInput(payload || {});
            const key = keyFromRepo(owner, name);
            if (mockRepoData[key]) {
                throw new Error('Repository already exists.');
            }

            const description = String(payload?.description || '').trim();
            const visibility = payload?.visibility || 'private';
            mockRepoData[key] = {
                repo: {
                    owner,
                    name,
                    visibility,
                    primaryLanguage: 'QASM',
                    updatedAt: nowIso(),
                    defaultBranch: 'main',
                    branches: ['main'],
                    description,
                    badgeCounts: {
                        circuits: 0,
                        models: 0,
                        runs: 0,
                    },
                },
                files: {
                    'README.md': `# ${name}\n\nInitialized by QauliumHub.`,
                },
                pullRequests: [],
                issues: [],
            };

            ensureRecordInitialized(mockRepoData[key]);
            pushCommit(mockRepoData[key], {
                ref: 'main',
                message: 'Initialize repository',
                author: 'qauliumhub-bot',
                changedPaths: ['README.md'],
            });

            return withDelay({ ...mockRepoData[key].repo });
        },
        async deleteRepo(owner, repo) {
            const key = keyFromRepo(owner, repo);
            if (!mockRepoData[key]) throw new Error('Repository not found');
            delete mockRepoData[key];
            return withDelay({ success: true });
        },
        async ensureWriteBranch(owner, repo, { baseRef = 'main', username = 'user' } = {}) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');

            ensureRecordInitialized(record);
            const safeBaseRef = String(baseRef || record.repo.defaultBranch || 'main').trim();
            const handle = String(username || 'user').toLowerCase().replace(/[^a-z0-9._-]/g, '-') || 'user';
            const writeRef = `qauliumhub/${handle}/${safeBaseRef}`;

            if (!record.branchFiles[writeRef]) {
                const baseFiles = getBranchFiles(record, safeBaseRef);
                record.branchFiles[writeRef] = { ...baseFiles };
                if (!record.repo.branches.includes(writeRef)) {
                    record.repo.branches = [...record.repo.branches, writeRef];
                }
            }

            return withDelay({ ref: writeRef, created: true });
        },
        async createOrUpdateFile(owner, repo, { ref = '', path, content = '', message = 'Update file', author = 'qauliumhub-bot' } = {}) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            const safePath = validatePath(path);
            const safeRef = String(ref || record.repo.defaultBranch || 'main').trim();
            const safeContent = String(content || '');

            assertInlineFileSize(safeContent);

            const files = getBranchFiles(record, safeRef);
            files[safePath] = safeContent;

            const commit = pushCommit(record, {
                ref: safeRef,
                message,
                author,
                changedPaths: [safePath],
            });

            return withDelay({ path: safePath, ref: safeRef, commit });
        },
        async deletePath(owner, repo, { ref = '', path, message = 'Delete path', author = 'qauliumhub-bot' } = {}) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            const safePath = validatePath(path);
            const safeRef = String(ref || record.repo.defaultBranch || 'main').trim();
            const files = getBranchFiles(record, safeRef);

            const keysToDelete = Object.keys(files).filter((filePath) => (
                filePath === safePath || filePath.startsWith(`${safePath}/`)
            ));

            if (keysToDelete.length === 0) {
                throw new Error('Path not found.');
            }

            keysToDelete.forEach((filePath) => {
                delete files[filePath];
            });

            const commit = pushCommit(record, {
                ref: safeRef,
                message,
                author,
                changedPaths: keysToDelete,
            });

            return withDelay({ deleted: keysToDelete, ref: safeRef, commit });
        },
        async listCommits(owner, repo, { ref = '', limit = 20 } = {}) {
            const record = mockRepoData[keyFromRepo(owner, repo)];
            if (!record) throw new Error('Repository not found');
            ensureRecordInitialized(record);

            const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
            const safeRef = String(ref || '').trim();
            const commits = safeRef
                ? record.commits.filter((commit) => commit.ref === safeRef)
                : record.commits;

            return withDelay(commits.slice(0, safeLimit));
        },
    };

    if (mode === 'live') {
        return {
            getCurrentUser: () => fetchLive('/me'),
            listRepos: ({ query = '', sort = 'updated', visibility = '' } = {}) => {
                const params = new URLSearchParams({ query, sort, visibility });
                return fetchLive(`/repos?${params.toString()}`);
            },
            getRepoDetails: (owner, repo) => fetchLive(`/repos/${owner}/${repo}`),
            getRepoTree: (owner, repo, { ref = '', path = '' } = {}) => {
                const params = new URLSearchParams({ ref, path });
                return fetchLive(`/repos/${owner}/${repo}/tree?${params.toString()}`);
            },
            getFile: (owner, repo, { ref = '', path = '' } = {}) => {
                const params = new URLSearchParams({ ref, path });
                return fetchLive(`/repos/${owner}/${repo}/file?${params.toString()}`);
            },
            getPullRequests: (owner, repo, { state = 'open' } = {}) => {
                const params = new URLSearchParams({ state });
                return fetchLive(`/repos/${owner}/${repo}/pull-requests?${params.toString()}`);
            },
            getIssues: (owner, repo, { state = 'open' } = {}) => {
                const params = new URLSearchParams({ state });
                return fetchLive(`/repos/${owner}/${repo}/issues?${params.toString()}`);
            },
            getCircuitMetadata: (owner, repo, { ref = '', path = '' } = {}) => {
                const params = new URLSearchParams({ ref, path });
                return fetchLive(`/repos/${owner}/${repo}/circuit-metadata?${params.toString()}`);
            },
            getCircuitPreview: (owner, repo, { ref = '', path = '' } = {}) => {
                const params = new URLSearchParams({ ref, path });
                return fetchLive(`/repos/${owner}/${repo}/circuit-preview?${params.toString()}`);
            },
            createRepo: (payload = {}) => fetchLive('/repos', {
                method: 'POST',
                body: JSON.stringify(payload),
            }),
            deleteRepo: (owner, repo) => fetchLive(`/repos/${owner}/${repo}`, {
                method: 'DELETE',
            }),
            ensureWriteBranch: (owner, repo, payload = {}) => fetchLive(`/repos/${owner}/${repo}/branches/ensure-working`, {
                method: 'POST',
                body: JSON.stringify(payload),
            }),
            createOrUpdateFile: (owner, repo, payload = {}) => {
                assertInlineFileSize(payload?.content || '');
                return fetchLive(`/repos/${owner}/${repo}/file`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
            },
            deletePath: (owner, repo, { ref = '', path = '', message = '' } = {}) => {
                const params = new URLSearchParams({ ref, path, message });
                return fetchLive(`/repos/${owner}/${repo}/file?${params.toString()}`, {
                    method: 'DELETE',
                });
            },
            listCommits: (owner, repo, { ref = '', limit = 20 } = {}) => {
                const params = new URLSearchParams({ ref, limit: String(limit) });
                return fetchLive(`/repos/${owner}/${repo}/commits?${params.toString()}`);
            },
        };
    }

    return mock;
}

export function isQauliumCircuitPath(path) {
    return isCircuitPath(path);
}
