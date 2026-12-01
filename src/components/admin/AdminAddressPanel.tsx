// ============================================================================
// src/components/admin/AdminAddressPanel.tsx   (on /admin/email)
//
// "Send admin emails to": every FixtureShark admin email (daily update,
// overnight, X post notices, weekly test, new-subscriber alerts) goes to this
// address, else the admin login's address. Stored in the database
// (social_settings.notify_email), never in the public repo. Chris, 1 Dec
// 2026: the login address had been blocked by Resend since 16 Nov.
// ============================================================================

import { useEffect, useState, type FormEvent } from 'react';
import { getAdminAddress, setAdminAddress, type AdminAddress } from '../../lib/emailAdminApi';

export default function AdminAddressPanel() {
  const [addr, setAddr] = useState<AdminAddress | null>(null);
  const [value, setValue] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    getAdminAddress().then((a) => { setAddr(a); setValue(a.notify_email ?? ''); }).catch(() => setState('error'));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setState('saving');
    try {
      const a = await setAdminAddress(value);
      setAddr(a);
      setValue(a.notify_email ?? '');
      setState('saved');
    } catch {
      setState('error');
    }
  }

  const using = addr?.notify_email ?? addr?.login_email ?? null;
  return (
    <section className="space-y-2" data-testid="admin-address">
      <h2 className="font-display uppercase tracking-wide text-lg text-ink-900">Send admin emails to</h2>
      <p className="text-xs text-ink-500">
        The daily update, overnight email, X post notices, weekly test and new-subscriber alerts. Leave empty to use your login address.
      </p>
      <form onSubmit={save} className="flex flex-wrap gap-2 items-center">
        <label htmlFor="admin-address" className="sr-only">Admin email address</label>
        <input id="admin-address" type="email" value={value} onChange={(e) => { setValue(e.target.value); setState('idle'); }}
          placeholder={addr?.login_email ?? 'you@example.com'}
          className="min-w-0 flex-1 basis-64 rounded border border-chalk-300 bg-white px-3 py-2 text-ink-900" />
        <button type="submit" disabled={state === 'saving'}
          className="rounded bg-pitch-800 px-4 py-2 font-medium text-chalk-100 hover:bg-pitch-700 disabled:opacity-60">
          Save
        </button>
      </form>
      {using && <p className="text-sm text-ink-700">Admin emails go to <b>{using}</b>{addr?.notify_email ? '' : ' (your login address)'}.</p>}
      {state === 'saved' && <p role="status" className="text-sm text-ink-900">Saved.</p>}
      {state === 'error' && <p role="alert" className="text-sm text-loss-700">That didn&rsquo;t work. Check the address and try again.</p>}
    </section>
  );
}
