import { useId, useState } from 'react';
import { Button } from '@common/components/ui/Button.jsx';
import { Field } from '@common/components/ui/Field.jsx';
import { describeError } from '@common/components/feedback/ErrorState.jsx';
import { useDebouncedValue } from '@common/hooks/useDebouncedValue.js';
import { STORE_QUERY_MAX } from '../api/stores-api.js';
import { useStores } from '../hooks/useStores.js';
import { COPY } from '../utils/publishable-keys-copy.js';

const LOAD_MORE = Symbol('load-more');

/**
 * Searchable store picker (SR-08): an APG list-autocomplete combobox over `GET /system/stores`. Typing searches by name
 * after a short pause; the list is paged with a "Load more" option; the chosen store's ID stays visible under the field.
 * The screen is already gated on `platform.api_keys.manage`, the permission the store's lookup route requires.
 * `onSelect(store)` receives `{ id, name, kind, status }`.
 */
export function StorePicker({ selected, onSelect }) {
  const base = useId();
  const listId = `${base}-list`;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const q = useDebouncedValue(text.trim(), 300);
  const stores = useStores(q, { enabled: open });

  const items = stores.data?.pages.flatMap((page) => page.items) ?? [];
  const total = stores.data?.pages.at(-1)?.meta.total ?? 0;
  const options = stores.hasNextPage ? [...items, LOAD_MORE] : items;
  const optionId = (index) => `${base}-opt-${index}`;
  const searching = text.trim() !== q || (stores.isFetching && !stores.isFetchingNextPage && !stores.isPending);

  const choose = (store) => {
    onSelect(store);
    setText(store.name);
    setOpen(false);
    setActive(-1);
  };
  const activate = (index) => {
    const option = options[index];
    if (option === LOAD_MORE) stores.fetchNextPage();
    else if (option) choose(option);
  };
  const move = (delta) => {
    if (!open) { setOpen(true); return; }
    if (!options.length) return;
    setActive((current) => (current + delta + options.length) % options.length);
  };
  const onKeyDown = (event) => {
    switch (event.key) {
      case 'ArrowDown': event.preventDefault(); move(1); break;
      case 'ArrowUp': event.preventDefault(); move(-1); break;
      case 'Home': if (open && options.length) { event.preventDefault(); setActive(0); } break;
      case 'End': if (open && options.length) { event.preventDefault(); setActive(options.length - 1); } break;
      case 'Enter':
        if (open) {
          event.preventDefault(); // never submits a surrounding form
          if (active >= 0) activate(active);
        }
        break;
      case 'Escape': if (open) { event.preventDefault(); setOpen(false); setActive(-1); } break;
      default:
    }
  };

  let status = null;
  if (open && stores.error) status = null;
  else if (open && stores.isPending) status = COPY.picker.loading;
  else if (open && searching) status = COPY.picker.searching;
  else if (open && !items.length) status = q ? COPY.picker.noMatch(q) : COPY.picker.none;
  else if (open) status = COPY.picker.count(items.length, total);
  const problem = open && stores.error ? describeError(stores.error) : null;

  return (
    <div className="stack">
      <Field label="Store" help={COPY.picker.help} required>
        {(control) => (
          <div
            className="combobox"
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setActive(-1); } }}
          >
            <input
              {...control}
              type="text"
              role="combobox"
              className="field-control"
              aria-expanded={open && options.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
              autoComplete="off"
              spellCheck={false}
              maxLength={STORE_QUERY_MAX}
              value={text}
              onChange={(event) => { setText(event.target.value); setOpen(true); setActive(-1); }}
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
              onKeyDown={onKeyDown}
            />
            <ul id={listId} role="listbox" aria-label="Matching stores" className="listbox" hidden={!open || options.length === 0}>
              {options.map((option, index) => (
                <li
                  key={option === LOAD_MORE ? 'load-more' : option.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={option !== LOAD_MORE && selected?.id === option.id}
                  className={['option', index === active && 'option--active'].filter(Boolean).join(' ')}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => activate(index)}
                >
                  {option === LOAD_MORE ? (
                    <span>{stores.isFetchingNextPage ? COPY.picker.loadingMore : COPY.picker.loadMore}</span>
                  ) : (
                    <>
                      <span>{option.name}</span>
                      <span className="text-muted text-small">{COPY.picker.kinds[option.kind] ?? option.kind} · {option.id}</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Field>
      <p className="field-help" role="status">{status}</p>
      {problem && (
        <div className="stack">
          <p className="field-error">{problem.title}. {problem.body}</p>
          {problem.retryable && <div><Button onClick={() => stores.refetch()}>Retry</Button></div>}
        </div>
      )}
      {selected && (
        <p>
          Selected store: <strong>{selected.name}</strong> <span className="text-muted">(ID <code className="text-mono">{selected.id}</code>)</span>
        </p>
      )}
    </div>
  );
}
