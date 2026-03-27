import { useEffect, useMemo, useRef, useState } from 'react';
import PlatformNav from '../components/PlatformNav';
import HubRepositoryRail from '../components/hub/HubRepositoryRail';
import HubExplorerPanel from '../components/hub/HubExplorerPanel';
import HubSignalsPanel from '../components/hub/HubSignalsPanel';
import {
    createQauliumHubClient,
    isQauliumCircuitPath,
    QAULIUM_HUB_INLINE_FILE_LIMIT_BYTES,
} from '../engine/qauliumHub';
import './qauliumHub.css';

const HUB_TOKEN_STORAGE_KEY = 'qauliumhub-auth-token';

function resolveHubMode() {
    return String(import.meta.env.VITE_QAULIUM_HUB_MODE || 'mock').toLowerCase() === 'live' ? 'live' : 'mock';
}

function loadStoredHubToken(fallback = '') {
    if (typeof window === 'undefined') return fallback;
    return window.localStorage.getItem(HUB_TOKEN_STORAGE_KEY) || fallback;
}

function describeError(error, fallback) {
    if (error instanceof Error && error.message) return error.message;
    return fallback;
}

function assertEditableContentSize(path, content) {
    const bytes = new TextEncoder().encode(String(content || '')).length;
    if (bytes > QAULIUM_HUB_INLINE_FILE_LIMIT_BYTES) {
        throw new Error(`${path || 'File'} exceeds the 512 KB inline editing limit.`);
    }
}

function triggerTextDownload(content, fileName) {
    const blob = new Blob([String(content || '')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName || 'download.txt';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
}

export default function QauliumHubPage() {
    const hubMode = useMemo(resolveHubMode, []);
    const [token, setToken] = useState(() => loadStoredHubToken(hubMode === 'mock' ? 'qauliumhub-dev-token' : ''));
    const [sort, setSort] = useState('updated');
    const [query, setQuery] = useState('');

    const client = useMemo(() => createQauliumHubClient({
        mode: hubMode,
        token,
        baseUrl: import.meta.env.VITE_QAULIUM_HUB_API_BASE || '/api/hub',
    }), [hubMode, token]);

    const [user, setUser] = useState(null);
    const [repos, setRepos] = useState([]);
    const [reposLoading, setReposLoading] = useState(false);
    const [activeRepo, setActiveRepo] = useState(null);
    const [branch, setBranch] = useState('main');
    const [currentPath, setCurrentPath] = useState('');
    const [refreshCount, setRefreshCount] = useState(0);

    const [treeEntries, setTreeEntries] = useState([]);
    const [treeLoading, setTreeLoading] = useState(false);

    const [selectedFile, setSelectedFile] = useState('');
    const [fileContent, setFileContent] = useState('');
    const [fileLoading, setFileLoading] = useState(false);

    const [pullRequests, setPullRequests] = useState([]);
    const [issues, setIssues] = useState([]);
    const [signalsLoading, setSignalsLoading] = useState(false);

    const [metadata, setMetadata] = useState(null);
    const [preview, setPreview] = useState(null);
    const [metadataError, setMetadataError] = useState('');
    const [editingFileContent, setEditingFileContent] = useState('');
    const [commits, setCommits] = useState([]);
    const [actionBusy, setActionBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const [createForm, setCreateForm] = useState({
        owner: 'qaulium-labs',
        name: '',
        description: '',
        visibility: 'private',
    });
    const hubMainRef = useRef(null);
    const fileRequestRef = useRef(0);

    const activeRepoKey = activeRepo ? `${activeRepo.owner}/${activeRepo.name}` : '';

    useEffect(() => {
        if (typeof window === 'undefined') return;
        window.localStorage.setItem(HUB_TOKEN_STORAGE_KEY, token);
    }, [token]);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            setReposLoading(true);
            try {
                const [meResult, repoResult] = await Promise.all([
                    client.getCurrentUser(),
                    client.listRepos({ query, sort }),
                ]);
                if (cancelled) return;
                setUser(meResult);
                setRepos(repoResult);

                const shouldSwap = !activeRepo || !repoResult.some((repo) => (
                    repo.owner === activeRepo.owner && repo.name === activeRepo.name
                ));
                if (shouldSwap) {
                    const initialRepo = repoResult[0] || null;
                    setActiveRepo(initialRepo);
                    setBranch(initialRepo?.defaultBranch || 'main');
                    setCurrentPath('');
                    setSelectedFile('');
                    setFileContent('');
                    setEditingFileContent('');
                }
            } catch (error) {
                if (!cancelled) {
                    setRepos([]);
                    setActiveRepo(null);
                }
            } finally {
                if (!cancelled) setReposLoading(false);
            }
        };

        load();
        return () => {
            cancelled = true;
        };
    }, [client, query, sort]);

    useEffect(() => {
        if (!activeRepo) {
            setTreeEntries([]);
            return;
        }

        let cancelled = false;

        const loadTree = async () => {
            setTreeLoading(true);
            try {
                const result = await client.getRepoTree(activeRepo.owner, activeRepo.name, {
                    ref: branch,
                    path: currentPath,
                });
                if (!cancelled) setTreeEntries(result);
            } catch (error) {
                if (!cancelled) setTreeEntries([]);
            } finally {
                if (!cancelled) setTreeLoading(false);
            }
        };

        loadTree();
        return () => {
            cancelled = true;
        };
    }, [activeRepo, branch, client, currentPath, refreshCount]);

    useEffect(() => {
        if (!activeRepo) {
            setPullRequests([]);
            setIssues([]);
            return;
        }

        let cancelled = false;

        const loadSignals = async () => {
            setSignalsLoading(true);
            try {
                const [prData, issueData] = await Promise.all([
                    client.getPullRequests(activeRepo.owner, activeRepo.name),
                    client.getIssues(activeRepo.owner, activeRepo.name),
                ]);
                if (cancelled) return;
                setPullRequests(prData);
                setIssues(issueData);
            } catch (error) {
                if (!cancelled) {
                    setPullRequests([]);
                    setIssues([]);
                }
            } finally {
                if (!cancelled) setSignalsLoading(false);
            }
        };

        loadSignals();
        return () => {
            cancelled = true;
        };
    }, [activeRepo, client]);

    useEffect(() => {
        if (!activeRepo) {
            setCommits([]);
            return;
        }

        let cancelled = false;
        const loadCommits = async () => {
            try {
                const result = await client.listCommits(activeRepo.owner, activeRepo.name, {
                    ref: branch,
                    limit: 20,
                });
                if (!cancelled) setCommits(result || []);
            } catch (error) {
                if (!cancelled) setCommits([]);
            }
        };

        loadCommits();
        return () => {
            cancelled = true;
        };
    }, [activeRepo, branch, client, refreshCount]);

    const upsertRepoBranch = (repo, nextBranch) => {
        if (!repo) return repo;
        const mergedBranches = Array.from(new Set([...(repo.branches || []), nextBranch]));
        const nextRepo = { ...repo, branches: mergedBranches };
        setActiveRepo(nextRepo);
        setRepos((current) => current.map((entry) => (
            entry.owner === nextRepo.owner && entry.name === nextRepo.name
                ? { ...entry, branches: mergedBranches }
                : entry
        )));
        return nextRepo;
    };

    const ensureWorkingBranch = async () => {
        if (!activeRepo) return null;
        const result = await client.ensureWriteBranch(activeRepo.owner, activeRepo.name, {
            baseRef: branch,
            username: user?.username || 'user',
        });
        const writeRef = result?.ref || branch;
        upsertRepoBranch(activeRepo, writeRef);
        setBranch(writeRef);
        return writeRef;
    };

    const loadFile = async (path, refOverride = '') => {
        if (!activeRepo) return;
        const owner = activeRepo.owner;
        const repoName = activeRepo.name;
        const activeRef = refOverride || branch;
        const requestId = fileRequestRef.current + 1;
        fileRequestRef.current = requestId;

        setSelectedFile(path);
        setMetadata(null);
        setPreview(null);
        setMetadataError('');
        setFileLoading(true);

        try {
            const payload = await client.getFile(owner, repoName, {
                ref: activeRef,
                path,
            });
            if (fileRequestRef.current !== requestId) return;
            setFileContent(payload.content || '');
            setEditingFileContent(payload.content || '');
        } catch (error) {
            if (fileRequestRef.current !== requestId) return;
            setFileContent('Unable to load file content.');
            setEditingFileContent('Unable to load file content.');
        } finally {
            if (fileRequestRef.current === requestId) {
                setFileLoading(false);
            }
        }

        if (!isQauliumCircuitPath(path)) return;

        try {
            const [metadataResult, previewResult] = await Promise.all([
                client.getCircuitMetadata(owner, repoName, {
                    ref: activeRef,
                    path,
                }),
                client.getCircuitPreview(owner, repoName, {
                    ref: activeRef,
                    path,
                }),
            ]);
            if (fileRequestRef.current !== requestId) return;
            setMetadata(metadataResult);
            setPreview(previewResult);
        } catch (error) {
            if (fileRequestRef.current !== requestId) return;
            setMetadata(null);
            setPreview(null);
            setMetadataError(describeError(error, 'Circuit metadata not available.'));
        }
    };

    const createRepository = async () => {
        setActionError('');
        setActionBusy(true);
        try {
            const repo = await client.createRepo(createForm);
            setRepos((current) => [repo, ...current]);
            setActiveRepo(repo);
            setBranch(repo.defaultBranch || 'main');
            setCurrentPath('');
            setSelectedFile('');
            setFileContent('');
            setEditingFileContent('');
            setCreateForm((state) => ({ ...state, name: '', description: '' }));
            setRefreshCount((value) => value + 1);
        } catch (error) {
            setActionError(describeError(error, 'Failed to create repository.'));
        } finally {
            setActionBusy(false);
        }
    };

    const deleteRepository = async () => {
        if (!activeRepo) return;
        const key = `${activeRepo.owner}/${activeRepo.name}`;
        const confirmText = window.prompt(`Type ${key} to delete this repository.`);
        if (confirmText !== key) {
            setActionError('Delete cancelled. Repository name did not match.');
            return;
        }

        setActionError('');
        setActionBusy(true);
        try {
            await client.deleteRepo(activeRepo.owner, activeRepo.name);
            setRepos((current) => current.filter((repo) => !(repo.owner === activeRepo.owner && repo.name === activeRepo.name)));
            setActiveRepo(null);
            setSelectedFile('');
            setFileContent('');
            setEditingFileContent('');
            setMetadata(null);
            setPreview(null);
            setCurrentPath('');
        } catch (error) {
            setActionError(describeError(error, 'Failed to delete repository.'));
        } finally {
            setActionBusy(false);
        }
    };

    const createFile = async () => {
        if (!activeRepo) return;
        const relativePath = window.prompt('Enter new file path (for example circuits/new_experiment.qasm):');
        if (!relativePath) return;

        setActionError('');
        setActionBusy(true);
        try {
            const writeRef = await ensureWorkingBranch();
            await client.createOrUpdateFile(activeRepo.owner, activeRepo.name, {
                ref: writeRef,
                path: relativePath,
                content: '',
                message: `Create ${relativePath}`,
                author: user?.username || 'qauliumhub-user',
            });
            setCurrentPath(relativePath.includes('/') ? relativePath.split('/').slice(0, -1).join('/') : '');
            setRefreshCount((value) => value + 1);
            await loadFile(relativePath, writeRef);
        } catch (error) {
            setActionError(describeError(error, 'Failed to create file.'));
        } finally {
            setActionBusy(false);
        }
    };

    const createFolder = async () => {
        if (!activeRepo) return;
        const folderPath = window.prompt('Enter new folder path (for example circuits/experiments):');
        if (!folderPath) return;

        setActionError('');
        setActionBusy(true);
        try {
            const writeRef = await ensureWorkingBranch();
            const markerPath = `${folderPath.replace(/\/+$/, '')}/.qauliumkeep`;
            await client.createOrUpdateFile(activeRepo.owner, activeRepo.name, {
                ref: writeRef,
                path: markerPath,
                content: 'Folder marker created by QauliumHub.',
                message: `Create folder ${folderPath}`,
                author: user?.username || 'qauliumhub-user',
            });
            setCurrentPath(folderPath);
            setRefreshCount((value) => value + 1);
        } catch (error) {
            setActionError(describeError(error, 'Failed to create folder.'));
        } finally {
            setActionBusy(false);
        }
    };

    const saveFile = async () => {
        if (!activeRepo || !selectedFile) return;

        setActionError('');
        setActionBusy(true);
        try {
            assertEditableContentSize(selectedFile, editingFileContent);
            const writeRef = await ensureWorkingBranch();
            await client.createOrUpdateFile(activeRepo.owner, activeRepo.name, {
                ref: writeRef,
                path: selectedFile,
                content: editingFileContent,
                message: `Update ${selectedFile}`,
                author: user?.username || 'qauliumhub-user',
            });
            setFileContent(editingFileContent);
            setRefreshCount((value) => value + 1);
        } catch (error) {
            setActionError(describeError(error, 'Failed to save file.'));
        } finally {
            setActionBusy(false);
        }
    };

    const downloadFile = () => {
        if (!selectedFile) return;
        const name = selectedFile.split('/').filter(Boolean).pop() || 'download.txt';
        triggerTextDownload(editingFileContent, name);
    };

    const duplicateFile = async () => {
        if (!activeRepo || !selectedFile) return;
        const defaultPath = selectedFile.includes('.')
            ? selectedFile.replace(/(\.[^./]+)$/, '.copy$1')
            : `${selectedFile}.copy`;
        const targetPath = window.prompt('Duplicate file to path:', defaultPath);
        if (!targetPath || targetPath === selectedFile) return;

        setActionError('');
        setActionBusy(true);
        try {
            assertEditableContentSize(targetPath, editingFileContent);
            const writeRef = await ensureWorkingBranch();
            await client.createOrUpdateFile(activeRepo.owner, activeRepo.name, {
                ref: writeRef,
                path: targetPath,
                content: editingFileContent,
                message: `Duplicate ${selectedFile} -> ${targetPath}`,
                author: user?.username || 'qauliumhub-user',
            });
            setRefreshCount((value) => value + 1);
            await loadFile(targetPath, writeRef);
        } catch (error) {
            setActionError(describeError(error, 'Failed to duplicate file.'));
        } finally {
            setActionBusy(false);
        }
    };

    const renamePath = async () => {
        if (!activeRepo || !selectedFile) return;
        const nextPath = window.prompt('Rename or move file to path:', selectedFile);
        if (!nextPath || nextPath === selectedFile) return;

        setActionError('');
        setActionBusy(true);
        try {
            assertEditableContentSize(nextPath, editingFileContent);
            const writeRef = await ensureWorkingBranch();
            await client.createOrUpdateFile(activeRepo.owner, activeRepo.name, {
                ref: writeRef,
                path: nextPath,
                content: editingFileContent,
                message: `Move ${selectedFile} -> ${nextPath}`,
                author: user?.username || 'qauliumhub-user',
            });

            await client.deletePath(activeRepo.owner, activeRepo.name, {
                ref: writeRef,
                path: selectedFile,
                message: `Remove moved path ${selectedFile}`,
                author: user?.username || 'qauliumhub-user',
            });

            setCurrentPath(nextPath.includes('/') ? nextPath.split('/').slice(0, -1).join('/') : '');
            setRefreshCount((value) => value + 1);
            await loadFile(nextPath, writeRef);
        } catch (error) {
            setActionError(describeError(error, 'Failed to rename or move file.'));
        } finally {
            setActionBusy(false);
        }
    };

    const deletePath = async () => {
        if (!activeRepo || !selectedFile) return;
        const confirmed = window.confirm(`Delete ${selectedFile} from ${branch}?`);
        if (!confirmed) return;

        setActionError('');
        setActionBusy(true);
        try {
            const writeRef = await ensureWorkingBranch();
            await client.deletePath(activeRepo.owner, activeRepo.name, {
                ref: writeRef,
                path: selectedFile,
                message: `Delete ${selectedFile}`,
                author: user?.username || 'qauliumhub-user',
            });
            setSelectedFile('');
            setFileContent('');
            setEditingFileContent('');
            setMetadata(null);
            setPreview(null);
            setRefreshCount((value) => value + 1);
        } catch (error) {
            setActionError(describeError(error, 'Failed to delete path.'));
        } finally {
            setActionBusy(false);
        }
    };

    return (
        <div className="qaulium-hub-shell">
            <PlatformNav />
            <main className="qaulium-hub-page">
                <HubRepositoryRail
                    repos={repos}
                    activeRepoKey={activeRepoKey}
                    activeRepo={activeRepo}
                    query={query}
                    setQuery={setQuery}
                    sort={sort}
                    setSort={setSort}
                    createForm={createForm}
                    setCreateForm={setCreateForm}
                    onCreateRepo={createRepository}
                    onDeleteRepo={deleteRepository}
                    actionBusy={actionBusy}
                    onSelectRepo={(repo) => {
                        setActiveRepo(repo);
                        setBranch(repo.defaultBranch || 'main');
                        setCurrentPath('');
                        setSelectedFile('');
                        setFileContent('');
                        setEditingFileContent('');
                        setMetadata(null);
                        setPreview(null);
                        setMetadataError('');
                    }}
                    loading={reposLoading}
                />

                <HubExplorerPanel
                    panelRef={hubMainRef}
                    repo={activeRepo}
                    branch={branch}
                    setBranch={(nextBranch) => {
                        setBranch(nextBranch);
                        setSelectedFile('');
                        setFileContent('');
                        setEditingFileContent('');
                        setMetadata(null);
                        setPreview(null);
                        setMetadataError('');
                    }}
                    currentPath={currentPath}
                    treeEntries={treeEntries}
                    loadingTree={treeLoading}
                    selectedFile={selectedFile}
                    fileContent={fileContent}
                    editingFileContent={editingFileContent}
                    loadingFile={fileLoading}
                    commits={commits}
                    actionBusy={actionBusy}
                    onOpenPath={setCurrentPath}
                    onOpenFile={loadFile}
                    onChangeEditingFile={setEditingFileContent}
                    onSaveFile={saveFile}
                    onCreateFile={createFile}
                    onCreateFolder={createFolder}
                    onDeletePath={deletePath}
                    onDownloadFile={downloadFile}
                    onDuplicateFile={duplicateFile}
                    onRenamePath={renamePath}
                    onRefresh={() => {
                        setRefreshCount((value) => value + 1);
                    }}
                />

                <HubSignalsPanel
                    mode={hubMode}
                    token={token}
                    setToken={setToken}
                    pullRequests={pullRequests}
                    issues={issues}
                    metadata={metadata}
                    preview={preview}
                    selectedFile={selectedFile}
                    metadataError={metadataError}
                    loadingSignals={signalsLoading}
                />
            </main>

            {actionError && (
                <div className="hub-global-error" role="alert">{actionError}</div>
            )}

            <footer className="hub-footer">
                <span>Signed in as {user?.displayName || 'Unknown user'}</span>
                <span>Organizations: {(user?.orgs || []).join(', ') || 'n/a'}</span>
                <span>Mode: {hubMode === 'live' ? 'Live Hub API' : 'Forgejo-compatible mock contract'}</span>
            </footer>
        </div>
    );
}
