// The signed-in shell (SYS-009). Structure follows .rules/design/output/components/page.html:
//   skip link, app-shell > [app-sidebar (brand, menu toggle, navigation)] [app-main > app-header, main > page header + page, footer]
// Everything it shows comes from the route table (title, breadcrumbs, navigation).
import { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatches } from 'react-router';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { Badge } from '@common/components/ui/Badge.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Icon } from '@common/components/ui/Icon.jsx';
import { PageChromeContext } from '@common/components/layout/PageChrome.jsx';
import { readEnvironmentLabel } from '@common/config/env.js';
import { AccountMenu, useAccess } from '@features/iam';
import { breadcrumbsFor } from '../routes/breadcrumbs.js';
import { navigationFor } from '../routes/route-table.js';
import { StatusSlot } from './StatusSlot.jsx';

export const APP_NAME = 'MND System';

/** The current route-table entry (or a plain { title } handle) and the matched params. */
function useCurrentRoute() {
  const leaf = useMatches().at(-1);
  return { entry: leaf?.handle?.route ?? leaf?.handle ?? null, params: leaf?.params ?? {} };
}

/**
 * Page title, breadcrumbs and the action area. Keeps document.title in sync, and after each in-app navigation
 * moves focus to the new page's heading, so keyboard and screen-reader users land on the new content.
 */
function PageHeader({ titleOverride, onActionsElement }) {
  const { entry, params } = useCurrentRoute();
  const location = useLocation();
  const headingRef = useRef(null);
  // The location the shell mounted with. Comparing keys (not a "first render" flag) stays correct when
  // StrictMode re-runs effects, and never steals focus right after sign-in.
  const mountedKey = useRef(location.key);
  const title = titleOverride ?? entry?.title ?? APP_NAME;
  const crumbs = breadcrumbsFor(entry, params, titleOverride);

  useEffect(() => {
    document.title = title === APP_NAME ? APP_NAME : `${title} · ${APP_NAME}`;
  }, [title]);

  useEffect(() => {
    if (location.key !== mountedKey.current) headingRef.current?.focus();
  }, [location.key]);

  return (
    <div className="page-header">
      <div className="stack">
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumbs">
              {crumbs.map((crumb, index) => (
                <li key={`${crumb.title}-${index}`}>
                  {index === crumbs.length - 1 ? (
                    <span aria-current="page">{crumb.title}</span>
                  ) : crumb.href ? (
                    <Link to={crumb.href}>{crumb.title}</Link>
                  ) : (
                    <span>{crumb.title}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
      </div>
      <div className="page-actions" ref={onActionsElement} />
    </div>
  );
}

function MainNavigation({ open, onNavigate, onEscape, id }) {
  const { evaluate } = useAccess();
  const sections = navigationFor(evaluate);
  return (
    <nav
      id={id}
      className={`app-nav stack${open ? ' app-nav--open' : ''}`}
      aria-label="Main"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onEscape();
      }}
    >
      {sections.map(({ section, items }) => (
        <div key={section}>
          <p className="nav-heading" id={`${id}-${section}`}>{section}</p>
          <ul className="nav-list" aria-labelledby={`${id}-${section}`}>
            {items.map((item) => (
              <li key={item.path}>
                <NavLink to={item.path} end onClick={onNavigate}>
                  {item.icon && <Icon name={item.icon} />}
                  {item.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function OperationalLayout() {
  const navId = useId();
  const toggleRef = useRef(null);
  const [navOpen, setNavOpen] = useState(false);
  const [titleOverride, setTitle] = useState(null);
  const [actionsElement, setActionsElement] = useState(null);
  const chrome = useMemo(() => ({ setTitle, actionsElement }), [actionsElement]);
  const environment = readEnvironmentLabel();

  const closeNav = useCallback(() => setNavOpen(false), []);
  const escapeNav = useCallback(() => {
    if (!navOpen) return;
    setNavOpen(false);
    toggleRef.current?.focus();
  }, [navOpen]);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <div className="app-shell">
        <aside className="app-sidebar stack">
          <div className="app-sidebar-header">
            <NavLink className="brand" to="/" onClick={closeNav}>
              <span className="brand-mark" aria-hidden="true">M</span>
              <span>{APP_NAME}</span>
            </NavLink>
            <Button
              ref={toggleRef}
              className="nav-toggle"
              icon={navOpen ? 'close' : 'menu'}
              aria-expanded={navOpen}
              aria-controls={navId}
              onClick={() => setNavOpen((open) => !open)}
            >
              {navOpen ? 'Close menu' : 'Menu'}
            </Button>
          </div>
          <MainNavigation id={navId} open={navOpen} onNavigate={closeNav} onEscape={escapeNav} />
        </aside>
        <div className="app-main">
          <header className="app-header">
            {environment && <Badge tone="warning">{environment}</Badge>}
            <AccountMenu />
          </header>
          <main id="main-content" className="page-content" tabIndex={-1}>
            <PageChromeContext value={chrome}>
              <PageHeader titleOverride={titleOverride} onActionsElement={setActionsElement} />
              <Suspense fallback={<LoadingState label="Loading page…" />}>
                <Outlet />
              </Suspense>
            </PageChromeContext>
          </main>
          <footer className="inline text-small text-muted" aria-label="Application status">
            <StatusSlot />
          </footer>
        </div>
      </div>
    </>
  );
}
