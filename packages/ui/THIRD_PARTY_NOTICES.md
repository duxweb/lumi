# Third-party notices

This package contains locally owned source files generated from the official shadcn/ui registry. shadcn/ui is Copyright (c) 2023 shadcn and licensed under the MIT License; see `LICENSES/shadcn-ui-MIT.txt`.

The generated components use the `radix-ui` package at runtime. Radix Primitives is Copyright (c) 2022 WorkOS and licensed under the MIT License; see `LICENSES/radix-primitives-MIT.txt`.

This package also contains reduced source derivatives of the public ReUI Radix components Frame, Filters, Stepper, and Timeline from the fixed revision recorded in `UPSTREAM_SOURCES.md`. ReUI is Copyright (c) 2025 Keenthemes Inc and licensed under the MIT License; see `LICENSES/reui-MIT.txt`.

The icon renderer `@hugeicons/react` is distributed with an MIT license. See `LICENSES/hugeicons-MIT.txt` (Copyright 2025 Hugeicons). Its README distinguishes the renderer from the separately licensed icon data.

The free Stroke Rounded icon data comes from `@hugeicons/core-free-icons` 4.3.3. This release contains an MIT license. Preserve the copyright and permission notice in `LICENSES/hugeicons-MIT.txt`. No Hugeicons Pro package or asset is included.

Additional runtime dependencies retain their own licenses and copyright notices: Vaul (MIT), React DayPicker (MIT), date-fns (MIT), class-variance-authority (Apache-2.0), clsx (MIT), tailwind-merge (MIT), Tailwind CSS (MIT), tw-animate-css (MIT), and OverlayScrollbars (MIT per package metadata).

The compiled CSS uses `LICENSES/tailwindcss-MIT.txt`, `LICENSES/tw-animate-css-MIT.txt` and `LICENSES/overlayscrollbars-MIT.txt`. See `license-sources.json` for supplemental upstream texts and version evidence.

See `UPSTREAM_SOURCES.md` for exact source revisions, registry items, and local modifications.

## Optional chart engine

The optional charts entry uses **VChart 2.1.2** (`@visactor/vchart`), published by VisActor under the MIT license. It is an optional peer dependency of this package. The prebuilt Admin base bundles chart code in a lazy chunk. See [upstream repository and license](https://github.com/VisActor/VChart/blob/ebf4b2086f6babbc3f16a71b4935124c61de098b/LICENSE). Its chart types, axes, and canvas tooltip handler are registered on demand; no native VChart API is exposed through Lumi's neutral contract.
