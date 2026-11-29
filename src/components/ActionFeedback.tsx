'use client';

import { LoaderCircle } from 'lucide-react';
import Link, { useLinkStatus } from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

function SlowActionFeedback({ busy }: { busy?: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) { setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 1200);
    return () => clearTimeout(timer);
  }, [busy]);
  return busy && slow ? createPortal(<div className="action-progress-overlay" role="status" aria-live="polite"><span><ActionSpinner />Please wait…</span></div>, document.body) : null;
}

export function ActionSpinner() {
  return <LoaderCircle className="account-spinner action-spinner" size={16} aria-hidden="true" />;
}

export function ActionButton({ busy, children, disabled, ...props }: ComponentProps<'button'> & { busy?: boolean }) {
  return <><button {...props} disabled={disabled || busy} aria-busy={busy}>
    {busy && <ActionSpinner />}{children}
  </button><SlowActionFeedback busy={busy} /></>;
}

export function SubmitButton({ children, ...props }: ComponentProps<'button'>) {
  const { pending, data } = useFormStatus();
  const busy = pending && (data?.get('intent') ?? '') === (props.name === 'intent' ? props.value : '');
  return <ActionButton {...props} disabled={props.disabled || pending} busy={busy}>{children}</ActionButton>;
}

function LinkSpinner() {
  const { pending } = useLinkStatus();
  return pending ? <span className="action-link-spinner" role="status" aria-label="Loading page"><ActionSpinner /></span> : null;
}

export function ActionLink({ children, ...props }: ComponentProps<typeof Link> & { children?: ReactNode }) {
  return <Link {...props}>{children}<LinkSpinner /></Link>;
}
