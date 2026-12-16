# Design

## Context

`apps/extension/src/mittr-auth.ts` supplies the fetch function for session exchange, refresh and catalog. `packages/host/src/provider-factory.ts` separately supplies fetch to the OpenAI-compatible adapter in `resolveMittr`. A change at only one site misses traffic; a global provider change affects unrelated services.

## Goals / Non-Goals

Identify the installed editor release consistently across these paths without collecting personal data. Keep browser-driven PKCE navigation, token storage and provider selection unchanged.

## Decisions

1. Read `name` and `version` from the installed extension manifest at activation, not the display name, editor version or a hardcoded release. Inject the resulting string into the Mittr integration; no VS Code imports in shared packages.
2. Use a shared Mittr-only fetch wrapper for session, catalog and the gateway, not a global fetch patch. Bind it to the environment associated with the request (including pending sign-in attempts). Compare parsed URL origins with `MITTR_ORIGINS` and match pathname prefixes including their trailing slash. Do not rely on substring matches or query text. Keep external provider fetch paths separate.
3. Copy effective headers and set rather than append `X-Mittr-Client` case-insensitively on every attempt. Preserve method, body, authorization, abort signal and streaming response. Keep retry policy in the existing adapter.
4. Reject redirects for direct Mittr API calls using fetch redirect mode `error` rather than trusting automatic forwarding of custom headers. This deliberately rejects same-origin redirects too; browser sign-in still follows its own redirect flow.

## Risks / Trade-offs

Confirm direct API endpoints serve canonical URLs in all environments; a redirect now surfaces as a request failure. Verify using fake transports and two loopback listeners with dummy credentials. The header is caller-supplied metadata, never proof of identity. Document the wire format and keep compatibility with clients that omit it.
