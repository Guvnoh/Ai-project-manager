import type {
  AiOutput,
  AssistantResult,
  AuthTokens,
  AuthUser,
  ChatMessage,
  Conversation,
  DocumentCategory,
  DocumentChunk,
  Organization,
  OutputContent,
  OutputType,
  PresignedUpload,
  Project,
  ProjectDocument,
  ProjectMember,
} from './types';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

const ACCESS_KEY = 'aipm.accessToken';
const REFRESH_KEY = 'aipm.refreshToken';

export interface ApiError extends Error {
  status: number;
}

function hasWindow(): boolean {
  return typeof window !== 'undefined';
}

export function getAccessToken(): string | null {
  return hasWindow() ? window.localStorage.getItem(ACCESS_KEY) : null;
}

export function getRefreshToken(): string | null {
  return hasWindow() ? window.localStorage.getItem(REFRESH_KEY) : null;
}

export function setTokens(tokens: AuthTokens): void {
  if (!hasWindow()) return;
  window.localStorage.setItem(ACCESS_KEY, tokens.accessToken);
  window.localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
}

export function clearTokens(): void {
  if (!hasWindow()) return;
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
}

export function hasSession(): boolean {
  return Boolean(getAccessToken() || getRefreshToken());
}

let refreshPromise: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) {
        clearTokens();
        return false;
      }
      const tokens = (await response.json()) as AuthTokens;
      setTokens(tokens);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function errorMessage(payload: unknown): string | null {
  if (!payload) return null;
  if (typeof payload === 'string') return payload;
  if (typeof payload !== 'object') return null;
  const message = (payload as { message?: unknown }).message;
  if (Array.isArray(message)) {
    return message.filter((item) => typeof item === 'string').join(', ');
  }
  if (typeof message === 'string') return message;
  return null;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
      cache: 'no-store',
    });
  } catch {
    throw makeError(0, 'Cannot reach the API. Is the server running?');
  }

  if (response.status === 401 && retry && (await refreshSession())) {
    return request<T>(path, init, false);
  }

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      try {
        payload = await response.text();
      } catch {
        payload = null;
      }
    }
    throw makeError(
      response.status,
      errorMessage(payload) ?? `Request failed (${response.status})`,
    );
  }

  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

function makeError(status: number, message: string): ApiError {
  const error = new Error(message) as ApiError;
  error.status = status;
  return error;
}

export function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

export async function uploadToPresigned(
  presigned: PresignedUpload,
  file: File,
): Promise<void> {
  const headers = new Headers(presigned.headers ?? {});
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', file.type || 'application/octet-stream');
  }
  const response = await fetch(presigned.url, {
    method: presigned.method ?? 'PUT',
    headers,
    body: file,
  });
  if (!response.ok) {
    let detail = '';
    try {
      detail = (await response.text()).slice(0, 180);
    } catch {
      detail = '';
    }
    throw makeError(
      response.status,
      `Upload failed (${response.status})${detail ? `: ${detail}` : ''}`,
    );
  }
}

export const api = {
  register: (dto: { email: string; password: string; fullName: string }) =>
    request<AuthTokens>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  login: (dto: { email: string; password: string }) =>
    request<AuthTokens>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  me: () => request<AuthUser>('/auth/me'),
  logout: () =>
    request<{ success: boolean }>('/auth/logout', { method: 'POST' }),

  listOrganizations: () => request<Organization[]>('/organizations'),
  createOrganization: (dto: { name: string; slug: string }) =>
    request<Organization>('/organizations', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  listOrganizationMembers: (orgId: string) =>
    request<
      Array<{
        id: string;
        role: string;
        user: Pick<AuthUser, 'id' | 'email' | 'fullName' | 'emailVerified'>;
      }>
    >(`/organizations/${orgId}/members`),

  listProjects: (orgId: string, status?: string) =>
    request<Project[]>(
      `/organizations/${orgId}/projects${status ? `?status=${status}` : ''}`,
    ),
  createProject: (
    orgId: string,
    dto: { name: string; description?: string },
  ) =>
    request<Project>(`/organizations/${orgId}/projects`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  getProject: (projectId: string) =>
    request<Project>(`/projects/${projectId}`),
  listProjectMembers: (projectId: string) =>
    request<ProjectMember[]>(`/projects/${projectId}/members`),
  addProjectMember: (projectId: string, userId: string) =>
    request<ProjectMember>(`/projects/${projectId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  removeProjectMember: (projectId: string, userId: string) =>
    request<{ success: boolean }>(
      `/projects/${projectId}/members/${userId}`,
      { method: 'DELETE' },
    ),

  listDocuments: (projectId: string, category?: string) =>
    request<ProjectDocument[]>(
      `/projects/${projectId}/documents${category ? `?category=${category}` : ''}`,
    ),
  presignDocument: (
    projectId: string,
    dto: {
      filename: string;
      mimeType: string;
      sizeBytes: number;
      category?: DocumentCategory;
    },
  ) =>
    request<{ document: ProjectDocument; upload: PresignedUpload }>(
      `/projects/${projectId}/documents/presign`,
      { method: 'POST', body: JSON.stringify(dto) },
    ),
  completeDocument: (projectId: string, documentId: string) =>
    request<ProjectDocument>(
      `/projects/${projectId}/documents/${documentId}/complete`,
      { method: 'POST' },
    ),
  downloadDocument: (documentId: string) =>
    request<{ url: string }>(`/documents/${documentId}/download-url`),
  listChunks: (documentId: string) =>
    request<DocumentChunk[]>(`/documents/${documentId}/chunks`),
  reprocessDocument: (documentId: string) =>
    request<{ queued: boolean; documentId: string }>(
      `/documents/${documentId}/reprocess`,
      { method: 'POST' },
    ),
  updateDocument: (
    documentId: string,
    dto: { filename?: string; category?: DocumentCategory },
  ) =>
    request<ProjectDocument>(`/documents/${documentId}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
  deleteDocument: (documentId: string) =>
    request<{ success: boolean }>(`/documents/${documentId}`, {
      method: 'DELETE',
    }),

  listOutputs: (projectId: string, type?: OutputType) =>
    request<AiOutput[]>(
      `/projects/${projectId}/outputs${type ? `?type=${type}` : ''}`,
    ),
  generateOutput: (projectId: string, type: OutputType) =>
    request<AiOutput>(`/projects/${projectId}/outputs`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    }),
  updateOutput: (outputId: string, content: OutputContent) =>
    request<AiOutput>(`/outputs/${outputId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),
  deleteOutput: (outputId: string) =>
    request<{ success: boolean }>(`/outputs/${outputId}`, {
      method: 'DELETE',
    }),

  queryAssistant: (
    projectId: string,
    dto: { question: string; conversationId?: string },
  ) =>
    request<AssistantResult>(`/projects/${projectId}/assistant/query`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  listConversations: (projectId: string) =>
    request<Conversation[]>(`/projects/${projectId}/conversations`),
  getConversation: (conversationId: string) =>
    request<Conversation & { messages: ChatMessage[] }>(
      `/conversations/${conversationId}`,
    ),
  deleteConversation: (conversationId: string) =>
    request<{ success: boolean }>(`/conversations/${conversationId}`, {
      method: 'DELETE',
    }),
};
