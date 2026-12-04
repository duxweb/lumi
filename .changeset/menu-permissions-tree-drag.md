---
"@duxweb/lumi": patch
"@duxweb/lumi-ui": patch
"@duxweb/lumi-admin": patch
"@duxweb/lumi-check": patch
---

Add what a database-backed menu needs. Tree takes `draggable` and emits `move` with `{ id, parentId, beforeId }` (bind `moved`; `onMove` in React), with before, after and inside drop zones, `droppable: false` nodes and a `tag` after the label. `{ "$can": "system.role.delete" }` checks a permission in any element's `visible` or prop value, `useAccess()` gives JavaScript pages the same check, and `lumi-check` validates it. Manifest menu entries, groups, modules and route menus accept `labels` per locale, shown before the `labelKey` translation; `link` entries open another site and `iframe` entries show one inside the shell without a route. Switching the language refetches cached data, so text the backend translates follows it.
