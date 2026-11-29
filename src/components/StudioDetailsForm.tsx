'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ActionButton } from './ActionFeedback';
import { saveStudioDetails } from '@/app/studio/settings/actions';

export default function StudioDetailsForm({ id, name, website }: { id: string; name: string; website: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState('');
  return <form id="studio" className="studio-panel studio-setting-form" onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage('');
    startTransition(async () => {
      try {
        const result = await saveStudioDetails(id, form);
        setMessage(result.error || 'Studio saved.');
        if (!result.error) router.refresh();
      } catch { setMessage('Could not save your studio. Please try again.'); }
    });
  }}>
    <h2>Studio</h2>
    <label>Portfolio name<input name="name" required maxLength={100} defaultValue={name} /></label>
    <label>Current website<input name="currentWebsite" type="url" defaultValue={website} placeholder="https://yourportfolio.com" /></label>
    <ActionButton type="submit" className="primary-button" busy={pending}>{pending ? 'Saving studio…' : 'Save studio'}</ActionButton>
    {message && <p role="status" aria-live="polite">{message}</p>}
  </form>;
}
