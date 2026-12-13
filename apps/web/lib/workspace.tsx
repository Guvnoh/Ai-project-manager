'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, describeError } from './api';
import { useAuth } from './auth';
import type { Organization, OrgRole, Project } from './types';

const ORG_KEY = 'aipm.orgId';
const PROJECT_KEY = 'aipm.projectId';

interface WorkspaceContextValue {
  organizations: Organization[];
  projects: Project[];
  orgId: string | null;
  projectId: string | null;
  project: Project | null;
  organization: Organization | null;
  role: OrgRole | null;
  canWrite: boolean;
  loading: boolean;
  error: string | null;
  selectOrganization: (id: string) => void;
  selectProject: (id: string) => void;
  createOrganization: (name: string, slug: string) => Promise<Organization>;
  createProject: (
    name: string,
    description?: string,
  ) => Promise<Project>;
  refreshProjects: () => Promise<void>;
  clearError: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function stored(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(key);
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [loadingOrganizations, setLoadingOrganizations] = useState(false);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setOrganizations([]);
      setProjects([]);
      setOrgId(null);
      setProjectId(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoadingOrganizations(true);
    setError(null);
    api
      .listOrganizations()
      .then((list) => {
        if (cancelled) return;
        setOrganizations(list);
        const saved = stored(ORG_KEY);
        const next =
          list.find((item) => item.id === saved)?.id ?? list[0]?.id ?? null;
        setOrgId(next);
        if (next) window.localStorage.setItem(ORG_KEY, next);
      })
      .catch((err) => {
        if (!cancelled) setError(describeError(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingOrganizations(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user || !orgId) {
      setProjects([]);
      setProjectId(null);
      return;
    }
    let cancelled = false;
    setLoadingProjects(true);
    setProjects([]);
    setProjectId(null);
    api
      .listProjects(orgId)
      .then((list) => {
        if (cancelled) return;
        setProjects(list);
        const saved = stored(PROJECT_KEY);
        const next =
          list.find((item) => item.id === saved)?.id ??
          list.find((item) => item.status === 'ACTIVE')?.id ??
          list[0]?.id ??
          null;
        setProjectId(next);
        if (next) window.localStorage.setItem(PROJECT_KEY, next);
      })
      .catch((err) => {
        if (!cancelled) setError(describeError(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, orgId]);

  useEffect(() => {
    if (orgId) window.localStorage.setItem(ORG_KEY, orgId);
  }, [orgId]);

  useEffect(() => {
    if (projectId) window.localStorage.setItem(PROJECT_KEY, projectId);
  }, [projectId]);

  const selectOrganization = useCallback((id: string) => {
    setOrgId(id);
  }, []);

  const selectProject = useCallback((id: string) => {
    setProjectId(id);
  }, []);

  const createOrganization = useCallback(
    async (name: string, slug: string) => {
      const organization = await api.createOrganization({ name, slug });
      setOrganizations((current) => [...current, organization]);
      setOrgId(organization.id);
      return organization;
    },
    [],
  );

  const refreshProjects = useCallback(async () => {
    if (!orgId) return;
    const list = await api.listProjects(orgId);
    setProjects(list);
    setProjectId((current) =>
      current && list.some((item) => item.id === current)
        ? current
        : list.find((item) => item.status === 'ACTIVE')?.id ?? list[0]?.id ?? null,
    );
  }, [orgId]);

  const createProject = useCallback(
    async (name: string, description?: string) => {
      if (!orgId) throw new Error('Select an organization first');
      const project = await api.createProject(orgId, { name, description });
      setProjects((current) => [project, ...current]);
      setProjectId(project.id);
      return project;
    },
    [orgId],
  );

  const organization = useMemo(
    () => organizations.find((item) => item.id === orgId) ?? null,
    [organizations, orgId],
  );
  const project = useMemo(
    () => projects.find((item) => item.id === projectId) ?? null,
    [projects, projectId],
  );
  const role = organization?.memberships?.[0]?.role ?? null;
  const canWrite = role !== null && role !== 'VIEWER';
  const loading = loadingOrganizations || loadingProjects;

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      organizations,
      projects,
      orgId,
      projectId,
      project,
      organization,
      role,
      canWrite,
      loading,
      error,
      selectOrganization,
      selectProject,
      createOrganization,
      createProject,
      refreshProjects,
      clearError: () => setError(null),
    }),
    [
      organizations,
      projects,
      orgId,
      projectId,
      project,
      organization,
      role,
      canWrite,
      loading,
      error,
      selectOrganization,
      selectProject,
      createOrganization,
      createProject,
      refreshProjects,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return context;
}
