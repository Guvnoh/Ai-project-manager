'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, describeError } from '@/lib/api';
import { formatDateTime, relativeTime } from '@/lib/format';
import type {
  ChatMessage,
  Citation,
  Conversation,
} from '@/lib/types';
import { useToast } from '@/lib/toast';
import { useWorkspace } from '@/lib/workspace';
import {
  IconAlert,
  IconChat,
  IconPlus,
  IconSend,
  IconTrash,
  IconX,
} from './icons';
import {
  Badge,
  Button,
  ConfirmDialog,
  IconButton,
  Panel,
  PanelHeader,
  Select,
  Spinner,
  cx,
} from './ui';

const NOT_FOUND_ANSWER = "I couldn't find this in the project documents.";
const EXTRACTIVE_PREFIX = 'No chat model is configured';

const SUGGESTIONS = [
  'What is the scope of this project?',
  'Summarise the key deliverables.',
  'Which risks are recorded?',
  'What milestones and dates are mentioned?',
];

export function AssistantPanel() {
  const { projectId } = useWorkspace();
  const toast = useToast();
  const scrollerRef = useRef<HTMLDivElement>(null);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadConversations = useCallback(
    async (selectFirst: boolean) => {
      if (!projectId) return;
      setLoadingList(true);
      try {
        const list = await api.listConversations(projectId);
        const sorted = [...list].sort((a, b) =>
          b.updatedAt.localeCompare(a.updatedAt),
        );
        setConversations(sorted);
        if (selectFirst) {
          setActiveId((current) =>
            current && sorted.some((item) => item.id === current)
              ? current
              : sorted[0]?.id ?? null,
          );
        }
      } catch (err) {
        setError(describeError(err));
      } finally {
        setLoadingList(false);
      }
    },
    [projectId],
  );

  useEffect(() => {
    setActiveId(null);
    setMessages([]);
    void loadConversations(true);
  }, [loadConversations]);

  useEffect(() => {
    if (!activeId) {
      if (!sending) setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingThread(true);
    api
      .getConversation(activeId)
      .then((conversation) => {
        if (!cancelled) setMessages(conversation.messages ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(describeError(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingThread(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    const node = scrollerRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, sending, activeId]);

  const ask = useCallback(
    async (override?: string) => {
      const question = (override ?? input).trim();
      if (!question || sending || !projectId) return;
      setInput('');
      setError(null);
      const optimisticId = `pending-${Date.now()}`;
      const optimistic: ChatMessage = {
        id: optimisticId,
        role: 'USER',
        content: question,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      setMessages((current) => [...current, optimistic]);
      setSending(true);
      try {
        const result = await api.queryAssistant(projectId, {
          question,
          conversationId: activeId ?? undefined,
        });
        setMessages((current) => [
          ...current.map((message) =>
            message.id === optimisticId
              ? { ...message, pending: false }
              : message,
          ),
          {
            id: result.messageId,
            role: 'ASSISTANT',
            content: result.answer,
            citations: result.citations,
            createdAt: new Date().toISOString(),
          },
        ]);
        if (!activeId) {
          setActiveId(result.conversationId);
        }
        void loadConversations(false);
      } catch (err) {
        setMessages((current) =>
          current.filter((message) => message.id !== optimisticId),
        );
        setInput(question);
        toast.error(describeError(err));
      } finally {
        setSending(false);
      }
    },
    [activeId, input, loadConversations, projectId, sending, toast],
  );

  const startNew = () => {
    setActiveId(null);
    setMessages([]);
    setInput('');
    setError(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await api.deleteConversation(deleteTarget.id);
      const remaining = conversations.filter(
        (item) => item.id !== deleteTarget.id,
      );
      setConversations(remaining);
      if (activeId === deleteTarget.id) {
        setActiveId(remaining[0]?.id ?? null);
        if (remaining.length === 0) setMessages([]);
      }
      toast.success('Thread deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  const activeConversation = conversations.find(
    (item) => item.id === activeId,
  );
  const sourceCount = messages.reduce(
    (total, message) => total + (message.citations?.length ?? 0),
    0,
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[288px_1fr]">
      <Panel className="hidden overflow-hidden lg:flex lg:h-[calc(100dvh-9rem)] lg:flex-col">
        <PanelHeader
          title="Conversations"
          action={
            <Button size="sm" variant="secondary" onClick={startNew}>
              <IconPlus width={14} height={14} />
              New
            </Button>
          }
        />
        <div className="flex-1 overflow-y-auto">
          {loadingList ? (
            <div className="flex items-center justify-center gap-2 py-10 text-[12px] text-muted">
              <Spinner size={14} /> Loading threads
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] leading-relaxed text-muted">
              No threads yet. Ask a question to start one.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {conversations.map((conversation) => (
                <li key={conversation.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => setActiveId(conversation.id)}
                    className={cx(
                      'relative w-full px-4 py-3 pr-10 text-left transition-colors',
                      activeId === conversation.id
                        ? 'bg-paper-2'
                        : 'hover:bg-paper-2',
                    )}
                  >
                    {activeId === conversation.id ? (
                      <span className="absolute left-1.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-signal" />
                    ) : null}
                    <p className="truncate text-[12.5px] font-medium text-ink">
                      {conversation.title?.trim() || 'Untitled thread'}
                    </p>
                    <p className="label-mono mt-1 text-muted">
                      {relativeTime(conversation.updatedAt)}
                    </p>
                  </button>
                  <IconButton
                    label="Delete thread"
                    tone="danger"
                    onClick={() => setDeleteTarget(conversation)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 pointer-events-none transition-opacity focus-visible:pointer-events-auto focus-visible:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100"
                  >
                    <IconTrash width={14} height={14} />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>

      <Panel className="flex h-[calc(100dvh-11rem)] min-h-[520px] flex-col overflow-hidden lg:h-[calc(100dvh-9rem)]">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-[15px] font-semibold tracking-tight">
              {activeConversation?.title?.trim() || 'New question'}
            </h2>
            <p className="label-mono mt-1 truncate text-muted">
              Grounded in the project record
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {sourceCount > 0 ? (
              <span className="hidden sm:block">
                <Badge tone="teal">{sourceCount} sources</Badge>
              </span>
            ) : null}
            {activeId ? (
              <IconButton
                label="Delete this thread"
                tone="danger"
                onClick={() => {
                  const conversation = conversations.find(
                    (item) => item.id === activeId,
                  );
                  if (conversation) setDeleteTarget(conversation);
                }}
              >
                <IconTrash width={16} height={16} />
              </IconButton>
            ) : null}
          </div>
        </div>

        {conversations.length > 0 ? (
          <div className="border-b border-line px-4 py-2.5 lg:hidden">
            <Select
              value={activeId ?? ''}
              onChange={(event) => {
                const value = event.target.value;
                if (!value) {
                  startNew();
                } else {
                  setActiveId(value);
                }
              }}
              aria-label="Switch conversation"
              className="h-10 text-[12.5px] sm:h-9"
            >
              <option value="">New thread</option>
              {conversations.map((conversation) => (
                <option key={conversation.id} value={conversation.id}>
                  {conversation.title?.trim() || 'Untitled thread'}
                </option>
              ))}
            </Select>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2 border-b border-line bg-danger-soft px-4 py-2.5 text-[12px] text-danger sm:px-5">
            <IconAlert width={15} height={15} className="mt-0.5 shrink-0" />
            <p className="flex-1">{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
            >
              <IconX width={14} height={14} />
            </button>
          </div>
        ) : null}

        <div
          ref={scrollerRef}
          aria-live="polite"
          className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-5"
        >
          {loadingThread && messages.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-10 text-[12px] text-muted">
              <Spinner size={14} /> Opening thread
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-control border border-line bg-paper text-signal">
                <IconChat width={22} height={22} />
              </span>
              <div>
                <h3 className="font-display text-[19px] font-semibold tracking-tight">
                  What do you need from these documents?
                </h3>
                <p className="mx-auto mt-2 max-w-sm text-[12.5px] leading-relaxed text-muted">
                  Answers cite the exact document chunks used. If the record
                  does not cover it, the assistant will say so.
                </p>
              </div>
              <div className="grid w-full max-w-lg gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void ask(suggestion)}
                    disabled={sending}
                    className="rounded-control border border-line bg-paper px-3 py-2.5 text-left text-[12px] leading-snug text-ink-soft transition-colors hover:border-signal hover:bg-paper-2 disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <MessageRow key={message.id} message={message} />
            ))
          )}

          {sending ? (
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-control border border-line bg-paper text-signal">
                <IconChat width={14} height={14} />
              </span>
              <div className="rounded-panel rounded-tl-sm border border-line bg-paper px-3.5 py-3">
                <p className="label-mono mb-1.5 text-muted">Assistant</p>
                <p className="flex items-center gap-2 text-[12.5px] text-muted">
                  <Spinner size={13} /> Reading the documents…
                </p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="border-t border-line bg-surface px-3 py-3 sm:px-4">
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void ask();
                }
              }}
              rows={2}
              placeholder="Ask about this project's documents…"
              aria-label="Question"
              className="min-h-[52px] max-h-40 flex-1 resize-none rounded-control border border-line bg-paper-2 px-3 py-2.5 text-[13px] leading-relaxed text-ink placeholder:text-muted focus:border-signal focus:bg-surface"
            />
            <Button
              onClick={() => void ask()}
              disabled={sending || !input.trim() || !projectId}
              className="h-[52px] w-[52px] shrink-0 px-0"
              aria-label="Send question"
            >
              {sending ? <Spinner size={16} /> : <IconSend width={18} height={18} />}
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
            <p className="text-[11px] text-muted">
              Enter to send · Shift + Enter for a new line
            </p>
            <p className="label-mono text-muted">
              Answers use this project only
            </p>
          </div>
        </div>
      </Panel>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this thread?"
        description="The conversation and its messages will be removed. This cannot be undone."
        confirmLabel="Delete thread"
        busy={deleteBusy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function MessageRow({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'USER';
  const notFound = message.content === NOT_FOUND_ANSWER;
  const extractive = message.content.startsWith(EXTRACTIVE_PREFIX);

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] rounded-panel rounded-tr-sm bg-ink px-3.5 py-2.5 text-paper sm:max-w-[75%]">
          <p className="label-mono mb-1.5 text-paper opacity-60">You</p>
          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
            {message.content}
          </p>
          {message.pending ? (
            <p className="mt-1 text-[10.5px] text-paper opacity-60">Sending…</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-control border border-line bg-paper text-signal">
        <IconChat width={14} height={14} />
      </span>
      <div className="min-w-0 max-w-[92%]">
        <div
          className={cx(
            'rounded-panel rounded-tl-sm border px-3.5 py-3',
            notFound
              ? 'border-line bg-paper-2'
              : 'border-line bg-paper',
          )}
        >
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <p className="label-mono text-muted">Assistant</p>
            {extractive ? <Badge tone="amber">Local excerpts</Badge> : null}
            {notFound ? <Badge tone="danger">Not in record</Badge> : null}
            {message.createdAt ? (
              <span className="label-mono text-muted">
                {formatDateTime(message.createdAt)}
              </span>
            ) : null}
          </div>
          <p
            className={cx(
              'whitespace-pre-wrap break-words text-[13px] leading-relaxed',
              notFound ? 'text-muted' : 'text-ink-soft',
            )}
          >
            {message.content}
          </p>
          {notFound ? (
            <p className="mt-2 text-[11.5px] text-muted">
              Try rephrasing, or upload documents that cover this topic.
            </p>
          ) : null}
        </div>
        {message.citations?.length ? (
          <CitationList citations={message.citations} />
        ) : null}
      </div>
    </div>
  );
}

function CitationList({ citations }: { citations: Citation[] }) {
  return (
    <div className="mt-2 space-y-1.5">
      <p className="label-mono text-muted">Sources</p>
      <div className="flex flex-wrap gap-1.5">
        {citations.map((citation) => (
          <CitationChip key={`${citation.chunkId}-${citation.index}`} citation={citation} />
        ))}
      </div>
    </div>
  );
}

function CitationChip({ citation }: { citation: Citation }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="max-w-full">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={cx(
          'flex max-w-full items-center gap-1.5 rounded-control border px-2 py-1 text-left text-[11px] transition-colors',
          open
            ? 'border-signal bg-signal-soft text-signal-ink'
            : 'border-line bg-surface text-ink-soft hover:border-signal',
        )}
      >
        <span className="label-mono shrink-0 text-muted">
          [{citation.index}]
        </span>
        <span className="truncate">{citation.filename}</span>
        <span className="label-mono shrink-0 text-muted">
          {Math.round(citation.similarity * 100)}%
        </span>
      </button>
      {open ? (
        <p className="mt-1 max-w-md rounded-control border border-line bg-paper-2 px-2.5 py-2 text-[11.5px] leading-relaxed text-muted">
          {citation.snippet}
        </p>
      ) : null}
    </div>
  );
}
