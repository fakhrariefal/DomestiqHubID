import type { LockedSimulation, UserProfile } from '../../types/dhid';
import { DirectorCommandCenter } from './DirectorCommandCenter';
import { EntrepreneurWorkspace } from './EntrepreneurWorkspace';
import { FactoryWorkspace } from './FactoryWorkspace';
import { InvestorWorkspace } from './InvestorWorkspace';
import { LegalWorkspace } from './LegalWorkspace';
import { LogisticsWorkspace } from './LogisticsWorkspace';
import { WarehouseWorkspace } from './WarehouseWorkspace';

interface WorkspaceRouterProps {
  profile: UserProfile;
  lockedSimulation: LockedSimulation | null;
  onProfileUpdated: (updated: UserProfile) => void;
  onSignOut: () => void;
}

export function WorkspaceRouter({
  profile,
  lockedSimulation,
  onProfileUpdated,
  onSignOut,
}: WorkspaceRouterProps) {
  switch (profile.role) {
    case 'entrepreneur':
      return (
        <EntrepreneurWorkspace
          profile={profile}
          lockedSimulation={lockedSimulation}
          onProfileUpdated={onProfileUpdated}
          onSignOut={onSignOut}
        />
      );
    case 'factory':
      return (
        <FactoryWorkspace
          profile={profile}
          onProfileUpdated={onProfileUpdated}
          onSignOut={onSignOut}
        />
      );
    case 'warehouse':
      return (
        <WarehouseWorkspace
          profile={profile}
          onProfileUpdated={onProfileUpdated}
          onSignOut={onSignOut}
        />
      );
    case 'logistics':
      return (
        <LogisticsWorkspace
          profile={profile}
          onProfileUpdated={onProfileUpdated}
          onSignOut={onSignOut}
        />
      );
    case 'legal':
      return (
        <LegalWorkspace
          profile={profile}
          onProfileUpdated={onProfileUpdated}
          onSignOut={onSignOut}
        />
      );
    case 'investor':
      return (
        <InvestorWorkspace
          profile={profile}
          onProfileUpdated={onProfileUpdated}
          onSignOut={onSignOut}
        />
      );
    case 'super_admin':
    case 'ops_dispatch':
    case 'ops_kyb':
    case 'ops_finance':
    case 'ops_support':
    case 'ops_hrd':
      return <DirectorCommandCenter profile={profile} onSignOut={onSignOut} />;
  }
}
