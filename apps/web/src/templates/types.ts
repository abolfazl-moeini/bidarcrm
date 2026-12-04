import React from 'react';

export interface ShellTemplateProps {
  children?: React.ReactNode;
  currentPath?: string;
  onNavigate?: (path: string) => void;
  onNewDeal?: () => void;
  onNewContact?: () => void;
  onNewAccount?: () => void;
  onNewCareCard?: () => void;
  onSearch?: (query: string) => void;
  onShowTour?: () => void;
  className?: string;
}
