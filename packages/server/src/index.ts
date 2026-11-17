import * as path from 'path';
export { startServer, type RunningServer, type StartOptions } from './start';
export { Broadcaster, MAX_STREAMS } from './broadcast';
export { MAX_BODY_BYTES } from './app';
export { AttemptLimiter, createToken } from './token';

/** Where the built web page is (a folder with `index.html`, `index.js` and `index.css`); it exists after the web build. */
export const WEB_DIR = path.join(__dirname, '..', 'web');
