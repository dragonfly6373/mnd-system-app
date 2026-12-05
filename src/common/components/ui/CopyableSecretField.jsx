import { useEffect, useRef, useState } from 'react';
import { IconButton } from './Button.jsx';
import { Tooltip } from './Tooltip.jsx';
import { VisuallyHidden } from './VisuallyHidden.jsx';
import { useNotify } from '../notifications/NotificationProvider.jsx';

const COPIED_MS = 2000;

/**
 * A secret shown in a read-only monospace input with an icon-only copy button on its right edge (SYS-025).
 * - `value` is what is displayed; `copyValue` (default `value`) is what goes to the clipboard (e.g. a grouped key).
 * - `label` names the input (aria-label); the button is named `copyLabel` (default "Copy <label>").
 * - Success: the icon turns into a check for about 2 s, a success notification is raised and a live region announces it.
 * - Failure: a warning is raised and the input text is selected so the person can copy it by hand.
 * The value is never stored here beyond the props the caller holds.
 */
export function CopyableSecretField({
  value,
  copyValue = value,
  label = 'Secret',
  copyLabel,
  copiedTitle = 'Copied',
  failedTitle = 'Could not copy',
  failedBody = 'Select the value and copy it by hand.',
}) {
  const { notify } = useNotify();
  const inputRef = useRef(null);
  const timer = useRef(null);
  const [copied, setCopied] = useState(false);
  const name = copyLabel ?? `Copy ${label.charAt(0).toLowerCase()}${label.slice(1)}`;

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyValue);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
      notify({ tone: 'success', title: copiedTitle });
    } catch {
      setCopied(false);
      notify({ tone: 'warning', title: failedTitle, body: failedBody });
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  };

  return (
    <div className="copyable-secret">
      <input
        ref={inputRef}
        type="text"
        readOnly
        className="field-control text-mono copyable-secret__input"
        value={value}
        aria-label={label}
        spellCheck={false}
        autoComplete="off"
      />
      <span className="copyable-secret__action">
        <Tooltip content={name}>
          <IconButton icon={copied ? 'check' : 'content-copy'} label={name} onClick={copy} />
        </Tooltip>
      </span>
      <VisuallyHidden role="status">{copied ? copiedTitle : ''}</VisuallyHidden>
    </div>
  );
}
