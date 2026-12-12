# Third-party notices

This package contains locally owned source files generated from the official shadcn/ui registry. shadcn/ui is Copyright (c) 2023 shadcn and licensed under the MIT License; see `LICENSES/shadcn-ui-MIT.txt`.

The generated components use the `radix-ui` package at runtime. Radix Primitives is Copyright (c) 2022 WorkOS and licensed under the MIT License; see `LICENSES/radix-primitives-MIT.txt`.

This package also contains reduced source derivatives of the public ReUI Radix components Frame, Filters, Stepper, and Timeline from the fixed revision recorded in `UPSTREAM_SOURCES.md`. ReUI is Copyright (c) 2025 Keenthemes Inc and licensed under the MIT License; see `LICENSES/reui-MIT.txt`.

The icon renderer `@hugeicons/react` is distributed with an MIT license. See `LICENSES/hugeicons-MIT.txt` (Copyright 2025 Hugeicons). Its README distinguishes the renderer from the separately licensed icon data.

The free Stroke Rounded icon data comes from `@hugeicons/core-free-icons` 4.3.0. Its package manifest specifies MIT, its README says "All rights reserved", and its installed package contains no standalone license text. The [official Free Icons section](https://hugeicons.com/license-agreement) names that package and describes commercial use and redistribution under MIT. The [upstream free icon license](https://github.com/hugeicons/hugeicons/blob/880ed49546d87c06fd1ef854a73776c1df7397df/packages/core-free-icons/LICENSE.md) matches `LICENSES/hugeicons-MIT.txt`. Keep this notice and review the older package discrepancy before distribution. No Hugeicons Pro package or asset is included.

Additional runtime dependencies retain their own licenses and copyright notices: Vaul (MIT), React DayPicker (MIT), date-fns (MIT), class-variance-authority (Apache-2.0), clsx (MIT), tailwind-merge (MIT), Tailwind CSS (MIT), tw-animate-css (MIT), and OverlayScrollbars (MIT per package metadata).

The compiled CSS uses `LICENSES/tailwindcss-MIT.txt`, `LICENSES/tw-animate-css-MIT.txt` and `LICENSES/overlayscrollbars-MIT.txt`. See `license-sources.json` for supplemental upstream texts and version evidence. The `project-only` label identifies evidence from a different revision.

See `UPSTREAM_SOURCES.md` for exact source revisions, registry items, and local modifications.

## Optional chart engine

The optional charts entry uses **VChart 2.1.2** (`@visactor/vchart`), published by VisActor under the MIT license. It is an optional peer dependency of this package. The prebuilt Admin base bundles chart code in a lazy chunk. See [upstream repository and license](https://github.com/VisActor/VChart/tree/v2.1.2). Its chart types, axes, and canvas tooltip handler are registered on demand; no native VChart API is exposed through Lumi's neutral contract.
