import { CheckIcon, ClipboardDocumentIcon } from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';

import { pageName, sizeBucket, track } from '@/lib/analytics';

type Props = {
  value: string;
  label?: string;
  className?: string;
};

export async function copyText(text: string) {
  track('copy', { page: pageName(), size: sizeBucket(text.length) });
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts / older browsers.
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const done = document.execCommand('copy');
    el.remove();
    return done;
  }
}

export function CopyButton({ value, label = 'Copy', className }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <button
      type="button"
      className={`btn ${copied ? 'border-neon-lime text-neon-lime' : ''} ${
        className ?? ''
      }`}
      disabled={!value}
      aria-label={label ? undefined : 'Copy'}
      onClick={async () => setCopied(await copyText(value))}
      aria-live="polite"
    >
      {copied ? (
        <CheckIcon className="size-4" aria-hidden="true" />
      ) : (
        <ClipboardDocumentIcon className="size-4" aria-hidden="true" />
      )}
      {copied ? 'Copied' : label}
    </button>
  );
}
