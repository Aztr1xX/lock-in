// The little of Node the tests use, so the app itself doesn't get Node's types.
declare module "node:fs" { export function readFileSync(path: URL): Uint8Array }
declare module "node:zlib" { export function gunzipSync(b: Uint8Array): { toString(): string } }
declare const process: { env: Record<string, string | undefined> };
