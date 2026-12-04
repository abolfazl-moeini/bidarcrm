/**
 * BidarCRM - AppShell Entrypoint
 *
 * Delegates rendering to the decoupled TemplateShell (ClassicShell vs ModernShell)
 * while preserving the public AppShell component & prop contract.
 */

import React from 'react';
import { TemplateShell } from '../../templates/TemplateShell';
import type { ShellTemplateProps } from '../../templates/types';

export type AppShellProps = ShellTemplateProps;

export const AppShell: React.FC<AppShellProps> = (props) => {
  return <TemplateShell {...props} />;
};

export default AppShell;
