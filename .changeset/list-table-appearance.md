---
"@duxweb/lumi-ui": patch
"@duxweb/lumi-admin": patch
"@duxweb/lumi": patch
"@duxweb/lumi-check": patch
---

Add independent `striped`, `columnDividers` and `headerBold` options to ListPage, DataGrid and Table for alternating row backgrounds, vertical column separators and bold headers. All three default to `false`, preserving existing tables.

Add `hoverHighlight` to ListPage, DataGrid and Table for high-contrast data row hover in light and dark modes. It defaults to `false`, preserving normal hover without changing headers or footers.

Allow a ListPage Spec to omit its title and state path. Keep panel filter labels, icons and counts together in narrow toolbars.

Add column emphasis, default alignment, number and percentage formatting, and optional page and grand totals to Table, DataGrid and ListPage. Summarize decimal values before rounding and allow ListPage Specs to load matching totals through the existing table aggregate request.
