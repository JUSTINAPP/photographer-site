'use client';

import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type Props = Omit<ComponentProps<'input'>, 'type'>;

export default function PasswordInput(props: Props) {
  const [visible, setVisible] = useState(false);
  return <div className="password-field">
    <input {...props} type={visible ? 'text' : 'password'} />
    <button type="button" className="password-visibility" aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible} aria-controls={props.id} disabled={props.disabled}
      onClick={() => setVisible(value => !value)}>
      {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
    </button>
  </div>;
}
