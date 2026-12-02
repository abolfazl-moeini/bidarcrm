/**
 * BidarCRM - KanbanBoard Component
 *
 * Horizontal responsive scrollable board container housing stage columns and
 * orchestrating deal drag-and-drop operations across the pipeline.
 */

import React from 'react';
import { PipelineStage, Opportunity } from '../../../types/espocrm';
import { KanbanColumn } from './KanbanColumn';

export interface KanbanBoardProps {
  stages: PipelineStage[];
  deals: Opportunity[];
  onMoveDeal: (dealId: string, targetStageId: string, targetStageName: string) => void;
  onSelectDeal?: (dealId: string) => void;
  onCreateActivity?: (deal: Opportunity) => void;
  onQuickAddDeal?: (stageId: string, stageName: string) => void;
  onRequestPipelineTransfer?: (dealId: string) => void;
  canViewAmount?: (deal: Opportunity) => boolean;
  showAggregateAmounts?: boolean;
  className?: string;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  stages,
  deals,
  onMoveDeal,
  onSelectDeal,
  onCreateActivity,
  onQuickAddDeal,
  onRequestPipelineTransfer,
  canViewAmount,
  showAggregateAmounts,
  className = '',
}) => {
  return (
    <div
      className={`bidar-kanban-board flex gap-4 sm:gap-5 overflow-x-auto pb-6 items-start select-none ${className}`}
      dir="rtl"
    >
      {stages.map((stage) => (
        <KanbanColumn
          key={stage.id}
          stage={stage}
          deals={deals}
          onDropDeal={onMoveDeal}
          onSelectDeal={onSelectDeal}
          onCreateActivity={onCreateActivity}
          onQuickAddDeal={onQuickAddDeal}
          canViewAmount={canViewAmount}
          showAggregateAmounts={showAggregateAmounts}
        />
      ))}
      {onRequestPipelineTransfer && <div
        data-testid="pipeline-transfer-dropzone"
        onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }}
        onDrop={(event) => {
          event.preventDefault();
          const dealId = event.dataTransfer.getData('application/x-bidar-deal') || event.dataTransfer.getData('text/plain');
          if (deals.some((deal) => deal.id === dealId)) onRequestPipelineTransfer(dealId);
        }}
        className="w-72 min-h-44 flex-shrink-0 rounded-2xl border-2 border-dashed border-emerald-400/60 bg-emerald-50/50 p-5 text-center text-sm font-medium text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300"
      >
        معامله را اینجا رها کنید تا به کاریز دیگر منتقل شود
        <span className="mt-2 block text-xs font-normal text-slate-500">سپس مرحلهٔ مقصد را انتخاب کنید</span>
      </div>}
    </div>
  );
};

export default KanbanBoard;
