/**
 * The host logic for Mittr Coder that needs no editor. Everything outside `./node` uses only ports and the
 * shared packages, so a host (the editor extension, a CLI, a server) supplies its own adapters and reuses all of
 * this. The `./node` adapters are for hosts that run on Node and are exported here for convenience.
 */
export * from './ports';
export * from './environment';
export * from './keys';
export * from './mittr-environment';
export * from './mittr-session';
export * from './mittr-catalog';
export { EDITOR_ONLY_NOTICE } from './mittr-messages';
export * from './context';
export * from './mentions';
export * from './quick-actions';
export * from './skills';
export * from './file-lister';
export * from './modes';
export * from './agent-config';
export * from './auto-approve';
export * from './settings-rules';
export * from './pending';
export * from './approval-recovery';
export * from './overlay-fs';
export * from './checkpoints';
export * from './history-store';
export * from './condense-notice';
export * from './provider-factory';
export * from './mcp-config';
export * from './mcp-host';
export * from './controller';

export * from './node/node-fs';
export * from './node/node-system';
export * from './node/node-lock';
export * from './node/node-history-files';
export * from './node/node-approval-recovery';
export * from './node/node-mcp-transport';
export * from './node/node-terminal';
export * from './node/workspace-tools';
export * from './node/paths';
export * from './node/files';
export * from './node/config';
export * from './node/env-secrets';
export * from './node/trust';
export * from './node/node-controller';
