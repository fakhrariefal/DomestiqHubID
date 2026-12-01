import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import {
  fetchUserProfile,
  isSupabaseConfigured,
  LOCKED_SIMULATION_STORAGE_KEY,
  PENDING_ROLE_STORAGE_KEY,
  supabase,
  updateProfileRole,
} from './lib/supabase';
import type {
  AppRoute,
  AuthMode,
  LockedSimulation,
  PartnerRole,
  UserProfile,
  UserRole,
} from './types/dhid';
import { resolveCeoRouteAccess } from './utils/directorLogic';
import {
  isInternalStaffRole,
  isValidPartnerRole,
  resolvePostAuthRoute,
} from './utils/profitSimulator';
import { AuthWizardView } from './views/AuthWizardView';
import { LandingView } from './views/LandingView';
import { DirectorCommandCenter } from './views/workspaces/DirectorCommandCenter';
import { WorkspaceRouter } from './views/workspaces/WorkspaceRouter';

function readStoredSimulation(): LockedSimulation | null {
  try {
    const raw = localStorage.getItem(LOCKED_SIMULATION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LockedSimulation;
  } catch {
    return null;
  }
}

export default function App() {
  const [sessionChecking, setSessionChecking] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [route, setRoute] = useState<AppRoute>('landing');
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [selectedRole, setSelectedRole] = useState<PartnerRole>('entrepreneur');
  const [lockedSimulation, setLockedSimulation] =
    useState<LockedSimulation | null>(() => readStoredSimulation());

  const handleAuthenticatedSession = useCallback(async (activeSession: Session) => {
    setSessionChecking(true);
    try {
      const pendingRole = localStorage.getItem(PENDING_ROLE_STORAGE_KEY);
      const { data: fetchedProfile } = await fetchUserProfile(
        activeSession.user.id
      );

      const decision = resolvePostAuthRoute(fetchedProfile, pendingRole);

      let resolvedProfile = fetchedProfile;
      if (
        decision.shouldPersistRoleUpdate &&
        fetchedProfile &&
        isValidPartnerRole(decision.roleToApply)
      ) {
        const { data: updatedProfile } = await updateProfileRole(
          activeSession.user.id,
          decision.roleToApply
        );
        if (updatedProfile) {
          resolvedProfile = updatedProfile;
        }
      }

      if (decision.shouldClearPendingRole) {
        localStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
      }

      setProfile(resolvedProfile);
      setSelectedRole(
        isValidPartnerRole(decision.roleToApply)
          ? decision.roleToApply
          : 'entrepreneur'
      );

      if (decision.destination === 'workspace' && resolvedProfile) {
        setRoute('workspace');
      } else {
        setAuthMode('complete_profile');
        setRoute('auth');
      }
    } finally {
      setSessionChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSessionChecking(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const currentSession = data.session;
        setSession(currentSession);
        if (currentSession) {
          void handleAuthenticatedSession(currentSession);
        } else {
          setSessionChecking(false);
        }
      })
      .catch(() => {
        if (mounted) setSessionChecking(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        void handleAuthenticatedSession(nextSession);
      } else {
        setProfile(null);
        setRoute((prev) => (prev === 'workspace' ? 'landing' : prev));
        setSessionChecking(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [handleAuthenticatedSession]);

  const handleOpenAuth = ({
    mode,
    role,
    lockedSimulation: nextSimulation,
  }: {
    mode: 'login' | 'signup';
    role?: PartnerRole;
    lockedSimulation?: LockedSimulation | null;
  }) => {
    // Never bounce an authenticated user back to landing or signup
    if (session && profile && profile.whatsapp !== '-') {
      setRoute('workspace');
      return;
    }

    if (role) {
      setSelectedRole(role);
    }
    if (nextSimulation !== undefined) {
      setLockedSimulation(nextSimulation);
      if (nextSimulation) {
        localStorage.setItem(
          LOCKED_SIMULATION_STORAGE_KEY,
          JSON.stringify(nextSimulation)
        );
      } else {
        localStorage.removeItem(LOCKED_SIMULATION_STORAGE_KEY);
      }
    }
    setAuthMode(mode);
    setRoute('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
    setSession(null);
    setProfile(null);
    setRoute('landing');
  };

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');
  const previewRoleParam = isLocalHost
    ? new URLSearchParams(window.location.search).get('preview_workspace')
    : null;
  const isPreviewRole =
    previewRoleParam === 'entrepreneur' ||
    previewRoleParam === 'factory' ||
    previewRoleParam === 'warehouse' ||
    previewRoleParam === 'logistics' ||
    previewRoleParam === 'legal' ||
    previewRoleParam === 'investor' ||
    previewRoleParam === 'super_admin' ||
    previewRoleParam === 'ops_dispatch' ||
    previewRoleParam === 'ops_kyb' ||
    previewRoleParam === 'ops_finance' ||
    previewRoleParam === 'ops_support' ||
    previewRoleParam === 'ops_hrd';

  const effectiveRole: UserRole | null =
    profile?.role ?? (!session && isPreviewRole ? previewRoleParam : null);

  useEffect(() => {
    if (sessionChecking || typeof window === 'undefined') return;
    const access = resolveCeoRouteAccess(
      window.location.pathname,
      effectiveRole
    );
    if (access.shouldRedirectToRoot) {
      window.history.replaceState({}, '', '/');
      if (!session && !isPreviewRole) {
        setRoute('landing');
      }
    }
  }, [sessionChecking, effectiveRole, session, isPreviewRole]);

  if (sessionChecking) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-4 px-4"
      >
        <BrandLogo showSubtitle size="md" />
        <div className="inline-flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-[#059669]" aria-hidden="true" />
          <span>Memeriksa sesi akun Anda...</span>
        </div>
      </div>
    );
  }

  // Strictly redirect non-admins away from /ceo-command immediately
  if (
    typeof window !== 'undefined' &&
    resolveCeoRouteAccess(window.location.pathname, effectiveRole)
      .shouldRedirectToRoot
  ) {
    window.history.replaceState({}, '', '/');
  }

  // Localhost-only verification hook (no public Demo Role Switcher UI rendered)
  if (!session && isPreviewRole) {
    const previewMeta: Record<
      UserRole,
      { fullName: string; brandName: string; city: string; deptTitle?: string }
    > = {
      entrepreneur: {
        fullName: 'Nadia Kusuma',
        brandName: 'Lumina Botanika ID',
        city: 'Jakarta Selatan, Indonesia',
      },
      factory: {
        fullName: 'Hendra Wijaya',
        brandName: 'CV Karya Sentosa Lab',
        city: 'Bekasi, Indonesia',
      },
      warehouse: {
        fullName: 'Raka Pratama',
        brandName: 'Hub Logistik Jababeka 01',
        city: 'Cikarang, Indonesia',
      },
      logistics: {
        fullName: 'Bagus Santoso',
        brandName: 'PT Lintas Nusantara Kargo',
        city: 'Tanjung Priok, Jakarta Utara',
      },
      legal: {
        fullName: 'Dewi Ratnasari, S.H., M.Kn.',
        brandName: 'Kantor Notaris & Konsultan HAKI Ratnasari',
        city: 'Jakarta Pusat, Indonesia',
      },
      investor: {
        fullName: 'Kevin Halim',
        brandName: 'Nusantara Growth Capital',
        city: 'Jakarta / Singapore',
      },
      super_admin: {
        fullName: 'Fakhri Arief',
        brandName: 'PT Domestiq Hub Indonesia',
        city: 'Jakarta, Indonesia',
        deptTitle: 'Direktur Utama · President Director',
      },
      ops_dispatch: {
        fullName: 'Reno Adiputra',
        brandName: 'PT Domestiq Hub Indonesia',
        city: 'Jakarta, Indonesia',
        deptTitle: 'Divisi Supply Chain & Orkestrasi Pabrik',
      },
      ops_kyb: {
        fullName: 'Nabila Kusumawardhani',
        brandName: 'PT Domestiq Hub Indonesia',
        city: 'Jakarta, Indonesia',
        deptTitle: 'Divisi Manajemen Risiko & Kurasi KYB',
      },
      ops_finance: {
        fullName: 'Bima Pratama, CPA',
        brandName: 'PT Domestiq Hub Indonesia',
        city: 'Jakarta, Indonesia',
        deptTitle: 'Divisi Keuangan, Escrow PPMSE & Pajak',
      },
      ops_support: {
        fullName: 'Nadya Maharani',
        brandName: 'PT Domestiq Hub Indonesia',
        city: 'Jakarta, Indonesia',
        deptTitle: 'Divisi Brand Success & Eskalasi SLA',
      },
      ops_hrd: {
        fullName: 'Sinta Larasati, S.Psi.',
        brandName: 'PT Domestiq Hub Indonesia',
        city: 'Jakarta, Indonesia',
        deptTitle: 'Divisi HRD & Sumber Daya Manusia Internal PT DHID',
      },
    };

    const meta = previewMeta[previewRoleParam];
    const previewIsStaff = isInternalStaffRole(previewRoleParam);
    const previewProfile: UserProfile = profile ?? {
      id: `preview-${previewRoleParam}`,
      email: `${previewRoleParam}@domestiqhub.id`,
      role: previewRoleParam,
      full_name: meta.fullName,
      brand_name: meta.brandName,
      whatsapp: '+6281234567890',
      city_country: meta.city,
      currency: 'IDR',
      kyb_status: previewIsStaff ? 'verified' : 'pending',
      ...(meta.deptTitle ? { department_title: meta.deptTitle } : {}),
      ...(previewIsStaff ? { is_staff_active: true } : {}),
    };

    if (isInternalStaffRole(previewProfile.role)) {
      return (
        <DirectorCommandCenter
          profile={previewProfile}
          onSignOut={() => {
            setProfile(null);
            window.history.replaceState({}, '', '/');
            setRoute('landing');
          }}
        />
      );
    }

    return (
      <WorkspaceRouter
        profile={previewProfile}
        lockedSimulation={lockedSimulation}
        onProfileUpdated={setProfile}
        onSignOut={() => {
          setProfile(null);
          window.history.replaceState({}, '', '/');
          setRoute('landing');
        }}
      />
    );
  }

  // Strictly render DirectorCommandCenter when authenticated profile is any of the 5 internal corporate roles
  if (session && profile && isInternalStaffRole(profile.role)) {
    return (
      <DirectorCommandCenter profile={profile} onSignOut={handleSignOut} />
    );
  }

  // Anti-bounce guard: authenticated users with complete profile always go straight to Workspace
  if (session && profile && profile.whatsapp !== '-' && route !== 'workspace') {
    return (
      <WorkspaceRouter
        profile={profile}
        lockedSimulation={lockedSimulation}
        onProfileUpdated={setProfile}
        onSignOut={handleSignOut}
      />
    );
  }

  if (route === 'workspace' && profile) {
    if (isInternalStaffRole(profile.role)) {
      return (
        <DirectorCommandCenter profile={profile} onSignOut={handleSignOut} />
      );
    }
    return (
      <WorkspaceRouter
        profile={profile}
        lockedSimulation={lockedSimulation}
        onProfileUpdated={setProfile}
        onSignOut={handleSignOut}
      />
    );
  }

  if (route === 'auth') {
    const authUserInfo = session?.user
      ? {
          id: session.user.id,
          email: session.user.email,
          fullName:
            (session.user.user_metadata?.full_name as string | undefined) ||
            (session.user.user_metadata?.name as string | undefined),
        }
      : null;

    return (
      <AuthWizardView
        initialMode={authMode}
        initialRole={selectedRole}
        lockedSimulation={lockedSimulation}
        authenticatedUser={authUserInfo}
        existingProfile={profile}
        onBackToLanding={() => {
          if (session) return;
          setRoute('landing');
        }}
        onProfileCompleted={(completedProfile) => {
          setProfile(completedProfile);
          setRoute('workspace');
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  return <LandingView onOpenAuth={handleOpenAuth} />;
}
