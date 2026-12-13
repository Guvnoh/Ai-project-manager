import { AiOutputType } from '@prisma/client';

export type GeneratedBy = 'openai' | 'local';

export interface OutputSource {
  chunkId: string;
  documentId: string;
  filename: string;
  snippet: string;
  similarity: number;
}

interface BaseContent {
  title: string;
  sources: OutputSource[];
  generatedBy: GeneratedBy;
}

export interface SummaryContent extends BaseContent {
  summary: string;
  keyPoints: string[];
}

export interface WbsItem {
  code: string;
  level: number;
  name: string;
  description: string;
}

export interface WbsContent extends BaseContent {
  items: WbsItem[];
}

export interface ActivityRow {
  id: string;
  activity: string;
  description: string;
  owner: string;
  startDate: string;
  finishDate: string;
  status: string;
}

export interface ActivityRegisterContent extends BaseContent {
  rows: ActivityRow[];
}

export interface MilestoneRow {
  id: string;
  milestone: string;
  description: string;
  dueDate: string;
  status: string;
}

export interface MilestoneRegisterContent extends BaseContent {
  rows: MilestoneRow[];
}

export interface RiskRow {
  id: string;
  risk: string;
  description: string;
  likelihood: string;
  impact: string;
  mitigation: string;
  owner: string;
  status: string;
}

export interface RiskRegisterContent extends BaseContent {
  rows: RiskRow[];
}

export type AiOutputContent =
  | SummaryContent
  | WbsContent
  | ActivityRegisterContent
  | MilestoneRegisterContent
  | RiskRegisterContent;

export const OUTPUT_LABELS: Record<AiOutputType, string> = {
  SUMMARY: 'Project Summary',
  WBS: 'Work Breakdown Structure',
  ACTIVITY_REGISTER: 'Activity Register',
  MILESTONE_REGISTER: 'Milestone Register',
  RISK_REGISTER: 'Risk Register',
};

export const OUTPUT_QUERIES: Record<AiOutputType, string> = {
  SUMMARY: 'project summary objectives scope deliverables key points',
  WBS: 'work breakdown structure phases deliverables work packages tasks',
  ACTIVITY_REGISTER: 'activities tasks schedule sequence duration dependencies',
  MILESTONE_REGISTER: 'milestones dates deadlines key events handover',
  RISK_REGISTER: 'risks issues threats mitigation constraints assumptions',
};

export const OUTPUT_SCHEMA_HINTS: Record<AiOutputType, string> = {
  SUMMARY:
    '{"title": string, "summary": string, "keyPoints": string[]}',
  WBS:
    '{"title": string, "items": [{"code": string, "level": number, "name": string, "description": string}]}',
  ACTIVITY_REGISTER:
    '{"title": string, "rows": [{"id": string, "activity": string, "description": string, "owner": string, "startDate": string, "finishDate": string, "status": string}]}',
  MILESTONE_REGISTER:
    '{"title": string, "rows": [{"id": string, "milestone": string, "description": string, "dueDate": string, "status": string}]}',
  RISK_REGISTER:
    '{"title": string, "rows": [{"id": string, "risk": string, "description": string, "likelihood": string, "impact": string, "mitigation": string, "owner": string, "status": string}]}',
};

export const GENERATION_SYSTEM_PROMPT = [
  'You are a senior project management assistant.',
  'Return ONLY valid JSON (no markdown fences, no commentary) matching the requested schema.',
  'Base the content strictly on the provided project document context.',
  'Use "TBD" or empty strings when information is missing. Never invent dates or facts.',
].join(' ');

export function isAiOutputType(value: string): value is AiOutputType {
  return (Object.values(AiOutputType) as string[]).includes(value);
}
