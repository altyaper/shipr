// Node.js global type stubs for Monaco editor intellisense.

declare var __dirname: string;
declare var __filename: string;
declare var module: { exports: any };
declare var exports: any;
declare var require: (id: string) => any;

declare var process: {
  env: Record<string, string | undefined>;
  cwd(): string;
  exit(code?: number): never;
  argv: string[];
  pid: number;
  platform: string;
  version: string;
  stdout: { write(data: string): boolean };
  stderr: { write(data: string): boolean };
};

declare var console: {
  log(...args: any[]): void;
  error(...args: any[]): void;
  warn(...args: any[]): void;
  info(...args: any[]): void;
  debug(...args: any[]): void;
  table(data: any): void;
  time(label?: string): void;
  timeEnd(label?: string): void;
  trace(...args: any[]): void;
  dir(obj: any, options?: any): void;
};

declare var setTimeout: (callback: (...args: any[]) => void, ms?: number, ...args: any[]) => number;
declare var clearTimeout: (id: number) => void;
declare var setInterval: (callback: (...args: any[]) => void, ms?: number, ...args: any[]) => number;
declare var clearInterval: (id: number) => void;

declare class Buffer {
  static from(data: string | ArrayBuffer | any[], encoding?: string): Buffer;
  static alloc(size: number, fill?: number | string): Buffer;
  static concat(buffers: Buffer[], totalLength?: number): Buffer;
  static isBuffer(obj: any): obj is Buffer;
  toString(encoding?: string, start?: number, end?: number): string;
  length: number;
  [index: number]: number;
}

declare class URL {
  constructor(input: string, base?: string);
  href: string;
  origin: string;
  protocol: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
  searchParams: URLSearchParams;
  toString(): string;
}

declare class URLSearchParams {
  constructor(init?: string | Record<string, string> | [string, string][]);
  append(name: string, value: string): void;
  delete(name: string): void;
  get(name: string): string | null;
  getAll(name: string): string[];
  has(name: string): boolean;
  set(name: string, value: string): void;
  toString(): string;
  entries(): IterableIterator<[string, string]>;
  keys(): IterableIterator<string>;
  values(): IterableIterator<string>;
  forEach(callback: (value: string, key: string) => void): void;
}

declare module "path" {
  function join(...paths: string[]): string;
  function resolve(...paths: string[]): string;
  function dirname(p: string): string;
  function basename(p: string, ext?: string): string;
  function extname(p: string): string;
  function normalize(p: string): string;
  function isAbsolute(p: string): boolean;
  function relative(from: string, to: string): string;
  const sep: string;
  const delimiter: string;
  export { join, resolve, dirname, basename, extname, normalize, isAbsolute, relative, sep, delimiter };
  export default { join, resolve, dirname, basename, extname, normalize, isAbsolute, relative, sep, delimiter } as const;
}

declare module "fs" {
  function readFileSync(path: string, encoding?: string): string;
  function writeFileSync(path: string, data: string | Buffer, encoding?: string): void;
  function existsSync(path: string): boolean;
  function mkdirSync(path: string, options?: { recursive?: boolean }): void;
  function readdirSync(path: string): string[];
  function unlinkSync(path: string): void;
  function statSync(path: string): { isFile(): boolean; isDirectory(): boolean; size: number };
  function readFile(path: string, encoding: string, callback: (err: Error | null, data: string) => void): void;
  function writeFile(path: string, data: string | Buffer, callback: (err: Error | null) => void): void;
  export { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync, statSync, readFile, writeFile };
  export default { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync, statSync, readFile, writeFile } as const;
}

declare module "url" {
  function fileURLToPath(url: string | URL): string;
  function pathToFileURL(path: string): URL;
  export { fileURLToPath, pathToFileURL };
  export default { fileURLToPath, pathToFileURL } as const;
}
