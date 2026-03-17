// Trimmed Playwright type stubs for Monaco editor intellisense.
// Only the surface API that users interact with in check scripts.

declare module "@playwright/test" {
  export interface Page {
    goto(
      url: string,
      options?: {
        timeout?: number;
        waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";
      },
    ): Promise<Response | null>;
    click(
      selector: string,
      options?: {
        button?: "left" | "right" | "middle";
        clickCount?: number;
        delay?: number;
        timeout?: number;
      },
    ): Promise<void>;
    dblclick(
      selector: string,
      options?: {
        button?: "left" | "right" | "middle";
        delay?: number;
        timeout?: number;
      },
    ): Promise<void>;
    fill(
      selector: string,
      value: string,
      options?: { timeout?: number },
    ): Promise<void>;
    type(
      selector: string,
      text: string,
      options?: { delay?: number; timeout?: number },
    ): Promise<void>;
    press(
      selector: string,
      key: string,
      options?: { delay?: number; timeout?: number },
    ): Promise<void>;
    check(selector: string, options?: { timeout?: number }): Promise<void>;
    uncheck(selector: string, options?: { timeout?: number }): Promise<void>;
    selectOption(
      selector: string,
      values: string | string[],
      options?: { timeout?: number },
    ): Promise<string[]>;
    hover(selector: string, options?: { timeout?: number }): Promise<void>;
    focus(selector: string, options?: { timeout?: number }): Promise<void>;
    waitForSelector(
      selector: string,
      options?: {
        state?: "attached" | "detached" | "visible" | "hidden";
        timeout?: number;
      },
    ): Promise<ElementHandle | null>;
    waitForTimeout(timeout: number): Promise<void>;
    waitForURL(
      url: string | RegExp,
      options?: {
        timeout?: number;
        waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";
      },
    ): Promise<void>;
    waitForLoadState(
      state?: "load" | "domcontentloaded" | "networkidle",
      options?: { timeout?: number },
    ): Promise<void>;
    waitForResponse(
      urlOrPredicate:
        | string
        | RegExp
        | ((response: Response) => boolean | Promise<boolean>),
      options?: { timeout?: number },
    ): Promise<Response>;
    waitForRequest(
      urlOrPredicate:
        | string
        | RegExp
        | ((request: Request) => boolean | Promise<boolean>),
      options?: { timeout?: number },
    ): Promise<Request>;
    waitForEvent(
      event: string,
      optionsOrPredicate?:
        | { predicate?: (data: any) => boolean | Promise<boolean>; timeout?: number }
        | ((data: any) => boolean | Promise<boolean>),
    ): Promise<any>;
    locator(selector: string): Locator;
    getByRole(
      role: string,
      options?: { name?: string | RegExp; exact?: boolean },
    ): Locator;
    getByText(text: string | RegExp, options?: { exact?: boolean }): Locator;
    getByLabel(text: string | RegExp, options?: { exact?: boolean }): Locator;
    getByPlaceholder(
      text: string | RegExp,
      options?: { exact?: boolean },
    ): Locator;
    getByTestId(testId: string | RegExp): Locator;
    getByAltText(text: string | RegExp, options?: { exact?: boolean }): Locator;
    getByTitle(text: string | RegExp, options?: { exact?: boolean }): Locator;
    title(): Promise<string>;
    url(): string;
    content(): Promise<string>;
    innerHTML(
      selector: string,
      options?: { timeout?: number },
    ): Promise<string>;
    innerText(
      selector: string,
      options?: { timeout?: number },
    ): Promise<string>;
    textContent(
      selector: string,
      options?: { timeout?: number },
    ): Promise<string | null>;
    getAttribute(
      selector: string,
      name: string,
      options?: { timeout?: number },
    ): Promise<string | null>;
    isVisible(
      selector: string,
      options?: { timeout?: number },
    ): Promise<boolean>;
    isEnabled(
      selector: string,
      options?: { timeout?: number },
    ): Promise<boolean>;
    isChecked(
      selector: string,
      options?: { timeout?: number },
    ): Promise<boolean>;
    screenshot(options?: {
      path?: string;
      fullPage?: boolean;
      type?: "png" | "jpeg";
    }): Promise<Buffer>;
    evaluate<R>(
      pageFunction: (...args: any[]) => R | Promise<R>,
      ...args: any[]
    ): Promise<R>;
    reload(options?: {
      timeout?: number;
      waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";
    }): Promise<Response | null>;
    goBack(options?: {
      timeout?: number;
      waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";
    }): Promise<Response | null>;
    goForward(options?: {
      timeout?: number;
      waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit";
    }): Promise<Response | null>;
    close(): Promise<void>;
    setViewportSize(viewportSize: {
      width: number;
      height: number;
    }): Promise<void>;
    context(): BrowserContext;
    keyboard: Keyboard;
    mouse: Mouse;
  }

  export interface Locator {
    click(options?: {
      button?: "left" | "right" | "middle";
      clickCount?: number;
      delay?: number;
      timeout?: number;
    }): Promise<void>;
    dblclick(options?: {
      button?: "left" | "right" | "middle";
      delay?: number;
      timeout?: number;
    }): Promise<void>;
    fill(value: string, options?: { timeout?: number }): Promise<void>;
    type(
      text: string,
      options?: { delay?: number; timeout?: number },
    ): Promise<void>;
    press(
      key: string,
      options?: { delay?: number; timeout?: number },
    ): Promise<void>;
    check(options?: { timeout?: number }): Promise<void>;
    uncheck(options?: { timeout?: number }): Promise<void>;
    selectOption(
      values: string | string[],
      options?: { timeout?: number },
    ): Promise<string[]>;
    hover(options?: { timeout?: number }): Promise<void>;
    focus(options?: { timeout?: number }): Promise<void>;
    count(): Promise<number>;
    first(): Locator;
    last(): Locator;
    nth(index: number): Locator;
    filter(options: { has?: Locator; hasText?: string | RegExp }): Locator;
    locator(selector: string): Locator;
    getByRole(
      role: string,
      options?: { name?: string | RegExp; exact?: boolean },
    ): Locator;
    getByText(text: string | RegExp, options?: { exact?: boolean }): Locator;
    getByLabel(text: string | RegExp, options?: { exact?: boolean }): Locator;
    getByPlaceholder(
      text: string | RegExp,
      options?: { exact?: boolean },
    ): Locator;
    getByTestId(testId: string | RegExp): Locator;
    textContent(options?: { timeout?: number }): Promise<string | null>;
    innerText(options?: { timeout?: number }): Promise<string>;
    innerHTML(options?: { timeout?: number }): Promise<string>;
    getAttribute(
      name: string,
      options?: { timeout?: number },
    ): Promise<string | null>;
    inputValue(options?: { timeout?: number }): Promise<string>;
    isVisible(options?: { timeout?: number }): Promise<boolean>;
    isEnabled(options?: { timeout?: number }): Promise<boolean>;
    isChecked(options?: { timeout?: number }): Promise<boolean>;
    waitFor(options?: {
      state?: "attached" | "detached" | "visible" | "hidden";
      timeout?: number;
    }): Promise<void>;
    screenshot(options?: {
      path?: string;
      type?: "png" | "jpeg";
    }): Promise<Buffer>;
    evaluate<R>(
      pageFunction: (element: Element, ...args: any[]) => R | Promise<R>,
      ...args: any[]
    ): Promise<R>;
  }

  export interface ElementHandle {
    click(options?: {
      button?: "left" | "right" | "middle";
      clickCount?: number;
      delay?: number;
    }): Promise<void>;
    fill(value: string): Promise<void>;
    textContent(): Promise<string | null>;
    innerText(): Promise<string>;
    innerHTML(): Promise<string>;
    getAttribute(name: string): Promise<string | null>;
    isVisible(): Promise<boolean>;
    isEnabled(): Promise<boolean>;
  }

  export interface Request {
    url(): string;
    method(): string;
    headers(): Record<string, string>;
    postData(): string | null;
    resourceType(): string;
  }

  export interface Response {
    url(): string;
    status(): number;
    headers(): Record<string, string>;
    ok(): boolean;
    json(): Promise<any>;
    text(): Promise<string>;
    body(): Promise<Buffer>;
  }

  export interface Keyboard {
    press(key: string, options?: { delay?: number }): Promise<void>;
    type(text: string, options?: { delay?: number }): Promise<void>;
    down(key: string): Promise<void>;
    up(key: string): Promise<void>;
    insertText(text: string): Promise<void>;
  }

  export interface Mouse {
    click(
      x: number,
      y: number,
      options?: {
        button?: "left" | "right" | "middle";
        clickCount?: number;
        delay?: number;
      },
    ): Promise<void>;
    dblclick(
      x: number,
      y: number,
      options?: { button?: "left" | "right" | "middle"; delay?: number },
    ): Promise<void>;
    move(x: number, y: number, options?: { steps?: number }): Promise<void>;
    down(options?: { button?: "left" | "right" | "middle" }): Promise<void>;
    up(options?: { button?: "left" | "right" | "middle" }): Promise<void>;
    wheel(deltaX: number, deltaY: number): Promise<void>;
  }

  export interface BrowserContext {
    newPage(): Promise<Page>;
    close(): Promise<void>;
    cookies(
      urls?: string | string[],
    ): Promise<
      Array<{ name: string; value: string; domain: string; path: string }>
    >;
    clearCookies(): Promise<void>;
    setExtraHTTPHeaders(headers: Record<string, string>): Promise<void>;
    storageState(options: { path: string }): Promise<void>;
  }

  export interface Browser {
    newContext(options?: {
      viewport?: { width: number; height: number };
    }): Promise<BrowserContext>;
    newPage(): Promise<Page>;
    close(): Promise<void>;
  }

  interface TestInfo {
    title: string;
    timeout: number;
    retry: number;
    repeatEachIndex: number;
    project: { name: string };
  }

  interface TestFixtures {
    page: Page;
    context: BrowserContext;
    browser: Browser;
    request: APIRequestContext;
  }

  interface APIRequestContext {
    get(url: string, options?: RequestOptions): Promise<APIResponse>;
    post(url: string, options?: RequestOptions): Promise<APIResponse>;
    put(url: string, options?: RequestOptions): Promise<APIResponse>;
    patch(url: string, options?: RequestOptions): Promise<APIResponse>;
    delete(url: string, options?: RequestOptions): Promise<APIResponse>;
    head(url: string, options?: RequestOptions): Promise<APIResponse>;
    fetch(url: string, options?: RequestOptions): Promise<APIResponse>;
    dispose(): Promise<void>;
  }

  interface RequestOptions {
    data?: any;
    form?: Record<string, string | number | boolean>;
    headers?: Record<string, string>;
    params?: Record<string, string | number | boolean>;
    timeout?: number;
  }

  interface APIResponse {
    ok(): boolean;
    status(): number;
    headers(): Record<string, string>;
    json(): Promise<any>;
    text(): Promise<string>;
    body(): Promise<Buffer>;
    url(): string;
    dispose(): Promise<void>;
  }

  type TestFunction = (
    args: TestFixtures,
    testInfo: TestInfo,
  ) => Promise<void> | void;

  interface TestType {
    (title: string, body: TestFunction): void;
    only(title: string, body: TestFunction): void;
    skip(title: string, body: TestFunction): void;
    fixme(title: string, body: TestFunction): void;
    slow(title: string, body: TestFunction): void;
    describe: DescribeFunction;
    beforeEach(hook: TestFunction): void;
    afterEach(hook: TestFunction): void;
    beforeAll(hook: TestFunction): void;
    afterAll(hook: TestFunction): void;
    use(
      fixtures: Partial<{
        viewport: { width: number; height: number };
        baseURL: string;
      }>,
    ): void;
    step(title: string, body: () => Promise<void> | void): Promise<void>;
  }

  interface DescribeFunction {
    (title: string, body: () => void): void;
    only(title: string, body: () => void): void;
    skip(title: string, body: () => void): void;
    fixme(title: string, body: () => void): void;
    configure(options: { mode?: "serial" | "parallel" }): void;
  }

  interface PlaywrightExpect {
    (
      page: Page,
      messageOrOptions?: string | { message?: string },
    ): PageExpectMatchers;
    (
      locator: Locator,
      messageOrOptions?: string | { message?: string },
    ): LocatorExpectMatchers;
    (
      response: Response | APIResponse,
      messageOrOptions?: string | { message?: string },
    ): ResponseExpectMatchers;
    (
      value: any,
      messageOrOptions?: string | { message?: string },
    ): ExpectMatchers;
    soft(
      value: any,
      messageOrOptions?: string | { message?: string },
    ): ExpectMatchers;
    poll(
      callback: () => any,
      messageOrOptions?:
        | string
        | { message?: string; timeout?: number; intervals?: number[] },
    ): ExpectMatchers;
    extend<T extends Record<string, (...args: any[]) => any>>(
      matchers: T,
    ): PlaywrightExpect;
    configure(configuration: {
      message?: string;
      timeout?: number;
      soft?: boolean;
    }): PlaywrightExpect;
  }

  interface ExpectMatchers {
    toBe(expected: any): void;
    toEqual(expected: any): void;
    toBeTruthy(): void;
    toBeFalsy(): void;
    toBeNull(): void;
    toBeUndefined(): void;
    toBeDefined(): void;
    toBeNaN(): void;
    toBeGreaterThan(expected: number): void;
    toBeGreaterThanOrEqual(expected: number): void;
    toBeLessThan(expected: number): void;
    toBeLessThanOrEqual(expected: number): void;
    toBeCloseTo(expected: number, numDigits?: number): void;
    toContain(expected: any): void;
    toContainEqual(expected: any): void;
    toHaveLength(expected: number): void;
    toMatch(expected: string | RegExp): void;
    toMatchObject(expected: Record<string, any>): void;
    toHaveProperty(keyPath: string, value?: any): void;
    toBeInstanceOf(expected: any): void;
    toThrow(expected?: string | RegExp | Error): void;
    toStrictEqual(expected: any): void;
    not: ExpectMatchers;
  }

  interface PageExpectMatchers {
    toHaveTitle(
      expected: string | RegExp,
      options?: { timeout?: number },
    ): Promise<void>;
    toHaveURL(
      expected: string | RegExp,
      options?: { timeout?: number },
    ): Promise<void>;
    toHaveScreenshot(
      name?: string,
      options?: { timeout?: number; maxDiffPixels?: number },
    ): Promise<void>;
    not: PageExpectMatchers;
  }

  interface LocatorExpectMatchers {
    toBeVisible(options?: { timeout?: number }): Promise<void>;
    toBeHidden(options?: { timeout?: number }): Promise<void>;
    toBeEnabled(options?: { timeout?: number }): Promise<void>;
    toBeDisabled(options?: { timeout?: number }): Promise<void>;
    toBeChecked(options?: {
      checked?: boolean;
      timeout?: number;
    }): Promise<void>;
    toBeEditable(options?: { timeout?: number }): Promise<void>;
    toBeEmpty(options?: { timeout?: number }): Promise<void>;
    toBeFocused(options?: { timeout?: number }): Promise<void>;
    toBeAttached(options?: {
      attached?: boolean;
      timeout?: number;
    }): Promise<void>;
    toBeInViewport(options?: {
      ratio?: number;
      timeout?: number;
    }): Promise<void>;
    toContainText(
      expected: string | RegExp | (string | RegExp)[],
      options?: { timeout?: number; useInnerText?: boolean },
    ): Promise<void>;
    toHaveAttribute(
      name: string,
      value?: string | RegExp,
      options?: { timeout?: number },
    ): Promise<void>;
    toHaveClass(
      expected: string | RegExp | (string | RegExp)[],
      options?: { timeout?: number },
    ): Promise<void>;
    toHaveCount(count: number, options?: { timeout?: number }): Promise<void>;
    toHaveCSS(
      name: string,
      value: string | RegExp,
      options?: { timeout?: number },
    ): Promise<void>;
    toHaveId(
      id: string | RegExp,
      options?: { timeout?: number },
    ): Promise<void>;
    toHaveJSProperty(
      name: string,
      value: any,
      options?: { timeout?: number },
    ): Promise<void>;
    toHaveScreenshot(
      name?: string,
      options?: { timeout?: number; maxDiffPixels?: number },
    ): Promise<void>;
    toHaveText(
      expected: string | RegExp | (string | RegExp)[],
      options?: { timeout?: number; useInnerText?: boolean },
    ): Promise<void>;
    toHaveValue(
      value: string | RegExp,
      options?: { timeout?: number },
    ): Promise<void>;
    toHaveValues(
      values: (string | RegExp)[],
      options?: { timeout?: number },
    ): Promise<void>;
    not: LocatorExpectMatchers;
  }

  interface ResponseExpectMatchers {
    toBeOK(options?: { timeout?: number }): Promise<void>;
    not: ResponseExpectMatchers;
  }

  export const test: TestType;
  export const expect: PlaywrightExpect;
  export function describe(title: string, body: () => void): void;
}
