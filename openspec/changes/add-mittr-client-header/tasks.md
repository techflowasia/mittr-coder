# Tasks

## 1. Client identity and scope

- [x] 1.1 Read the installed extension manifest at activation and inject the identity into Mittr wiring. Test two versions, settings isolation and absence of user or workspace data.
- [x] 1.2 Implement the shared Mittr request wrapper. Test all three environments, arbitrary methods under all three prefixes, unrelated paths, lookalike origins, mismatched ports and case-insensitive replacement without mutating caller headers.
- [x] 1.3 Reject API redirects. Use two loopback listeners and dummy credentials to verify no forwarded request, including a body-preserving redirect. Test the same-origin rejection policy.

## 2. Integration and verification

- [x] 2.1 Wire exchange, refresh and catalog. Test each request and retry with fake session ports, including environment changes during sign-in. Verify browser start and callback URLs remain unchanged.
- [x] 2.2 Wire the Mittr gateway in the provider factory. Verify streaming chat, cancellation, condensing, sub-agent requests and a 401 refresh/replay with a fake gateway. Check the exact header count, body and authorization on each attempt.
- [x] 2.3 Verify Anthropic and custom OpenAI-compatible requests omit the identity even on matching path prefixes. Confirm existing CLI and server provider restrictions.
- [x] 2.4 Update `docs/sign-in-api.md` and `docs/architecture.md`. Confirm canonical endpoint assumptions, run `pnpm run compile`, `pnpm test`, strict OpenSpec validation and local CI; record tested source and limitations in the implementation PR.
