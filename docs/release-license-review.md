# Release license review

Use the [inventory](license-inventory.md) to review the exact package versions and distribution format for a release. A successful build verifies the evidence files. It does not provide a legal clearance decision.

## Reproduce the inventory

Use the repository's pinned pnpm version and an installed workspace with the frozen lockfile. These checks run locally after installation.

```sh
pnpm install --frozen-lockfile
pnpm build:packages
pnpm verify:upstream:offline
pnpm verify:assets
pnpm verify:licenses
pnpm verify:pack
```

After an intentional dependency or asset change, run `pnpm licenses:inventory` and inspect the Markdown diff before verifying. Run `pnpm verify:upstream` separately to fetch and hash the 32 pinned component sources. Use `pnpm verify:licenses --strict` to surface all remaining bundled review flags as a failing check. The package gate checks evidence coverage and inventory drift. The stricter review separately reports all bundled flags as failures, including missing npm texts with supplemental evidence.

- `docs/license-inventory.md` tracks direct production dependencies, peers, the CLI schema, CSS imports and the modules Vite actually bundled in the prebuilt Admin, including lazy chunks.
- `.lumi-pack/license-inventory.json` records the lockfile digest, five local package manifests and license hashes, installed runtime dependencies and peers by version, absent optional dependencies, component provenance and license evidence hashes. Retain this file with the release artifacts after `verify:pack`. Packing recreates this directory. Platform-specific optional packages can vary.
- `packages/admin/dist/base/THIRD_PARTY_NOTICES.json` contains the available license and notice texts, supplemental source references, package flags and the source license ledger. Copy it with the base assets and retain Lumi's own LICENSE. The package gate compares shipped notices and licenses with their local originals.
- Development tools, private demo dependencies, generated consumer installations and remote content supplied by a host are outside the runtime graph. Review them separately if distributed. Vite reports modules in output chunks. The CSS scan follows quoted imports in the source files that feed the base. The source ledger covers copied components and shared style variants. Recheck these inputs if the build changes.

## Resolve flags before distribution

1. Inspect every `check-identifier` and `missing-license-text` flag. A metadata identifier alone is distinct from a license file. The scan checks package-root LICENSE, LICENCE, COPYING and NOTICE files. A supplemental source retains its provenance and never removes the original absence flag.
2. Compare the exact version and integrity in the lockfile with the upstream package. [Supplemental sources](../packages/ui/license-sources.json) link the VisActor and OverlayScrollbars texts to the revisions identified by the corresponding npm releases' gitHead fields. Recompute SHA-256 from those immutable files and check [the hash policy](../scripts/ui-license-policy.mjs). Retain the reviewed evidence and the decision for the intended distribution.
3. Treat `project-only` and `review-version` as unresolved version matching. For react-remove-scroll-bar 2.3.8 the npm gitHead was unavailable in the public repository. The linked project license is supplemental evidence. Confirm applicability for 2.3.8. See the free icon discrepancy below.
4. Review the alternative terms for DOMPurify and JSZip where `review-expression` appears. Record the applicable choice and any notices for the product being shipped. No license option is selected automatically.
5. Keep the CLI's Apache-2.0 text and schema notice, the UI's LICENSES and source ledger, and the base notices with the corresponding distribution. Review any separately sourced artwork and manually supplied assets. The visual asset gate checks the image allowlist and dimensions, not ownership.

## Free icon evidence reviewed on 2026-12-12

The [npm record for @hugeicons/core-free-icons 4.3.0](https://registry.npmjs.org/@hugeicons%2fcore-free-icons/4.3.0) declares MIT. Its integrity matches the frozen lockfile. The installed README says “All rights reserved” under License and the package omits a standalone license file. The README SHA-256 is `9927f1a355f2289ed44e8df9b0a5c0926a25b623129e47d7e0cf1d241782929e`. The renderer is licensed separately.

The [official Free Icons section](https://hugeicons.com/license-agreement) explicitly names this free package and describes commercial use and redistribution under MIT with the copyright and permission notice retained. The [upstream component README](https://github.com/hugeicons/hugeicons/blob/880ed49546d87c06fd1ef854a73776c1df7397df/packages/core-free-icons/README.md#license) and [license](https://github.com/hugeicons/hugeicons/blob/880ed49546d87c06fd1ef854a73776c1df7397df/packages/core-free-icons/LICENSE.md) at upstream version 4.3.3 corroborate this. The license file is byte-identical to the [checked-in MIT text](../packages/ui/LICENSES/hugeicons-MIT.txt). This later upstream revision is not the installed 4.3.0 archive. Keep the version discrepancy visible and confirm the exact distribution evidence before commercial release.
