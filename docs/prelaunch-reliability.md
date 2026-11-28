# Reliability and player coverage follow-up

Base: production `d2979481dd04a465672a2e57fe635ce02f5a842c`; branch `feat/prelaunch-reliability`.

## The eight failures

The eight preexisting failures were stale test expectations or incomplete test environments, not eight independently established product defects:

| Area | Cause and correction |
| --- | --- |
| Analysis route | VM omitted browser/server globals and mapped new imports to unrelated modules. Resolve actual relative modules, provide web globals, retain file/conversation/signal checks. |
| Match dates | Test expected chronological order while the shipped daily list explicitly prioritizes live matches. Retain Riyadh-day filtering and assert live-first then kickoff order. |
| Video identity | Test accepted an unknown channel ID based on a copied display name. Require the verified official ID; keep rejection for impersonating titles. |
| Search fallback | Test assumed the first network request was DuckDuckGo, ignoring official-feed discovery. Check DuckDuckGo is attempted before YouTube search and never accepts an unverified publisher. |
| Recap rendering | Test replaced every relative dependency with the summary helper, making ChatVideoCard undefined; its CSS assertion also rejected the nested play icon. Render real modules and retain narrative-before-video and no-score-grid checks. |
| Two summary prompt checks | Tests matched removed wording and a hardcoded example video. Test current verified-source/schema/order rules; assert no fixed sample URL can become an unrelated fallback. |
| Training library | Test required exactly 12 entries after expansion to 22. Preserve minimum coverage, unique IDs, category coverage, and ensure each lesson remains discoverable. Existing full-scene validation checks every entry. |

An additional real product defect was found: MatchHighlightCard ignored `order="video-first"`. It now places verified daily video before the written recap while specific-match/default recaps remain narrative-first. Unverified video URLs never render media.

## Qualified identities missing from ESPN

- Bare Javi Guerra remains ambiguous. A Valencia-qualified request can verify the live official page https://www.valenciacf.com/javi-guerra using exact heading and birth-date corroboration.
- Bare Mohammed Noor remains ambiguous. Explicit Saudi/Al-Ittihad/retired qualification or full name can verify https://saudipedia.com/en/mohammed-noor using exact heading and former Saudi football-player wording.
- These adapters return `identified`, not `found`: an identity-only state with source and stable URL identifier. They expose no stats or photo. The Noor state is retired and hides current-season controls. Model-supplied numbers/photos are suppressed in both identity-only cards.
- No figures from the Valencia page are assigned to a season or competition that the source does not establish. No career totals are fabricated for Noor.
- Discovery URLs are allowlisted and credentials are not used. Fetches reject redirects, cap content at 2 MB, and time out at 12 seconds. Streaming may stop after identity is established; slow footers need not hold the result open. Failure returns unavailable, never a hardcoded successful profile.

## Validation

2026-11-28: all 183 tests (`.cjs` and `.mjs`) pass (baseline `.cjs`: 160/168), including strict publisher rejection, real recap rendering/order, official-page mismatch rejection and partial-stream identity completion. `git diff --check` passes. Live local adapter checks returned identity-only results for qualified Guerra and Noor. TypeScript remains at 134 baseline diagnostics with zero new unique diagnostics.

Known limits: identity verification is not full career-statistics coverage; bare names still need disambiguation. Real iPhone background recovery and authenticated cross-account job tests remain unexecuted. This work does not establish overall launch readiness. No production merge is included in this iteration.

## Preview checks

Initial application commit `d0cd8bb75145f0d2eddc7d24a4ff0894a3aac302`, deployment `dpl_2DFkkKwSmsKNWAa9npSNBdnaCSw4`, READY. Public audit: 23 requests, 16 scoped-statistics results, three identity-only results (qualified Guerra and two qualified Noor spellings), four expected bare-name ambiguity/missing results, zero structural violations. See the audit JSON; this is not full biography/numeric accuracy coverage.

Chrome UI test: submitting “محمد نور لاعب الاتحاد المعتزل” showed exactly the identity-only card sourced to Saudipedia, retired label, no current-season controls, and a completed streamed biography (~15 seconds in that sample). It exposed inappropriate active-player follow-up suggestions, now replaced by career/trophies/matches questions for qualified retired profiles and retired status tags. Automatic image search is also suppressed when a player card already owns media verification. The final UI changes were rechecked in Chrome on application commit `9b75f59ed597946b5307ea6c5b9b3128f1577343`: exactly one identity-only card, zero profile images or season controls, and zero current-season suggestions. Three career-focused suggestions appeared after a completed response (~21 seconds in that sample).

Final tested preview: https://aifball-cfo7wrxh7-ai-fball.vercel.app/ (deployment `dpl_AoWMGpmkLYYFSdm61iykHazXsu5E`, READY). Repeated public audit retained all 23 results: 16 scoped-statistics, three identity-only, four expected bare-name gaps; zero structural violations. The final follow-up commit changes documentation/results only.

## Repair pass — 29 November 2026 (Riyadh)

The earlier 134-diagnostic baseline above is historical. The new repair pass fixes the missing declared dependencies, Immer imports, nullable select callbacks, Arabic application-info typing, image preview props, news filtering types, duplicated Arabic aliases (preserving effective last values), and invalid recap props. TypeScript checking is now required during Next builds; it is no longer suppressed. Remote-link upload in the legacy uploader was a TODO and now fails explicitly instead of hanging or fabricating upload metadata. Local upload remains the supported path.

A literal Dify credential existed in shared config imported by client code. It has been removed; the legacy server client now reads only `DIFY_API_KEY` from the server environment and imports `server-only`. No credential value is recorded here. Removing source exposure does not revoke the old key or erase Git/deployment history: provider-side rotation is still required. A regression test checks tracked application source for Dify credential literals, and compiled browser assets are scanned separately.

Chat exceptions now return a generic Arabic failure and log a fixed code rather than raw upstream exception content. Saved background-job handles validate UUID/session identifiers and account ownership before polling. Results from an old account are ignored, switching accounts aborts polling, and one completed job cannot delete a different saved job handle. This is a client isolation defense; server ownership checks remain authoritative. Legacy ownerless handles are not resumed. Real signed-in backend completion and real iPhone background behavior are still untested.

The dependency audit also identified security advisories in Next 14.2.35. Upgrade target is Next 15.5.29, retaining React 18 compatibility and adapting the job route's asynchronous params. Official patch reference: https://github.com/vercel/next.js/security/advisories/GHSA-pc58-hwjq-p385 (published 3 November 2026; fixed 15.5.29 / 16.4.5). Advisory conditions vary; installed-version exposure is not proof that each exploit applies to this deployment. The exact package audit and deployed checks will be recorded after verification.

Local final validation: 187/187 tests pass; `npm run typecheck` exits 0; Next 15.5.29 production build completes with checking enabled. The local build uses a nonworking public Clerk placeholder solely to permit prerendering; it is not an authentication test. `npm audit --omit=dev` reports 0 vulnerabilities at this check, after updating Streamdown/UUID and resolving KaTeX/PostCSS transitives. This is dependency-database coverage, not proof that the application has no vulnerabilities. All 67 generated browser JS assets contain zero matches for the Dify credential pattern.

A committed npm lockfile and GitHub workflow run deterministic install, type checks, all tests, a high/critical production-dependency audit gate, and a production build. ESLint is still not a build gate; the existing independent lint configuration was not repaired in this pass. No production merge or credential rotation has been performed in this iteration.

Deployment parity follow-up: Vercel previously selected pnpm from the old tracked lockfile, exposing an undeclared tailwind-merge import that npm hoisting had masked. Declare tailwind-merge 2.6.0 (Tailwind 3 compatible) and server-only explicitly; remove the obsolete pnpm lockfile from Git; configure Vercel to use npm ci/npm run build. Remove tracked .env.local from Git while retaining local ignored configuration; deployments must use platform environment variables. Its values are not reproduced. Any previously committed credentials still require provider-side review/rotation. The first GitHub CI run passed; the first Vercel attempt correctly failed the now-enabled type gate rather than deploying invalid code.

Live check on 17756dd: Vercel READY, GitHub CI success, root 200. A fresh 23-request API audit again found 16 scoped-statistics results, three identity-only results and four ambiguity/missing cases with zero structural violations. Chrome completed one real Noor streamed response in 16 seconds and retained the conversation after reload and reopening history. Narrative claims were not independently reverified.

That history test exposed a short flash of generated profile controls before source identity finished loading. Follow-up fix renders only a busy status until the matching lookup completes and also suppresses generated card facts/photos after unavailable or missing source results. Verified found/identified states retain their existing views. Two actual component-rendering regression tests cover pending/stale profiles and failed/missing results. Final local checks: 191 tests pass, zero TypeScript errors. The deployed follow-up UI check is pending at commit creation.
