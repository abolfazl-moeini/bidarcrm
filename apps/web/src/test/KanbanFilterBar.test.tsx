import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { KanbanFilterBar } from '../features/kanban/components/KanbanFilterBar';

const baseProps = {
  pipelines: [], selectedPipelineId: '', onSelectPipeline: vi.fn(), onlyRotten: false,
  onToggleOnlyRotten: vi.fn(), searchQuery: '', onSearchChange: vi.fn(),
};

describe('KanbanFilterBar advanced filters', () => {
  it('opens filters for tags, source, created date, deal type and no-activity records', () => {
    render(<KanbanFilterBar {...baseProps} onlyWithoutActivity={false} onToggleOnlyWithoutActivity={vi.fn()} leadSources={[{ id: 'src1', name: 'نمایشگاه', isActive: true }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'فیلتر کاریز' }));
    expect(screen.getByRole('dialog', { name: 'فیلتر کاریز' })).toBeInTheDocument();
    expect(screen.getByLabelText('برچسب')).toBeInTheDocument();
    expect(screen.getByLabelText('شیوه آشنایی')).toBeInTheDocument();
    expect(screen.getByLabelText('زمان ثبت معامله')).toBeInTheDocument();
    expect(screen.getByLabelText('نوع معاملات')).toBeInTheDocument();
    expect(screen.getByLabelText('معاملاتی که فعالیتی روی آنها نیست')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'نمایشگاه' })).toBeInTheDocument();
  });

  it('applies the no-activity filter and clears all filter categories', () => {
    const toggle = vi.fn(); const clear = vi.fn();
    render(<KanbanFilterBar {...baseProps} onlyWithoutActivity onToggleOnlyWithoutActivity={toggle} onClearFilters={clear} />);
    fireEvent.click(screen.getByRole('button', { name: 'فیلتر کاریز' }));
    fireEvent.click(screen.getByLabelText('معاملاتی که فعالیتی روی آنها نیست'));
    fireEvent.click(screen.getByRole('button', { name: 'حذف فیلتر' }));
    expect(toggle).toHaveBeenCalledOnce();
    expect(clear).toHaveBeenCalledOnce();
  });
});
