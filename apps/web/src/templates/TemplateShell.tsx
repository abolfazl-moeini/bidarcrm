import React from 'react';
import { useUiMode } from '../lib/ui-mode';
import { ClassicShell } from './classic/ClassicShell';
import { ModernShell } from './modern/ModernShell';
import { ShellTemplateProps } from './types';

/**
 * Decoupled Template Resolver: renders either the completely independent
 * Classic (Didar) shell or the Modern (Bidar) shell based on UiMode.
 */
export const TemplateShell: React.FC<ShellTemplateProps> = (props) => {
  const { mode } = useUiMode();
  if (mode === 'classic') {
    return <ClassicShell {...props} />;
  }
  return <ModernShell {...props} />;
};

export default TemplateShell;
