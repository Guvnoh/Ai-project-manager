export type OrgRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';

export type ProjectStatus = 'ACTIVE' | 'ARCHIVED';

export type DocumentStatus =
  | 'UPLOADED'
  | 'PROCESSING'
  | 'INDEXED'
  | 'FAILED';

export type AiOutputType =
  | 'SUMMARY'
  | 'WBS'
  | 'ACTIVITY_REGISTER'
  | 'MILESTONE_REGISTER'
  | 'RISK_REGISTER';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  role: OrgRole;
}
