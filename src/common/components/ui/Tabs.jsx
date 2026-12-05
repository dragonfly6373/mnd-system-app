import { useId, useRef, useState } from 'react';
import { NavLink } from 'react-router';

/**
 * Navigation tabs: each tab is a link to its own route; the current one gets aria-current (NavLink).
 * `items`: [{ to, label, end? }]. Use when tabs change the URL (e.g. order Summary / Changes / Returns).
 */
export function LinkTabs({ label, items }) {
  return (
    <nav aria-label={label}>
      <ul className="tabs">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end ?? true}>{item.label}</NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * In-page tabs, WAI-ARIA APG "Tabs with automatic activation": Left/Right move and select (wrapping), Home/End jump,
 * only the selected tab is in the Tab sequence, and its panel follows in the Tab order.
 * `tabs`: [{ id, label, panel, disabled? }]. Controlled with `selected` + `onSelect(id)`, or `defaultSelected`.
 * Panels stay mounted (hidden) so their state survives switching.
 * `orientation="vertical"` makes a left column of tabs (aria-orientation): Up/Down replace Left/Right, Home/End stay.
 */
export function Tabs({ label, tabs, selected, defaultSelected, onSelect, orientation = 'horizontal' }) {
  const vertical = orientation === 'vertical';
  const baseId = useId();
  const [inner, setInner] = useState(defaultSelected ?? tabs.find((t) => !t.disabled)?.id);
  const current = selected ?? inner;
  const buttons = useRef(new Map());

  const choose = (id, focus) => {
    if (selected === undefined) setInner(id);
    onSelect?.(id);
    if (focus) buttons.current.get(id)?.focus();
  };

  const onKeyDown = (event) => {
    const enabled = tabs.filter((t) => !t.disabled);
    const index = enabled.findIndex((t) => t.id === current);
    const target = {
      [vertical ? 'ArrowDown' : 'ArrowRight']: enabled[(index + 1) % enabled.length],
      [vertical ? 'ArrowUp' : 'ArrowLeft']: enabled[(index - 1 + enabled.length) % enabled.length],
      Home: enabled[0],
      End: enabled[enabled.length - 1],
    }[event.key];
    if (!target) return;
    event.preventDefault();
    choose(target.id, true);
  };

  return (
    <div className={vertical ? 'tabs-layout' : 'stack'}>
      <div role="tablist" aria-label={label} aria-orientation={orientation} className={vertical ? 'tabs tabs--vertical' : 'tabs'} onKeyDown={onKeyDown}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            ref={(el) => (el ? buttons.current.set(tab.id, el) : buttons.current.delete(tab.id))}
            type="button"
            role="tab"
            id={`${baseId}-tab-${tab.id}`}
            aria-selected={tab.id === current}
            aria-controls={`${baseId}-panel-${tab.id}`}
            tabIndex={tab.id === current ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => choose(tab.id, false)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          className={vertical ? 'tabs-layout__panel' : undefined}
          hidden={tab.id !== current}
          tabIndex={0}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
