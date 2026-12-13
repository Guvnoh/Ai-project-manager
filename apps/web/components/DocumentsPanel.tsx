'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  api,
  describeError,
  uploadToPresigned,
} from '@/lib/api';
import { formatBytes, formatDate } from '@/lib/format';
import {
  ALLOWED_MIME_TYPES,
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  MAX_UPLOAD_BYTES,
  type DocumentCategory,
  type DocumentStatus,
  type ProjectDocument,
} from '@/lib/types';
import { useToast } from '@/lib/toast';
import { useWorkspace } from '@/lib/workspace';
import {
  IconAlert,
  IconCheck,
  IconDownload,
  IconFile,
  IconRefresh,
  IconSearch,
  IconTrash,
  IconUpload,
} from './icons';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Input,
  Panel,
  PanelHeader,
  Select,
  Spinner,
  StatusPill,
  cx,
} from './ui';

type UploadState = 'uploading' | 'done' | 'error';

interface UploadTask {
  id: string;
  name: string;
  state: UploadState;
  message: string;
}

const EXTENSION_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  txt: 'text/plain',
};

function resolveMime(file: File): string | null {
  if (ALLOWED_MIME_TYPES.includes(file.type)) return file.type;
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_MIME[extension] ?? null;
}

const TERMINAL: DocumentStatus[] = ['INDEXED', 'FAILED'];

export function DocumentsPanel() {
  const { projectId, canWrite } = useWorkspace();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [uploadCategory, setUploadCategory] =
    useState<DocumentCategory>('OTHER');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DocumentStatus>(
    'ALL',
  );
  const [categoryFilter, setCategoryFilter] = useState<
    'ALL' | DocumentCategory
  >('ALL');
  const [deleteTarget, setDeleteTarget] = useState<ProjectDocument | null>(
    null,
  );
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [busyIds, setBusyIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!projectId) return;
    try {
      const list = await api.listDocuments(projectId);
      setDocuments(list);
      setError(null);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const hasPending = documents.some((doc) => !TERMINAL.includes(doc.status));
  useEffect(() => {
    if (!projectId || !hasPending) return;
    const timer = window.setInterval(() => {
      api
        .listDocuments(projectId)
        .then((list) => setDocuments(list))
        .catch(() => undefined);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [projectId, hasPending]);

  const markBusy = (id: string, busy: boolean) =>
    setBusyIds((current) =>
      busy
        ? [...new Set([...current, id])]
        : current.filter((item) => item !== id),
    );

  const uploadOne = useCallback(
    async (file: File) => {
      if (!projectId) return;
      const taskId = `${file.name}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const mimeType = resolveMime(file);
      if (!mimeType) {
        toast.error(`${file.name}: unsupported file type`);
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        toast.error(`${file.name}: exceeds the 50 MB limit`);
        return;
      }
      setTasks((current) => [
        ...current,
        { id: taskId, name: file.name, state: 'uploading', message: 'Uploading' },
      ]);
      try {
        const { document, upload } = await api.presignDocument(projectId, {
          filename: file.name,
          mimeType,
          sizeBytes: file.size,
          category: uploadCategory,
        });
        await uploadToPresigned(upload, file);
        await api.completeDocument(projectId, document.id);
        setTasks((current) =>
          current.map((task) =>
            task.id === taskId
              ? { ...task, state: 'done', message: 'Uploaded · indexing' }
              : task,
          ),
        );
        toast.success(`${file.name} uploaded — indexing started`);
        await load();
        window.setTimeout(() => {
          setTasks((current) => current.filter((task) => task.id !== taskId));
        }, 6500);
      } catch (err) {
        const message = describeError(err);
        setTasks((current) =>
          current.map((task) =>
            task.id === taskId
              ? { ...task, state: 'error', message }
              : task,
          ),
        );
        toast.error(`${file.name}: ${message}`);
      }
    },
    [projectId, uploadCategory, toast, load],
  );

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      if (!canWrite) {
        toast.error('View-only role: uploading is disabled');
        return;
      }
      const list = Array.from(files);
      for (const file of list) {
        await uploadOne(file);
      }
    },
    [canWrite, toast, uploadOne],
  );

  const download = async (doc: ProjectDocument) => {
    markBusy(doc.id, true);
    try {
      const { url } = await api.downloadDocument(doc.id);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.rel = 'noopener';
      anchor.download = doc.filename;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      markBusy(doc.id, false);
    }
  };

  const reprocess = async (doc: ProjectDocument) => {
    markBusy(doc.id, true);
    try {
      await api.reprocessDocument(doc.id);
      setDocuments((current) =>
        current.map((item) =>
          item.id === doc.id ? { ...item, status: 'PROCESSING' } : item,
        ),
      );
      toast.success(`Re-indexing ${doc.filename}`);
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      markBusy(doc.id, false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await api.deleteDocument(deleteTarget.id);
      setDocuments((current) =>
        current.filter((item) => item.id !== deleteTarget.id),
      );
      toast.success(`${deleteTarget.filename} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== 'ALL' && doc.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && doc.category !== categoryFilter) {
        return false;
      }
      if (term && !doc.filename.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [documents, search, statusFilter, categoryFilter]);

  const uploading = tasks.some((task) => task.state === 'uploading');

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader
          eyebrow="Document intake"
          title="Upload project documents"
          description="Signed uploads go straight to project storage, then index automatically."
        />
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <label className="flex items-center gap-2 text-[12px] text-muted">
              Tag new uploads as
              <span className="w-[9.25rem] shrink-0">
                <Select
                  value={uploadCategory}
                  onChange={(event) =>
                    setUploadCategory(event.target.value as DocumentCategory)
                  }
                  disabled={!canWrite || uploading}
                  className="h-10 text-[12px] sm:h-8"
                  aria-label="Category for new uploads"
                >
                  {DOCUMENT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {DOCUMENT_CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </Select>
              </span>
            </label>
            <p className="label-mono text-muted">
              PDF · DOC · XLS · TXT · Images — max 50 MB
            </p>
          </div>

          <div
            role="button"
            tabIndex={canWrite ? 0 : -1}
            aria-disabled={!canWrite}
            onClick={() => {
              if (canWrite) inputRef.current?.click();
            }}
            onKeyDown={(event) => {
              if (canWrite && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (canWrite) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              if (!canWrite) {
                toast.error('View-only role: uploading is disabled');
                return;
              }
              if (event.dataTransfer.files.length) {
                void handleFiles(event.dataTransfer.files);
              }
            }}
            className={cx(
              'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-panel border border-dashed px-4 py-8 text-center transition-colors',
              dragOver
                ? 'border-signal bg-signal-soft'
                : 'border-line-strong bg-paper-2 hover:border-signal',
              !canWrite && 'cursor-not-allowed opacity-60',
            )}
          >
            <span className="grid h-10 w-10 place-items-center rounded-control border border-line bg-surface text-signal">
              <IconUpload width={18} height={18} />
            </span>
            <p className="text-[13.5px] font-medium">
              Drop documents here, or browse
            </p>
            <p className="text-[11.5px] text-muted">
              Legacy .doc/.xls and images without OCR will fail indexing and can
              be reprocessed later.
            </p>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={ALLOWED_MIME_TYPES.join(',')}
              className="sr-only"
              disabled={!canWrite}
              onChange={(event) => {
                if (event.target.files?.length) {
                  void handleFiles(event.target.files);
                }
                event.target.value = '';
              }}
            />
          </div>

          {tasks.length > 0 ? (
            <ul className="space-y-1.5">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-2.5 rounded-control border border-line bg-paper px-3 py-2"
                >
                  {task.state === 'uploading' ? (
                    <Spinner size={13} />
                  ) : task.state === 'done' ? (
                    <IconCheck width={14} height={14} className="text-teal" />
                  ) : (
                    <IconAlert width={14} height={14} className="text-danger" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[12.5px]">
                    {task.name}
                  </span>
                  <span
                    className={cx(
                      'truncate text-[11px]',
                      task.state === 'error' ? 'text-danger' : 'text-muted',
                    )}
                    title={task.message}
                  >
                    {task.message}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title={
            <span className="flex items-center gap-2">
              Document register
              <Badge>{documents.length}</Badge>
            </span>
          }
          description="Every file in this project, with its indexing state."
          action={
            <div className="flex items-center gap-2">
              {!canWrite ? <Badge tone="amber">View only</Badge> : null}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void load()}
                disabled={loading}
              >
                <IconRefresh
                  width={14}
                  height={14}
                  className={loading ? 'animate-spin' : undefined}
                />
                Refresh
              </Button>
            </div>
          }
        />
        <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:px-5">
          <div className="relative flex-1">
            <IconSearch
              width={15}
              height={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search filenames"
              className="pl-9"
              aria-label="Search documents"
            />
          </div>
          <div className="flex gap-2">
            <div className="w-1/2 sm:w-36">
              <Select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as 'ALL' | DocumentStatus)
                }
                className="h-10 text-[12.5px]"
                aria-label="Filter by status"
              >
                <option value="ALL">All statuses</option>
                <option value="PENDING">Pending</option>
                <option value="UPLOADED">Uploaded</option>
                <option value="PROCESSING">Processing</option>
                <option value="INDEXED">Indexed</option>
                <option value="FAILED">Failed</option>
              </Select>
            </div>
            <div className="w-1/2 sm:w-40">
              <Select
                value={categoryFilter}
                onChange={(event) =>
                  setCategoryFilter(
                    event.target.value as 'ALL' | DocumentCategory,
                  )
                }
                className="h-10 text-[12.5px]"
                aria-label="Filter by category"
              >
                <option value="ALL">All categories</option>
                {DOCUMENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {DOCUMENT_CATEGORY_LABELS[category]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {error ? (
          <EmptyState
            eyebrow="Connection"
            title="Could not load documents"
            description={error}
            action={
              <Button variant="secondary" onClick={() => void load()}>
                Try again
              </Button>
            }
          />
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[12px] text-muted">
            <Spinner size={14} /> Loading register
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            eyebrow={documents.length ? 'Filtered' : 'Register empty'}
            title={
              documents.length
                ? 'No documents match these filters'
                : 'No documents uploaded'
            }
            description={
              documents.length
                ? 'Clear the search or filters to see the full register.'
                : 'Upload the first document above. Indexing begins as soon as the upload completes.'
            }
            action={
              documents.length ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('ALL');
                    setCategoryFilter('ALL');
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {filtered.map((doc) => {
              const busy = busyIds.includes(doc.id);
              return (
                <li
                  key={doc.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-paper-2 sm:flex-row sm:items-center sm:px-5"
                >
                  <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-control border border-line bg-paper text-muted sm:grid">
                    <IconFile width={16} height={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {doc.filename}
                    </p>
                    <p className="label-mono mt-1 text-muted">
                      {DOCUMENT_CATEGORY_LABELS[doc.category]} ·{' '}
                      {formatBytes(doc.sizeBytes)} · {formatDate(doc.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3">
                    <StatusPill status={doc.status} />
                    <div className="ml-auto flex items-center gap-1 sm:ml-0">
                      <IconButton
                        label={`Download ${doc.filename}`}
                        onClick={() => void download(doc)}
                        disabled={busy}
                      >
                        <IconDownload width={15} height={15} />
                      </IconButton>
                      {canWrite ? (
                        <>
                          <IconButton
                            label={`Reprocess ${doc.filename}`}
                            onClick={() => void reprocess(doc)}
                            disabled={busy || doc.status === 'PROCESSING'}
                          >
                            <IconRefresh
                              width={15}
                              height={15}
                              className={
                                doc.status === 'PROCESSING'
                                  ? 'animate-spin'
                                  : undefined
                              }
                            />
                          </IconButton>
                          <IconButton
                            label={`Delete ${doc.filename}`}
                            tone="danger"
                            onClick={() => setDeleteTarget(doc)}
                            disabled={busy}
                          >
                            <IconTrash width={15} height={15} />
                          </IconButton>
                        </>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.filename ?? 'document'}?`}
        description="The file and all indexed chunks will be removed. This cannot be undone."
        confirmLabel="Delete document"
        busy={deleteBusy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
