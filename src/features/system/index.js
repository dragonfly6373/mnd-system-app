// Public API of the `system` feature (platform operations screens). Other features and src/app import ONLY from this file
// (as '@features/system'). Everything else in this folder is private. See .rules/RULES.md §8.
export { PlatformHome } from './components/PlatformHome.jsx';
export { systemKeys, dashboardSummaryKey } from './api/dashboard-api.js';
export { UiDefaultsPage } from './pages/UiDefaultsPage.jsx';
export { uiDefaultsKeys } from './api/ui-defaults-api.js';
export { ServiceStatusChip } from './components/ServiceStatusChip.jsx';
export { healthKey } from './api/health-api.js';
export { EventsPage } from './pages/EventsPage.jsx';
export { eventKeys } from './api/events-api.js';
