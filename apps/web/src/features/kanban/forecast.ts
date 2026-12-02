import { Opportunity, PipelineStage } from '../../types/espocrm';

export function forecastAmounts(deals: Opportunity[], stages: PipelineStage[]) {
  return deals.reduce((totals, deal) => {
    const stage = stages.find((item) => (deal.pipelineStageId && item.id === deal.pipelineStageId) || item.name === deal.stage);
    const amount = Number(deal.amount) || 0;
    if (stage?.mappedStatus === 'Closed Won') totals.closed += amount;
    if (!stage || (stage.mappedStatus !== 'Closed Won' && stage.mappedStatus !== 'Closed Lost')) {
      const probability = Number(deal.probability ?? stage?.probability ?? 0);
      totals.expected += amount * Math.min(100, Math.max(0, probability)) / 100;
    }
    return totals;
  }, { expected: 0, closed: 0 });
}
