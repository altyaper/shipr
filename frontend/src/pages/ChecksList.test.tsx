import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { listChecks, listCheckGroups, deleteCheck, getCheck, runCheck, getJobStatus, saveCheck, createCheckGroup, deleteCheckGroup, moveCheckToGroup, setCheckActive } from '../services/api';
import ChecksList from './ChecksList';

// Mock API
vi.mock('../services/api');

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
    vi.mocked(listChecks).mockReturnValue(new Promise(() => {}));
    vi.mocked(listCheckGroups).mockReturnValue(new Promise(() => {}));

    render(<ChecksList />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows heading', async () => {
    vi.mocked(listChecks).mockResolvedValue([]);
    vi.mocked(listCheckGroups).mockResolvedValue([]);

    render(<ChecksList />);
    await waitFor(() => {
      expect(screen.getByText('Checks')).toBeInTheDocument();
    });
  });

  it('shows empty state when no checks', async () => {
    vi.mocked(listChecks).mockResolvedValue([]);
    vi.mocked(listCheckGroups).mockResolvedValue([]);

    render(<ChecksList />);
    await waitFor(() => {
      expect(screen.getByText('No checks yet')).toBeInTheDocument();
    });
  });

  it('shows filter chips when checks exist', async () => {
    vi.mocked(listChecks).mockResolvedValue([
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
    vi.mocked(listCheckGroups).mockResolvedValue([]);

    render(<ChecksList />);
    await waitFor(() => {
      expect(screen.getByText(/All/)).toBeInTheDocument();
      expect(screen.getByText(/Passing/)).toBeInTheDocument();
      expect(screen.getByText(/Degraded/)).toBeInTheDocument();
      expect(screen.getByText(/Failing/)).toBeInTheDocument();
    });
  });
});
