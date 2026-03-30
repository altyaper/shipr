import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import ChecksList from './ChecksList';

// Mock API
vi.mock('../services/api', () => ({
  listChecks: vi.fn(),
  listCheckGroups: vi.fn(),
  deleteCheck: vi.fn(),
  getCheck: vi.fn(),
  runCheck: vi.fn(),
  getJobStatus: vi.fn(),
  saveCheck: vi.fn(),
  createCheckGroup: vi.fn(),
  deleteCheckGroup: vi.fn(),
  moveCheckToGroup: vi.fn(),
  setCheckActive: vi.fn(),
}));

// Mock recharts
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Cell: () => null,
}));

describe('ChecksList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    const { listChecks, listCheckGroups } = require('../services/api');
    listChecks.mockReturnValue(new Promise(() => {}));
    listCheckGroups.mockReturnValue(new Promise(() => {}));

    render(<ChecksList />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows heading', async () => {
    const { listChecks, listCheckGroups } = require('../services/api');
    listChecks.mockResolvedValue([]);
    listCheckGroups.mockResolvedValue([]);

    render(<ChecksList />);
    await waitFor(() => {
      expect(screen.getByText('Checks')).toBeInTheDocument();
    });
  });

  it('shows empty state when no checks', async () => {
    const { listChecks, listCheckGroups } = require('../services/api');
    listChecks.mockResolvedValue([]);
    listCheckGroups.mockResolvedValue([]);

    render(<ChecksList />);
    await waitFor(() => {
      expect(screen.getByText('No checks yet')).toBeInTheDocument();
    });
  });

  it('shows filter chips when checks exist', async () => {
    const { listChecks, listCheckGroups } = require('../services/api');
    listChecks.mockResolvedValue([
      {
        hashId: '1',
        name: 'Test Check',
        previousRunStatus: 'healthy',
        recentRuns: [],
        tags: [],
        scheduleInterval: null,
        isActive: true,
        groupHashId: null,
      },
    ]);
    listCheckGroups.mockResolvedValue([]);

    render(<ChecksList />);
    await waitFor(() => {
      expect(screen.getByText(/All/)).toBeInTheDocument();
      expect(screen.getByText(/Passing/)).toBeInTheDocument();
      expect(screen.getByText(/Degraded/)).toBeInTheDocument();
      expect(screen.getByText(/Failing/)).toBeInTheDocument();
    });
  });
});
