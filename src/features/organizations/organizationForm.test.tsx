import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OrganizationFormDialog } from './components/OrganizationFormDialog';

describe('OrganizationFormDialog', () => {
  it('has no plan field: a plan is set on the user, not the organization', () => {
    render(<OrganizationFormDialog open onOpenChange={() => undefined} isPending={false} onSubmit={() => undefined} />);
    expect(screen.queryByLabelText('Plan')).toBeNull();
    expect(screen.getByLabelText('Organization name')).toBeTruthy();
    expect(screen.getByLabelText('Slug')).toBeTruthy();
    expect(screen.getByLabelText('Owner name')).toBeTruthy();
    expect(screen.getByLabelText('Owner email')).toBeTruthy();
    expect(screen.getByLabelText('Status')).toBeTruthy();
  });

  it('still creates an organization without a plan', async () => {
    const onSubmit = vi.fn();
    render(<OrganizationFormDialog open onOpenChange={() => undefined} isPending={false} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Organization name'), 'Acme Retail');
    await userEvent.type(screen.getByLabelText('Owner name'), 'Ada Owner');
    await userEvent.type(screen.getByLabelText('Owner email'), 'ada@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Create organization' }));
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]![0]).toEqual({ name: 'Acme Retail', slug: 'acme-retail', ownerName: 'Ada Owner', ownerEmail: 'ada@example.test', status: 'PENDING' });
  });
});
