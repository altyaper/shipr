import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import CheckPage from './CheckPage';

// Mock API
vi.mock('../services/api', () => ({
  getCheck: vi.fn(),
  archiveTestErrorGroup: vi.fn(),
  deleteTestErrorGroup: vi.fn(),
}));

// Mock useParams
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ hashId: 'check123' }),
    useNavigate: () => vi.fn(),
  };
});

// Mock recharts
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  LineChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => null,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Cell: () => null,
  CartesianGrid: () => null,
  Legend: () => null,
}));

// Mock websocket
vi.mock('../services/websocket', () => ({
  checkWebSocketService: {
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
  },
}));

describe('CheckPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    const { getCheck } = require('../services/api');
    getCheck.mockReturnValue(new Promise(() => {}));

    render(<CheckPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('displays check name and action buttons', async () => {
    const { getCheck } = require('../services/api');
    getCheck.mockResolvedValue({
      hashId: 'check123',
      name: 'Test Check',
      script: 'test script',
      environment: 'production',
      scheduleInterval: 60,
      recentRuns: [],
    });

    render(<CheckPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Check')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /edit check/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /schedule check now/i })).toBeInTheDocument();
    });
  });
});
