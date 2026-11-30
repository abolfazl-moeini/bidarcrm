<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Hooks\Note;

use Espo\Modules\BidarSales\Hooks\Common\UpdateOpportunityActivity as BaseUpdateOpportunityActivity;

/**
 * §1 — entity-scoped registration so Espo's hook discovery fires activity
 * tracking when a Note linked to an Opportunity is saved. All logic lives in
 * the shared base class; this subclass only places it under the Note scope.
 */
class UpdateOpportunityActivity extends BaseUpdateOpportunityActivity
{
}
