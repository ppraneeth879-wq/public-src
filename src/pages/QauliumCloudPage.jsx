import { useEffect, useMemo, useRef, useState } from 'react';
import PlatformNav from '../components/PlatformNav';
import CloudComposerPanel from '../components/cloud/CloudComposerPanel';
import CloudJobRail from '../components/cloud/CloudJobRail';
import CloudResultsPanel from '../components/cloud/CloudResultsPanel';
import {
  createCloudDraft,
  createMockCloudExecution,
  createSeedCloudJobs,
  listQauliumCloudTemplates,
} from '../engine/qauliumCloud';
import './qauliumCloud.css';

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function mapFilesToAttachments(fileList) {
  return Array.from(fileList || []).map((file) => ({
    id: `${file.name}-${file.lastModified}`,
    name: file.name,
    sizeLabel: formatBytes(file.size),
    type: file.type || 'application/octet-stream',
  }));
}

export default function QauliumCloudPage() {
  const templates = useMemo(() => listQauliumCloudTemplates(), []);
  const initialJobs = useMemo(() => createSeedCloudJobs(), []);
  const executionMapRef = useRef(new Map());
  const [draft, setDraft] = useState(() => createCloudDraft());
  const [jobs, setJobs] = useState(initialJobs);
  const [selectedJobId, setSelectedJobId] = useState(() => initialJobs[0]?.jobId ?? null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => () => {
    executionMapRef.current.forEach((entry) => {
      entry.unsubscribe?.();
      entry.execution.dispose();
    });
    executionMapRef.current.clear();
  }, []);

  useEffect(() => {
    if (jobs.length === 0) {
      if (selectedJobId !== null) {
        setSelectedJobId(null);
      }
      return;
    }

    if (!jobs.some((job) => job.jobId === selectedJobId)) {
      setSelectedJobId(jobs[0].jobId);
    }
  }, [jobs, selectedJobId]);

  const selectedJob = useMemo(
    () => jobs.find((job) => job.jobId === selectedJobId) || jobs[0] || null,
    [jobs, selectedJobId],
  );

  const updateDraft = (patch) => {
    setDraft((current) => ({
      ...current,
      ...patch,
      config: patch.config ? { ...current.config, ...patch.config } : current.config,
    }));
  };

  const loadTemplate = (templateId) => {
    setDraft(createCloudDraft(templateId));
  };

  const createBlankDraft = () => {
    const nextDraft = createCloudDraft();
    nextDraft.title = 'Custom Cloud Run';
    nextDraft.code = '';
    nextDraft.notes = 'Define a new cloud workload.';
    setDraft(nextDraft);
  };

  const hydrateDraftFromJob = (job) => {
    setDraft({
      templateId: job.request.templateId,
      title: `${job.request.title} rerun`,
      code: job.request.code,
      notes: job.request.notes,
      attachments: job.request.attachments,
      config: { ...job.request.config },
    });
  };

  const removeAttachment = (attachmentId) => {
    setDraft((current) => ({
      ...current,
      attachments: current.attachments.filter((attachment) => attachment.id !== attachmentId),
    }));
  };

  const handleUploadFiles = (event) => {
    const attachments = mapFilesToAttachments(event.target.files);
    if (attachments.length === 0) return;
    setDraft((current) => ({
      ...current,
      attachments: [...current.attachments, ...attachments],
    }));
    event.target.value = '';
  };

  const submitJob = (requestDraft = draft) => {
    if (!requestDraft.code.trim()) return;

    setIsSubmitting(true);
    const execution = createMockCloudExecution({
      ...requestDraft,
      title: requestDraft.title.trim() || 'Untitled cloud run',
    });

    setJobs((current) => [execution.initialJob, ...current]);
    setSelectedJobId(execution.jobId);

    const unsubscribe = execution.subscribe((nextJob) => {
      setJobs((current) => current.map((job) => (job.jobId === nextJob.jobId ? nextJob : job)));
      if (nextJob.status === 'success' || nextJob.status === 'failed') {
        const entry = executionMapRef.current.get(nextJob.jobId);
        entry?.unsubscribe?.();
        entry?.execution.dispose();
        executionMapRef.current.delete(nextJob.jobId);
        setIsSubmitting(false);
      }
    });

    executionMapRef.current.set(execution.jobId, { execution, unsubscribe });
    execution.start();
  };

  const rerunLatest = () => {
    if (!selectedJob) return;
    hydrateDraftFromJob(selectedJob);
    const rerunDraft = {
      templateId: selectedJob.request.templateId,
      title: `${selectedJob.request.title} rerun`,
      code: selectedJob.request.code,
      notes: selectedJob.request.notes,
      attachments: selectedJob.request.attachments,
      config: { ...selectedJob.request.config },
    };
    setDraft(rerunDraft);
    submitJob(rerunDraft);
  };

  return (
    <div className="qaulium-cloud-shell">
      <PlatformNav />

      <main className="qaulium-cloud-page">
        <CloudJobRail
          templates={templates}
          jobs={jobs}
          selectedJobId={selectedJobId}
          onSelectJob={setSelectedJobId}
          onLoadTemplate={loadTemplate}
          onCreateBlank={createBlankDraft}
        />

        <div className="cloud-content">
          <CloudComposerPanel
            draft={draft}
            activeJob={selectedJob}
            busy={isSubmitting}
            onChangeDraft={updateDraft}
            onUploadFiles={handleUploadFiles}
            onRemoveAttachment={removeAttachment}
            onSubmit={() => submitJob()}
            onRerunLatest={rerunLatest}
          />

          <CloudResultsPanel
            job={selectedJob}
            onHydrateDraftFromJob={hydrateDraftFromJob}
          />
        </div>
      </main>
    </div>
  );
}