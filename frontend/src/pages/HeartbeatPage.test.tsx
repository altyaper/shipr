import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { getHeartbeat, getHeartbeatPings, getHeartbeatStateChanges } from '../services/api';
import HeartbeatPage from './HeartbeatPage';

// Mock API
vi.mock('../services/api');

// Mock useParams
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ hashId: 'hb123' }),
    useNavigate: () => vi.fn(),
  };
});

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

describe('HeartbeatPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    vi.mocked(getHeartbeat).mockReturnValue(new Promise(() => {}));
    vi.mocked(getHeartbeatPings).mockResolvedValue([]);
    vi.mocked(getHeartbeatStateChanges).mockResolvedValue([]);

    render(<HeartbeatPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('displays heartbeat details', async () => {
    vi.mocked(getHeartbeat).mockResolvedValue({
      hashId: 'hb123',
      name: 'Test Heartbeat',
      status: 'up',
      periodSeconds: 300,
      graceSeconds: 60,
      lastPingAt: new Date().toISOString(),
    });
    vi.mocked(getHeartbeatPings).mockResolvedValue([]);
    vi.mocked(getHeartbeatStateChanges).mockResolvedValue([]);

    render(<HeartbeatPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Heartbeat')).toBeInTheDocument();
      expect(screen.getByText('Ping URL')).toBeInTheDocument();
    });
  });

  it('shows Edit and Delete buttons', async () => {
    vi.mocked(getHeartbeat).mockResolvedValue({
      hashId: 'hb123',
      name: 'Test Heartbeat',
      status: 'up',
      periodSeconds: 300,
      graceSeconds: 60,
      lastPingAt: new Date().toISOString(),
    });
    vi.mocked(getHeartbeatPings).mockResolvedValue([]);
    vi.mocked(getHeartbeatStateChanges).mockResolvedValue([]);

    render(<HeartbeatPage />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    });
  });
});
