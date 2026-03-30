import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { getCheck, archiveTestErrorGroup, deleteTestErrorGroup } from '../services/api';
import CheckPage from './CheckPage';

// Mock API
vi.mock('../services/api');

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
  websocketService: {
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
  },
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
    vi.mocked(getCheck).mockReturnValue(new Promise(() => {}));

    render(<CheckPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('displays check name when loaded', async () => {
    vi.mocked(getCheck).mockResolvedValue({
      hashId: 'check123',
      id: 1,
      name: 'Test Check',
      script: 'test script',
      environment: 'production',
      previousRunStatus: null,
      scheduleInterval: 60,
      alertPolicy: 'global' as const,
      alertConfig: null,
      alertChannelIds: [],
      degradationThresholds: null,
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    render(<CheckPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Check')).toBeInTheDocument();
    });
  });
});
