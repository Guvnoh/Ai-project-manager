'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, describeError } from '@/lib/api';
import { formatDate, relativeTime } from '@/lib/format';
import type { View } from '@/lib/nav';
import {
  DOCUMENT_CATEGORY_LABELS,
  OUTPUT_SHORT_LABELS,
  type AiOutput,
  type Conversation,
  type ProjectDocument,
} from '@/lib/types';
import { useWorkspace } from '@/lib/workspace';
import {
  IconArrowRight,
  IconChat,
  IconFile,
  IconLayers,
} from './icons';
import {
  Badge,
  Button,
  EmptyState,
  Panel,
  PanelHeader,
  Spinner,
  StatusPill,
  cx,
} from './ui';

export function OverviewPanel({
  onNavigate,
}: {
  onNavigate: (view: View) => void;
}) {
  const { projectId, project, organization, role } = useWorkspace();
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [outputs, setOutputs] = useState<AiOutput[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const [docs, outs, convs] = await Promise.all([
        api.listDocuments(projectId),
        api.listOutputs(projectId),
        api.listConversations(projectId),
      ]);
      setDocuments(docs);
      setOutputs(outs);
      setConversations(convs);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const indexed = documents.filter((doc) => doc.status === 'INDEXED').length;
  const inFlight = documents.filter(
    (doc) => doc.status === 'PROCESSING' || doc.status === 'UPLOADED',
  ).length;
  const failed = documents.filter((doc) => doc.status === 'FAILED').length;
  const indexedPct = documents.length
    ? Math.round((indexed / documents.length) * 100)
    : 0;

  const recentDocuments = useMemo(
    () =>
      [...documents]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
    [documents],
  );
  const pipeline = useMemo(
    () =>
      [...documents]
        .filter((doc) => doc.status !== 'INDEXED')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5),
    [documents],
  );
  const recentOutputs = useMemo(
    () =>
      [...outputs]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 4),
    [outputs],
  );
  const recentConversations = useMemo(
    () =>
      [...conversations]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 4),
    [conversations],
  );

  return (
    <div className="space-y-4">
      <Panel className="grid-paper overflow-hidden">
        <div className="flex flex-col gap-6 p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-[30px] font-semibold leading-[1.08] tracking-tight sm:text-[38px]">
              {project?.name ?? 'Project'}
            </h1>
            <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
              {project?.description?.trim() ||
                'Upload the project record and let the assistant turn it into grounded answers and editable deliverables.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone={project?.status === 'ARCHIVED' ? 'neutral' : 'teal'}>
                {project?.status === 'ARCHIVED' ? 'Archived' : 'Active'}
              </Badge>
              {role ? <Badge>{role}</Badge> : null}
            </div>
            <p className="label-mono mt-4 text-muted">
              {organization?.name ?? 'Organization'} · Opened{' '}
              {formatDate(project?.createdAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => onNavigate('documents')}>
              <IconFile width={16} height={16} />
              Upload documents
            </Button>
            <Button
              variant="secondary"
              onClick={() => onNavigate('assistant')}
            >
              <IconChat width={16} height={16} />
              Ask the assistant
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-line bg-surface sm:grid-cols-4">
          <Metric
            index={0}
            label="Documents"
            value={documents.length}
            detail={
              documents.length
                ? `${indexed} indexed · ${inFlight} in flight`
                : 'No uploads yet'
            }
          />
          <Metric
            index={1}
            label="Indexed"
            value={`${indexedPct}%`}
            detail={failed ? `${failed} failed` : 'Vector coverage'}
            tone={failed ? 'danger' : 'teal'}
          />
          <Metric
            index={2}
            label="Outputs"
            value={outputs.length}
            detail={outputs.length ? 'Drafts ready' : 'None generated'}
          />
          <Metric
            index={3}
            label="Threads"
            value={conversations.length}
            detail={conversations.length ? 'Your conversations' : 'No questions yet'}
          />
        </div>
      </Panel>

      {error ? (
        <Panel>
          <EmptyState
            eyebrow="Connection"
            title="Could not load the project pulse"
            description={error}
            action={
              <Button variant="secondary" onClick={() => void load()}>
                Try again
              </Button>
            }
          />
        </Panel>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <Panel>
          <PanelHeader
            eyebrow="Intake"
            title="Recent uploads"
            description="The newest documents added to this project."
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('documents')}
              >
                All documents
                <IconArrowRight width={14} height={14} />
              </Button>
            }
          />
          {loading ? (
            <LoadingBlock />
          ) : recentDocuments.length === 0 ? (
            <EmptyState
              eyebrow="Intake empty"
              title="No documents yet"
              description="Upload a contract, report, drawing register or correspondence file to begin indexing."
              action={
                <Button size="sm" onClick={() => onNavigate('documents')}>
                  Upload the first document
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {recentDocuments.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-paper-2 sm:px-5"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-line bg-paper text-muted">
                    <IconFile width={15} height={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {doc.filename}
                    </p>
                    <p className="label-mono mt-0.5 text-muted">
                      {DOCUMENT_CATEGORY_LABELS[doc.category]} ·{' '}
                      {relativeTime(doc.createdAt)}
                    </p>
                  </div>
                  <StatusPill status={doc.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            eyebrow="Pipeline"
            title="Indexing status"
            description={`${indexed} of ${documents.length || 0} documents searchable.`}
          />
          {loading ? (
            <LoadingBlock />
          ) : pipeline.length === 0 ? (
            <EmptyState
              eyebrow="Pipeline clear"
              title={
                documents.length
                  ? 'All documents indexed'
                  : 'Nothing processing'
              }
              description={
                documents.length
                  ? 'The assistant can search every uploaded document.'
                  : 'Indexing starts automatically after an upload completes.'
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {pipeline.map((doc) => (
                <li key={doc.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-[12.5px] text-ink-soft">
                      {doc.filename}
                    </p>
                    <StatusPill status={doc.status} />
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-paper-2">
                    <div
                      className={cx(
                        'h-full rounded-full',
                        doc.status === 'FAILED'
                          ? 'bg-danger'
                          : 'bg-signal',
                      )}
                      style={{
                        width:
                          doc.status === 'FAILED'
                            ? '100%'
                            : doc.status === 'PROCESSING'
                              ? '62%'
                              : '22%',
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            eyebrow="Deliverables"
            title="Generated outputs"
            description="Editable drafts grounded in the document set."
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('outputs')}
              >
                Open
                <IconArrowRight width={14} height={14} />
              </Button>
            }
          />
          {loading ? (
            <LoadingBlock />
          ) : recentOutputs.length === 0 ? (
            <EmptyState
              eyebrow="No drafts"
              title="Generate the first output"
              description="Summaries, WBS and registers can be drafted from indexed documents."
              action={
                <Button size="sm" onClick={() => onNavigate('outputs')}>
                  Generate
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {recentOutputs.map((output) => (
                <li key={output.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('outputs')}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-paper-2 sm:px-5"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-line bg-paper text-signal">
                      <IconLayers width={15} height={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">
                        {OUTPUT_SHORT_LABELS[output.type]}
                      </p>
                      <p className="label-mono mt-0.5 truncate text-muted">
                        Updated {relativeTime(output.updatedAt)}
                      </p>
                    </div>
                    <Badge
                      tone={
                        output.content?.generatedBy === 'openai'
                          ? 'teal'
                          : 'neutral'
                      }
                    >
                      {output.content?.generatedBy === 'openai'
                        ? 'AI'
                        : 'Local'}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            eyebrow="Questions"
            title="Recent conversations"
            description="Your private, document-grounded threads."
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onNavigate('assistant')}
              >
                Open
                <IconArrowRight width={14} height={14} />
              </Button>
            }
          />
          {loading ? (
            <LoadingBlock />
          ) : recentConversations.length === 0 ? (
            <EmptyState
              eyebrow="No threads"
              title="Ask your first question"
              description="Try: what is the project scope, and which risks are recorded?"
              action={
                <Button size="sm" onClick={() => onNavigate('assistant')}>
                  Open assistant
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {recentConversations.map((conversation) => (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('assistant')}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-paper-2 sm:px-5"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-line bg-paper text-muted">
                      <IconChat width={15} height={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">
                        {conversation.title?.trim() || 'Untitled thread'}
                      </p>
                      <p className="label-mono mt-0.5 text-muted">
                        {relativeTime(conversation.updatedAt)}
                      </p>
                    </div>
                    <IconArrowRight
                      width={14}
                      height={14}
                      className="text-muted"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Metric({
  index,
  label,
  value,
  detail,
  tone,
}: {
  index: number;
  label: string;
  value: number | string;
  detail: string;
  tone?: 'teal' | 'danger';
}) {
  return (
    <div
      className={cx(
        'px-4 py-4 sm:px-5',
        index % 2 === 1 && 'border-l border-line',
        index >= 2 && 'border-t border-line sm:border-t-0',
        index > 0 && 'sm:border-l sm:border-line',
        index === 0 && 'sm:border-l-0',
      )}
    >
      <p className="label-mono text-muted">{label}</p>
      <p className="tnum mt-1.5 font-display text-[26px] font-semibold leading-none tracking-tight">
        {value}
      </p>
      <p
        className={cx(
          'mt-1.5 text-[11.5px]',
          tone === 'teal'
            ? 'text-teal'
            : tone === 'danger'
              ? 'text-danger'
              : 'text-muted',
        )}
      >
        {detail}
      </p>
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="flex items-center justify-center gap-2 px-5 py-10 text-[12px] text-muted">
      <Spinner size={14} />
      Loading
    </div>
  );
}
