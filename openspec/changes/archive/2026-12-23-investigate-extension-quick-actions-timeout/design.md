# Design

## Context

The Linux report for `1bc72aa` records four timeouts in five attempts on the burstable host. Mocha times setup, body and cleanup independently.

## Goals / Non-Goals

Locate delays under controlled CPU quotas. Preserve the 2000 ms timeout and existing assertions. Do not assume throttling explains the original incident.

## Decisions

- Prefer opt-in monotonic start/end events over suite totals. Identify run, case and span with fixed labels. Time setup including activation, record prior active state, and time fixture work separately. Measure editor open, direct Explain capture and registered command dispatch separately inside their respective test bodies. Include editor close within teardown. Never add nested durations to parent totals.
- Prefer one native x86_64 Linux host over cross-machine comparisons. Use one build and pin VS Code, Xvfb settings, test order, cache state and memory. For each of Node 22 and 24 run five pairs of fresh extension suites alternating baseline-first and limited-first. Use a dedicated cgroup v2 for the whole process tree, `cpu.max` of `max 100000` vs `50000 100000` (0.5 CPU). Verify ancestor limits, process membership and before/after `cpu.stat` deltas. Record embedded Node separately.

## Risks / Trade-offs

Check observer overhead with diagnostics off. Retain timeout events even if operations finish late; mark incomplete spans and unreached cases separately. Report each attempt, completed sample counts, medians, ranges and failures by phase. Missing controls or no reproduction leave causality unresolved.
