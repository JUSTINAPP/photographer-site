import 'server-only';
import { cache } from 'react';
import { requirePlatformAdmin } from './platform-admin';
import { billingDatabase } from './billing/server';

export const FRESNEL_BRAND_ID = 'f4e50e10-0000-4000-8000-000000000001';
export const brandWorkspace = cache(async () => {
  const { user } = await requirePlatformAdmin();
  const db = billingDatabase();
  const { error } = await db.from('workspaces').upsert({ id: FRESNEL_BRAND_ID, name: 'Fresnel Studio' }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw Error('Fresnel’s brand workspace could not be opened. Please try again.');
  return { db, user, workspace: { id: FRESNEL_BRAND_ID, name: 'Fresnel Studio' }, platformAdmin: true };
});
