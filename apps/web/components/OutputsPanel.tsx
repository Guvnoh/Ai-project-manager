'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, describeError } from '@/lib/api';
import { formatDate, nid, relativeTime } from '@/lib/format';
import {
  OUTPUT_DESCRIPTIONS,
  OUTPUT_LABELS,
  OUTPUT_SHORT_LABELS,
  OUTPUT_TYPES,
  type AiOutput,
  type OutputContent,
  type OutputRow,
  type OutputType,
  type WbsItem,
} from '@/lib/types';
import { useToast } from '@/lib/toast';
import { useWorkspace } from '@/lib/workspace';
import {
  IconAlert,
  IconPlus,
  IconRefresh,
  IconSparkle,
  IconTrash,
  IconX,
} from './icons';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  Panel,
  PanelHeader,
  Spinner,
  Textarea,
  cx,
} from './ui';

interface Column {
  key: string;
  label: string;
  wide?: boolean;
  multiline?: boolean;
}

const REGISTER_COLUMNS: Record<
  'ACTIVITY_REGISTER' | 'MILESTONE_REGISTER' | 'RISK_REGISTER',
  Column[]
> = {
  ACTIVITY_REGISTER: [
    { key: 'activity', label: 'Activity' },
    { key: 'owner', label: 'Owner' },
    { key: 'description', label: 'Description', wide: true, multiline: true },
    { key: 'startDate', label: 'Start date' },
    { key: 'finishDate', label: 'Finish date' },
    { key: 'status', label: 'Status' },
  ],
  MILESTONE_REGISTER: [
    { key: 'milestone', label: 'Milestone' },
    { key: 'dueDate', label: 'Due date' },
    { key: 'description', label: 'Description', wide: true, multiline: true },
    { key: 'status', label: 'Status' },
  ],
  RISK_REGISTER: [
    { key: 'risk', label: 'Risk' },
    { key: 'likelihood', label: 'Likelihood' },
    { key: 'impact', label: 'Impact' },
    { key: 'owner', label: 'Owner' },
    { key: 'description', label: 'Description', wide: true, multiline: true },
    { key: 'mitigation', label: 'Mitigation', wide: true, multiline: true },
    { key: 'status', label: 'Status' },
  ],
};

function cloneContent(content: OutputContent): OutputContent {
  return JSON.parse(JSON.stringify(content)) as OutputContent;
}

export function OutputsPanel() {
  const { projectId, canWrite } = useWorkspace();
  const toast = useToast();

  const [outputs, setOutputs] = useState<AiOutput[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<OutputContent | null>(null);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState<OutputType | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [pendingSelect, setPendingSelect] = useState<string | null>(null);
  const [pendingGenerate, setPendingGenerate] = useState<OutputType | null>(
    null,
  );

  const selected = useMemo(
    () => outputs.find((output) => output.id === selectedId) ?? null,
    [outputs, selectedId],
  );

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const list = await api.listOutputs(projectId);
      const sorted = [...list].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
      setOutputs(sorted);
      setSelectedId((current) =>
        current && sorted.some((item) => item.id === current)
          ? current
          : sorted[0]?.id ?? null,
      );
      setError(null);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const output = outputs.find((item) => item.id === selectedId);
    if (output) {
      setDraft(cloneContent(output.content));
      setDirty(false);
    } else {
      setDraft(null);
      setDirty(false);
    }
  }, [selectedId, outputs]);

  const updateDraft = (patch: Partial<OutputContent>) => {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setDirty(true);
  };

  const performGenerate = async (type: OutputType) => {
    if (!projectId || !canWrite) return;
    setGenerating(type);
    try {
      const output = await api.generateOutput(projectId, type);
      setOutputs((current) => [output, ...current]);
      setSelectedId(output.id);
      toast.success(`${OUTPUT_LABELS[type]} generated`);
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setGenerating(null);
    }
  };

  const generate = (type: OutputType) => {
    if (dirty && selectedId) {
      setPendingGenerate(type);
      return;
    }
    void performGenerate(type);
  };

  const save = async () => {
    if (!selected || !draft) return;
    setSaving(true);
    try {
      const updated = await api.updateOutput(selected.id, draft);
      setOutputs((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setDirty(false);
      toast.success('Draft saved');
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!selected) return;
    setDeleteBusy(true);
    try {
      await api.deleteOutput(selected.id);
      const remaining = outputs.filter((item) => item.id !== selected.id);
      setOutputs(remaining);
      setSelectedId(
        remaining.find((item) => item.type === selected.type)?.id ??
          remaining[0]?.id ??
          null,
      );
      toast.success('Draft deleted');
      setDeleteOpen(false);
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  const generateCards = (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
      {OUTPUT_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          disabled={!canWrite || generating !== null}
          onClick={() => generate(type)}
          className="group flex h-full flex-col items-start gap-1.5 rounded-panel border border-line bg-paper p-3 text-left transition-colors hover:border-signal hover:bg-paper-2 disabled:pointer-events-none disabled:opacity-50"
        >
          <span className="flex w-full items-center justify-between gap-2">
            <span className="font-display text-[12.5px] font-semibold tracking-tight">
              {OUTPUT_SHORT_LABELS[type]}
            </span>
            {generating === type ? (
              <Spinner size={14} />
            ) : (
              <IconSparkle
                width={14}
                height={14}
                className="text-muted transition-colors group-hover:text-signal"
              />
            )}
          </span>
          <span className="text-[11px] leading-snug text-muted">
            {OUTPUT_DESCRIPTIONS[type]}
          </span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader
          eyebrow="Drafting desk"
          title="Generated outputs"
          description="Create and edit grounded drafts. Everything here is a working document, not an approved record."
          action={
            <div className="flex items-center gap-2">
              {!canWrite ? <Badge tone="amber">View only</Badge> : null}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void load()}
                disabled={loading || dirty}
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
        <div className="p-4 sm:p-5">{generateCards}</div>
      </Panel>

      {error ? (
        <Panel>
          <EmptyState
            eyebrow="Connection"
            title="Could not load outputs"
            description={error}
            action={
              <Button variant="secondary" onClick={() => void load()}>
                Try again
              </Button>
            }
          />
        </Panel>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Panel className="h-fit overflow-hidden">
          <PanelHeader
            title={
              <span className="flex items-center gap-2">
                Drafts <Badge>{outputs.length}</Badge>
              </span>
            }
          />
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-[12px] text-muted">
              <Spinner size={14} /> Loading drafts
            </div>
          ) : outputs.length === 0 ? (
            <EmptyState
              eyebrow="Nothing yet"
              title="No drafts generated"
              description="Pick an output above once documents are indexed."
            />
          ) : (
            <ul className="max-h-[62vh] divide-y divide-line overflow-y-auto">
              {outputs.map((output) => (
                <li key={output.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (dirty && output.id !== selectedId) {
                        setPendingSelect(output.id);
                        return;
                      }
                      setSelectedId(output.id);
                    }}
                    className={cx(
                      'relative w-full px-4 py-3 text-left transition-colors',
                      selectedId === output.id
                        ? 'bg-paper-2'
                        : 'hover:bg-paper-2',
                    )}
                  >
                    {selectedId === output.id ? (
                      <span className="absolute left-1.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-signal" />
                    ) : null}
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[12.5px] font-medium">
                        {OUTPUT_SHORT_LABELS[output.type]}
                      </p>
                      <span
                        className={cx(
                          'label-mono shrink-0',
                          output.content?.generatedBy === 'openai'
                            ? 'text-teal'
                            : 'text-muted',
                        )}
                      >
                        {output.content?.generatedBy === 'openai'
                          ? 'AI'
                          : 'Local'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11.5px] text-muted">
                      Updated {relativeTime(output.updatedAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="overflow-hidden">
          {!selected || !draft ? (
            <EmptyState
              eyebrow="Editor"
              title="Nothing selected"
              description="Generate a draft above, or select an existing one from the library."
            />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <h2 className="font-display text-[17px] font-semibold tracking-tight">
                    {draft.title?.trim() || 'Untitled draft'}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <p className="label-mono text-muted">
                      {OUTPUT_LABELS[selected.type]}
                    </p>
                    <Badge
                      tone={
                        draft.generatedBy === 'openai' ? 'teal' : 'neutral'
                      }
                    >
                      {draft.generatedBy === 'openai' ? 'AI draft' : 'Local scaffold'}
                    </Badge>
                    {dirty ? <Badge tone="amber">Unsaved</Badge> : null}
                  </div>
                  <p className="mt-1 text-[11.5px] text-muted">
                    Updated {formatDate(selected.updatedAt)}
                    {draft.sources?.length
                      ? ` · ${draft.sources.length} source${draft.sources.length === 1 ? '' : 's'}`
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => generate(selected.type)}
                    disabled={!canWrite || generating !== null}
                  >
                    {generating === selected.type ? (
                      <Spinner size={13} />
                    ) : (
                      <IconRefresh width={14} height={14} />
                    )}
                    Regenerate
                  </Button>
                  <IconButton
                    label="Delete draft"
                    tone="danger"
                    onClick={() => setDeleteOpen(true)}
                    disabled={!canWrite}
                  >
                    <IconTrash width={15} height={15} />
                  </IconButton>                  <Button
                    size="sm"
                    onClick={() => void save()}
                    disabled={!canWrite || !dirty || saving}
                  >
                    {saving ? <Spinner size={13} /> : null}
                    Save
                  </Button>
                </div>
              </div>

              <div className="space-y-5 p-4 sm:p-5">
                <Field label="Title" htmlFor="output-title">
                  <Input
                    id="output-title"
                    value={draft.title ?? ''}
                    disabled={!canWrite}
                    onChange={(event) =>
                      updateDraft({ title: event.target.value })
                    }
                  />
                </Field>

                {selected.type === 'SUMMARY' ? (
                  <SummaryEditor
                    draft={draft}
                    disabled={!canWrite}
                    updateDraft={updateDraft}
                  />
                ) : null}

                {selected.type === 'WBS' ? (
                  <WbsEditor
                    items={draft.items ?? []}
                    disabled={!canWrite}
                    updateDraft={updateDraft}
                  />
                ) : null}

                {selected.type === 'ACTIVITY_REGISTER' ||
                selected.type === 'MILESTONE_REGISTER' ||
                selected.type === 'RISK_REGISTER' ? (
                  <RegisterEditor
                    type={selected.type}
                    rows={draft.rows ?? []}
                    disabled={!canWrite}
                    updateDraft={updateDraft}
                  />
                ) : null}

                <SourcesBlock draft={draft} />

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <p className="label-mono text-muted">
                    Generated by{' '}
                    {draft.generatedBy === 'openai' ? 'AI model' : 'local scaffold'}
                  </p>
                  {!canWrite ? (
                    <p className="text-[11px] text-amber">
                      View-only role — edits are disabled.
                    </p>
                  ) : dirty ? (
                    <p className="text-[11px] text-amber">Unsaved changes</p>
                  ) : (
                    <p className="text-[11px] text-teal">All changes saved</p>
                  )}
                </div>
              </div>
            </>
          )}
        </Panel>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this draft?"
        description="The generated content will be removed permanently. Source documents are not affected."
        confirmLabel="Delete draft"
        busy={deleteBusy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingGenerate)}
        title="Discard unsaved changes?"
        description="Generating will replace the edits made since the last save."
        confirmLabel="Discard & generate"
        tone="primary"
        onConfirm={() => {
          const type = pendingGenerate;
          setPendingGenerate(null);
          if (type) void performGenerate(type);
        }}
        onCancel={() => setPendingGenerate(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingSelect)}
        title="Discard unsaved changes?"
        description="Switching drafts will drop the edits made since the last save."
        confirmLabel="Discard & switch"
        tone="primary"
        onConfirm={() => {
          if (pendingSelect) setSelectedId(pendingSelect);
          setPendingSelect(null);
        }}
        onCancel={() => setPendingSelect(null)}
      />
    </div>
  );
}

function SummaryEditor({
  draft,
  disabled,
  updateDraft,
}: {
  draft: OutputContent;
  disabled: boolean;
  updateDraft: (patch: Partial<OutputContent>) => void;
}) {
  const points = draft.keyPoints ?? [];
  return (
    <div className="space-y-4">
      <Field label="Summary">
        <Textarea
          value={draft.summary ?? ''}
          disabled={disabled}
          rows={6}
          onChange={(event) => updateDraft({ summary: event.target.value })}
        />
      </Field>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="label-mono text-muted">Key points</p>
          <Button
            size="sm"
            variant="secondary"
            disabled={disabled}
            onClick={() =>
              updateDraft({ keyPoints: [...points, ''] })
            }
          >
            <IconPlus width={13} height={13} />
            Add point
          </Button>
        </div>
        {points.length === 0 ? (
          <p className="rounded-control border border-dashed border-line px-3 py-4 text-[12px] text-muted">
            No key points yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {points.map((point, index) => (
              <li key={index} className="flex items-center gap-2">
                <span className="label-mono w-5 shrink-0 text-muted">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <Input
                  value={point}
                  disabled={disabled}
                  onChange={(event) => {
                    const next = [...points];
                    next[index] = event.target.value;
                    updateDraft({ keyPoints: next });
                  }}
                />
                <IconButton
                  label="Remove point"
                  tone="danger"
                  disabled={disabled}
                  onClick={() =>
                    updateDraft({
                      keyPoints: points.filter((_, i) => i !== index),
                    })
                  }
                >
                  <IconX width={14} height={14} />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function WbsEditor({
  items,
  disabled,
  updateDraft,
}: {
  items: WbsItem[];
  disabled: boolean;
  updateDraft: (patch: Partial<OutputContent>) => void;
}) {
  const updateItem = (index: number, patch: Partial<WbsItem>) => {
    const next = items.map((item, i) =>
      i === index ? { ...item, ...patch } : item,
    );
    updateDraft({ items: next });
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="label-mono text-muted">Work packages</p>
        <Button
          size="sm"
          variant="secondary"
          disabled={disabled}
          onClick={() =>
            updateDraft({
              items: [
                ...items,
                { code: '', level: 1, name: '', description: '' },
              ],
            })
          }
        >
          <IconPlus width={13} height={13} />
          Add item
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="rounded-control border border-dashed border-line px-3 py-4 text-[12px] text-muted">
          No work packages yet.
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item, index) => (
            <div
              key={index}
              className="border-t border-line pt-3 first:border-t-0 first:pt-0"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="label-mono text-muted">
                  Item {String(index + 1).padStart(2, '0')}
                </span>
                <IconButton
                  label="Remove item"
                  tone="danger"
                  disabled={disabled}
                  onClick={() =>
                    updateDraft({
                      items: items.filter((_, i) => i !== index),
                    })
                  }
                >
                  <IconX width={14} height={14} />
                </IconButton>
              </div>
              <div className="grid gap-2 sm:grid-cols-[110px_96px_1fr]">
                <Field label="Code">
                  <Input
                    value={item.code ?? ''}
                    disabled={disabled}
                    onChange={(event) =>
                      updateItem(index, { code: event.target.value })
                    }
                  />
                </Field>
                <Field label="Level">
                  <Input
                    type="number"
                    min={1}
                    max={9}
                    value={item.level ?? 1}
                    disabled={disabled}
                    onChange={(event) =>
                      updateItem(index, {
                        level: Number.parseInt(event.target.value, 10) || 1,
                      })
                    }
                  />
                </Field>
                <Field label="Name">
                  <Input
                    value={item.name ?? ''}
                    disabled={disabled}
                    onChange={(event) =>
                      updateItem(index, { name: event.target.value })
                    }
                  />
                </Field>
              </div>
              <Field label="Description" className="mt-2">
                <Textarea
                  className="min-h-[64px]"
                  value={item.description ?? ''}
                  disabled={disabled}
                  onChange={(event) =>
                    updateItem(index, { description: event.target.value })
                  }
                />
              </Field>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RegisterEditor({
  type,
  rows,
  disabled,
  updateDraft,
}: {
  type: 'ACTIVITY_REGISTER' | 'MILESTONE_REGISTER' | 'RISK_REGISTER';
  rows: OutputRow[];
  disabled: boolean;
  updateDraft: (patch: Partial<OutputContent>) => void;
}) {
  const columns = REGISTER_COLUMNS[type];
  const updateRow = (index: number, key: string, value: string) => {
    const next = rows.map((row, i) =>
      i === index ? { ...row, [key]: value } : row,
    );
    updateDraft({ rows: next });
  };
  const addRow = () => {
    const row: OutputRow = { id: nid(type.slice(0, 3).toLowerCase()) };
    for (const column of columns) row[column.key] = '';
    updateDraft({ rows: [...rows, row] });
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="label-mono text-muted">Register rows</p>
        <Button
          size="sm"
          variant="secondary"
          disabled={disabled}
          onClick={addRow}
        >
          <IconPlus width={13} height={13} />
          Add row
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-control border border-dashed border-line px-3 py-4 text-[12px] text-muted">
          No rows yet.
        </p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row, index) => (
            <div
              key={index}
              className="border-t border-line pt-3 first:border-t-0 first:pt-0"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="label-mono text-muted">
                  {String(index + 1).padStart(2, '0')}
                  {row.id ? ` · ${String(row.id)}` : ''}
                </span>
                <IconButton
                  label="Remove row"
                  tone="danger"
                  disabled={disabled}
                  onClick={() =>
                    updateDraft({
                      rows: rows.filter((_, i) => i !== index),
                    })
                  }
                >
                  <IconX width={14} height={14} />
                </IconButton>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {columns.map((column) => (
                  <Field
                    key={column.key}
                    label={column.label}
                    className={column.wide ? 'sm:col-span-2' : undefined}
                  >
                    {column.multiline ? (
                      <Textarea
                        className="min-h-[64px]"
                        value={String(row[column.key] ?? '')}
                        disabled={disabled}
                        onChange={(event) =>
                          updateRow(index, column.key, event.target.value)
                        }
                      />
                    ) : (
                      <Input
                        value={String(row[column.key] ?? '')}
                        disabled={disabled}
                        onChange={(event) =>
                          updateRow(index, column.key, event.target.value)
                        }
                      />
                    )}
                  </Field>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SourcesBlock({ draft }: { draft: OutputContent }) {
  const sources = draft.sources ?? [];
  if (sources.length === 0) {
    return (
      <div className="flex items-start gap-2 rounded-control border border-line bg-paper-2 px-3 py-2.5 text-[11.5px] text-muted">
        <IconAlert width={14} height={14} className="mt-0.5 shrink-0" />
        No source chunks were attached to this draft. Generate again after
        indexing documents for traceability.
      </div>
    );
  }
  return (
    <details className="group border-t border-line pt-3">
      <summary className="flex cursor-pointer list-none items-center justify-between">
        <span className="label-mono text-muted">
          Sources ({sources.length})
        </span>
        <span className="text-[11px] text-muted group-open:hidden">
          Show trace
        </span>
        <span className="hidden text-[11px] text-muted group-open:inline">
          Hide trace
        </span>
      </summary>
      <ul className="mt-2.5 space-y-2 border-t border-line pt-2.5">
        {sources.map((source, index) => (
          <li key={`${source.chunkId}-${index}`} className="text-[11.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-medium text-ink-soft">
                {source.filename}
              </span>
              <span className="label-mono shrink-0 text-muted">
                {Math.round(source.similarity * 100)}%
              </span>
            </div>
            <p className="mt-0.5 line-clamp-2 text-muted">{source.snippet}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}


