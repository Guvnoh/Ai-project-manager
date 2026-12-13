export type OrgRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
export type ProjectStatus = 'ACTIVE' | 'ARCHIVED';
export type DocumentStatus =
  | 'PENDING'
  | 'UPLOADED'
  | 'PROCESSING'
  | 'INDEXED'
  | 'FAILED';
export type DocumentCategory =
  | 'CONTRACT'
  | 'DRAWING'
  | 'REPORT'
  | 'CORRESPONDENCE'
  | 'FINANCIAL'
  | 'OTHER';
export type OutputType =
  | 'SUMMARY'
  | 'WBS'
  | 'ACTIVITY_REGISTER'
  | 'MILESTONE_REGISTER'
  | 'RISK_REGISTER';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  memberships: { role: OrgRole }[];
  createdAt?: string;
}

export interface Project {
  id: string;
  orgId: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  createdAt: string;
  user?: Pick<AuthUser, 'id' | 'email' | 'fullName' | 'emailVerified'>;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  orgId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  category: DocumentCategory;
  status: DocumentStatus;
  version: number;
  uploadedById: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentChunk {
  id: string;
  content: string;
  createdAt: string;
}

export interface PresignedUpload {
  url: string;
  method: 'PUT' | 'POST';
  headers?: Record<string, string>;
}

export interface OutputSource {
  chunkId: string;
  documentId: string;
  filename: string;
  snippet: string;
  similarity: number;
}

export interface WbsItem {
  code: string;
  level: number;
  name: string;
  description: string;
}

export type OutputRow = Record<string, string | number | undefined>;

export interface OutputContent {
  title: string;
  summary?: string;
  keyPoints?: string[];
  items?: WbsItem[];
  rows?: OutputRow[];
  sources?: OutputSource[];
  generatedBy?: 'openai' | 'local';
  [key: string]: unknown;
}

export interface AiOutput {
  id: string;
  projectId: string;
  orgId: string;
  type: OutputType;
  content: OutputContent;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface Citation {
  index: number;
  chunkId: string;
  documentId: string;
  filename: string;
  snippet: string;
  similarity: number;
}

export interface ChatMessage {
  id: string;
  conversationId?: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  citations?: Citation[] | null;
  createdAt?: string;
  pending?: boolean;
}

export interface Conversation {
  id: string;
  projectId: string;
  orgId: string;
  userId: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessage[];
}

export interface AssistantResult {
  conversationId: string;
  messageId: string;
  answer: string;
  citations: Citation[];
}

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'CONTRACT',
  'DRAWING',
  'REPORT',
  'CORRESPONDENCE',
  'FINANCIAL',
  'OTHER',
];

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  CONTRACT: 'Contract',
  DRAWING: 'Drawing',
  REPORT: 'Report',
  CORRESPONDENCE: 'Correspondence',
  FINANCIAL: 'Financial',
  OTHER: 'Other',
};

export const OUTPUT_TYPES: OutputType[] = [
  'SUMMARY',
  'WBS',
  'ACTIVITY_REGISTER',
  'MILESTONE_REGISTER',
  'RISK_REGISTER',
];

export const OUTPUT_LABELS: Record<OutputType, string> = {
  SUMMARY: 'Project Summary',
  WBS: 'Work Breakdown Structure',
  ACTIVITY_REGISTER: 'Activity Register',
  MILESTONE_REGISTER: 'Milestone Register',
  RISK_REGISTER: 'Risk Register',
};

export const OUTPUT_SHORT_LABELS: Record<OutputType, string> = {
  SUMMARY: 'Summary',
  WBS: 'WBS',
  ACTIVITY_REGISTER: 'Activities',
  MILESTONE_REGISTER: 'Milestones',
  RISK_REGISTER: 'Risks',
};

export const OUTPUT_DESCRIPTIONS: Record<OutputType, string> = {
  SUMMARY: 'A grounded narrative of scope, objectives and key points.',
  WBS: 'Phases and deliverables broken into a hierarchical structure.',
  ACTIVITY_REGISTER: 'Tasks with owners, dates and status pulled from documents.',
  MILESTONE_REGISTER: 'Key dates, handovers and deadlines.',
  RISK_REGISTER: 'Risks with likelihood, impact and mitigation.',
};

export const STATUS_META: Record<
  DocumentStatus,
  { label: string; tone: 'slate' | 'amber' | 'signal' | 'teal' | 'danger' }
> = {
  PENDING: { label: 'Pending', tone: 'slate' },
  UPLOADED: { label: 'Uploaded', tone: 'slate' },
  PROCESSING: { label: 'Processing', tone: 'amber' },
  INDEXED: { label: 'Indexed', tone: 'teal' },
  FAILED: { label: 'Failed', tone: 'danger' },
};

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/tiff',
  'text/plain',
];

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
