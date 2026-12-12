# Release license review

The [inventory](license-inventory.md) covers the frozen Lumi workspace and the prebuilt Admin assets, including lazy chunks. It records the selected license options and the evidence behind each decision. Verification checks the specified inputs. It does not establish legal clearance for a particular distribution.

## Reproduce the review

Use the pnpm version declared in the workspace. The checks after installation run locally unless an online check is requested.

```sh
pnpm install --frozen-lockfile
pnpm build:packages
pnpm verify:upstream:offline
pnpm verify:assets
pnpm verify:licenses --strict
pnpm verify:pack
```

After intentionally changing a dependency or asset, review the evidence before updating [the version records](../config/lumi-license-evidence.json). Rebuild and run `pnpm licenses:inventory` to regenerate the summary. Inspect its diff. The package gate runs the strict check and verifies that the archives contain the expected texts. Unresolved flags, altered texts and stale evidence stop packaging. Updating the summary alone cannot resolve a flag.

Run `pnpm verify:license-sources` with network access and `tar` to replay all 18 current and historical archive checks. It fetches npm metadata and archives, verifies SHA-512 integrity and package manifests, checks pinned upstream files and the maintainer response, and compares the two scroll-bar releases. It does not execute downloaded code. Use `pnpm verify:upstream` separately to compare the 32 pinned UI sources. Retain the results with the release record.

## Evidence reviewed on 2026-12-12

The 16 current decisions refer to these exact inputs. Keep original notices, including alternative license texts, with each copy. The [MIT license](https://opensource.org/license/mit) calls for retaining the copyright and permission notice.

| Package | Evidence and selected option |
| --- | --- |
| [@hugeicons/core-free-icons 4.3.3](https://registry.npmjs.org/@hugeicons%2fcore-free-icons/4.3.3) | The npm archive includes MIT in `LICENSE.md`. Its SHA-256 matches the [upstream free icon license](https://github.com/hugeicons/hugeicons/blob/880ed49546d87c06fd1ef854a73776c1df7397df/packages/core-free-icons/LICENSE.md) and the [checked-in notice](../packages/ui/LICENSES/hugeicons-MIT.txt). The [official Free Icons section](https://hugeicons.com/license-agreement) names the free package. The React renderer has its own notice. |
| [react-remove-scroll-bar 2.3.9](https://registry.npmjs.org/react-remove-scroll-bar/2.3.9) | The archive includes its [MIT text](https://github.com/theKashey/react-remove-scroll-bar/blob/40feef13e0eb9df430e0e425c5664de93dc2750b/LICENSE). The frozen Admin build uses this version. Recheck transitive resolutions for independent consumer installations. |
| [JSZip 3.10.2](https://github.com/Stuk/jszip/blob/v3.10.2/LICENSE.markdown) | MIT selected from the two upstream options. Preserve the original copyright and license text. |
| [DOMPurify 3.4.17](https://github.com/cure53/DOMPurify/blob/3.4.17/package.json) | Apache-2.0 selected from the two upstream options. The base bundles and minifies this JavaScript. Retain the [license](https://www.apache.org/licenses/LICENSE-2.0), relevant attribution and any applicable upstream NOTICE. Identify modified files. The archive contains no separate NOTICE. |
| VisActor and OverlayScrollbars, 12 packages | Each archive declares MIT. The [supplemental ledger](../packages/ui/license-sources.json) maps each package to the license at its npm-reported source commit. The original missing-text observations remain visible. |

For VRender 1.1.3 and VUtil 1.0.23, the online check also verifies the tagged source commits and package manifests. For [VChart 2.1.2](https://registry.npmjs.org/@visactor%2fvchart/2.1.2) and [vutils-extension 2.1.2](https://registry.npmjs.org/@visactor%2fvutils-extension/2.1.2), the npm archives identify the release and declare MIT. Their shared npm Git commit still has earlier manifest versions. The [repository license](https://github.com/VisActor/VChart/blob/ebf4b2086f6babbc3f16a71b4935124c61de098b/LICENSE) comes from that exact commit. No matching release tag is assumed.

## Earlier 0.1.8 assets

The earlier source baseline is `9b6512d613a2eb86a3a6a16ea0e8ca31163160e9`. Its lockfile SHA-256 is `0c9d4a801517b803b62eb3532c3f651dc1aabf7aa4e9780e1395f8dd9bf66d42` and its Admin notice SHA-256 is `4158f428afaf69b54748ad61bc7c1c763406c5d5575941e174308dd09d38fb30`. Preserve the original notices with those assets. Do not relabel a rebuilt candidate as a published release or attach a different build's review.

- [Free icons 4.3.0](https://registry.npmjs.org/@hugeicons%2fcore-free-icons/4.3.0) remains open. Its metadata says MIT, the README says “All rights reserved” and the archive lacks a standalone license. The README SHA-256 is `9927f1a355f2289ed44e8df9b0a5c0926a25b623129e47d7e0cf1d241782929e`. Obtain confirmation for that release if continuing to distribute the old bundle. The 4.3.3 upgrade retains the export index but changes 12 SVG definitions. All 12 occur in the older base, including TrendingUpIcon in the main entry and 11 in lazy chunks. Replace the complete asset set together.
- For [react-remove-scroll-bar 2.3.8](https://registry.npmjs.org/react-remove-scroll-bar/2.3.8), the [repository owner confirmed](https://github.com/theKashey/react-remove-scroll-bar/issues/98#issuecomment-7572704424) the applicability of the 2.3.9 text. The original Git revision was unavailable. All 25 distributed runtime, declaration and constants files compared byte-for-byte match 2.3.9.

## Pages site and browser demo

The [Pages workflow](../.github/workflows/pages.yml) builds the website and the browser demo independently of the npm release. The website footer links to both license files. The demo HTML also declares its own license link. Reproduce the deployed subpath locally with the same base for both commands.

```sh
LUMI_SITE_BASE=/lumi/ pnpm -F @duxweb/lumi-site build
LUMI_SITE_BASE=/lumi/ pnpm -F @duxweb/lumi-site verify:notices
```

Keep `THIRD_PARTY_NOTICES.txt`, `THIRD_PARTY_NOTICES.json` and `LICENSE_REVIEW.json` in both `apps/site/dist/` and `apps/site/dist/demo/`. Each inventory starts with the modules in its own Vite client chunks. The check adds the precompiled CSS inputs, Astro island code and Vite preload helpers detected in the output, Lumi's MIT text and the shared UI source license ledger. It verifies the selected options, copied texts and links. Prerender-only dependencies and build tools that contribute no browser code are outside this scope.

## Distribution checklist

- Keep Lumi's LICENSE, `packages/admin/dist/base/THIRD_PARTY_NOTICES.json` and `packages/admin/dist/base/LICENSE_REVIEW.json` with the prebuilt Admin. The review binds the original observations to the notice and lockfile digests. The package gate compares both JSON files with the packed copies.
- Retain `.lumi-pack/license-inventory.json` and `.lumi-pack/LICENSE_REVIEW.json` with the release record after `verify:pack`. Packing recreates this directory. The inventory covers local package manifests and license hashes, installed runtime dependencies and peers, absent optional dependencies, component provenance, compiled CSS inputs and CLI schema evidence. Platform-specific optional packages can vary.
- Retain the CLI's Apache-2.0 schema text and notice, UI LICENSES and source ledger in their packages. The visual asset check covers allowed paths and dimensions. Review ownership of independently supplied artwork.
- Review development tools, demos, consumer installations, host-supplied content and any additional assets separately when distributed. Recheck inputs if Vite chunk tracking or CSS import handling changes.
