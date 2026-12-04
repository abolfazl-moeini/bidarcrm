import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Plan 3 — kanban progressive disclosure: chips + advanced drawer (RED first).
describe('Kanban filter chips + advanced drawer', () => {
  it('renders active filter chips with per-chip clear', async () => {
    const { KanbanFilterChips } = await import('../features/kanban/components/KanbanFilterChips');
    const onClearRotten = vi.fn();
    const onOpenAdvanced = vi.fn();
    render(
      <KanbanFilterChips
        chips={[{ id: 'rotten', label: 'فقط فاسد', onClear: onClearRotten }]}
        savedActive={false}
        onClearSaved={() => {}}
        onOpenAdvanced={onOpenAdvanced}
      />,
    );
    expect(screen.getByText('فقط فاسد')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /حذف فیلتر فقط فاسد/ }));
    expect(onClearRotten).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /فیلتر پیشرفته/ }));
    expect(onOpenAdvanced).toHaveBeenCalledTimes(1);
  });

  it('opens the builder in a side drawer and closes on Escape', async () => {
    const { KanbanAdvancedFilterDrawer } = await import(
      '../features/kanban/components/KanbanAdvancedFilterDrawer'
    );
    const onClose = vi.fn();
    render(
      <KanbanAdvancedFilterDrawer open onClose={onClose}>
        <div>سازنده فیلتر</div>
      </KanbanAdvancedFilterDrawer>,
    );
    expect(screen.getByRole('dialog', { name: 'فیلتر پیشرفته' })).toBeInTheDocument();
    expect(screen.getByText('سازنده فیلتر')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not render the drawer when closed', async () => {
    const { KanbanAdvancedFilterDrawer } = await import(
      '../features/kanban/components/KanbanAdvancedFilterDrawer'
    );
    render(
      <KanbanAdvancedFilterDrawer open={false} onClose={() => {}}>
        <div>سازنده فیلتر</div>
      </KanbanAdvancedFilterDrawer>,
    );
    expect(screen.queryByRole('dialog', { name: 'فیلتر پیشرفته' })).toBeNull();
  });
});
