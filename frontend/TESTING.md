# Testing Guide

## Stack

- **Vitest** - Test runner (Vite-native, fast)
- **React Testing Library** - Component testing utilities
- **jsdom** - Browser environment simulation

## Running Tests

```bash
cd frontend

# Watch mode (re-runs on file changes)
npm test

# Single run
npm run test:run

# With coverage report
npm run test:coverage
```

## Project Structure

Test files are colocated with their source files:

```
src/
  components/
    AuthGuard.tsx
    AuthGuard.test.tsx
  pages/
    ChecksList.tsx
    ChecksList.test.tsx
  test/
    setup.ts          # Global setup (mocks for IntersectionObserver, clipboard, etc.)
    test-utils.tsx     # Custom render with providers (QueryClient, Theme, Router)
```

## Writing Tests

### Basic Pattern

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import MyComponent from './MyComponent';

describe('MyComponent', () => {
  it('renders heading', () => {
    render(<MyComponent />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });
});
```

### Mocking API Calls

All API functions are in `src/services/api.ts`. Mock the module, then configure per-test:

```tsx
import { listChecks } from '../services/api';
vi.mock('../services/api');

it('shows data', async () => {
  vi.mocked(listChecks).mockResolvedValue([{ name: 'Check 1' }]);
  render(<ChecksList />);
  await waitFor(() => {
    expect(screen.getByText('Check 1')).toBeInTheDocument();
  });
});
```

### Mocking Hooks

```tsx
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { email: 'test@test.com', hashId: 'h1', avatarUrl: null },
    isLoading: false,
    isAuthenticated: true,
    logout: vi.fn(),
    invalidate: vi.fn(),
  }),
}));
```

### Mocking Third-Party Libraries

**Monaco Editor:**
```tsx
vi.mock('@monaco-editor/react', () => ({
  default: (props: any) => <div data-testid="monaco-editor">{props.value}</div>,
}));
```

**Recharts:**
```tsx
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
}));
```

### Custom Render

The `render` from `test/test-utils` wraps components with:
- `QueryClientProvider` (fresh client per test, no retries)
- `ThemeProvider` (MUI dark theme)
- `MemoryRouter` (pass `initialEntries` for route testing)

```tsx
render(<MyPage />, { initialEntries: ['/app/checks/abc123'] });
```

## Conventions

- Test files use `.test.tsx` extension, colocated with source
- Use `screen.getByText`, `screen.getByRole` for queries
- Use `waitFor` for async state changes (API data loading)
- Use `vi.mocked()` to access mock functions with type safety
- Clear mocks in `beforeEach` with `vi.clearAllMocks()`
- Mock at module level with `vi.mock()`, configure in tests with `vi.mocked(fn).mockResolvedValue()`
