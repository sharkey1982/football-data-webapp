// "Send admin emails to" on /admin/email: shows where admin emails go and
// saves a new address through the admin-only RPC.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  getAdminAddress: vi.fn(),
  setAdminAddress: vi.fn(),
}));
vi.mock('../lib/emailAdminApi', () => api);

import AdminAddressPanel from '../components/admin/AdminAddressPanel';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('AdminAddressPanel', () => {
  it('falls back to the login address, then saves a new one', async () => {
    api.getAdminAddress.mockResolvedValue({ notify_email: null, login_email: 'login@example.com' });
    api.setAdminAddress.mockResolvedValue({ notify_email: 'new@example.com', login_email: 'login@example.com' });
    render(<AdminAddressPanel />);
    expect(await screen.findByText('login@example.com')).toBeTruthy();
    expect(screen.getByText(/\(your login address\)/)).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Admin email address'), 'new@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.setAdminAddress).toHaveBeenCalledWith('new@example.com');
    expect(await screen.findByText('Saved.')).toBeTruthy();
    expect(screen.getByText('new@example.com')).toBeTruthy();
  });
});
