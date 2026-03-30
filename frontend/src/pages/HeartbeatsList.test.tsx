import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { listHeartbeats } from '../services/api';
import HeartbeatsList from './HeartbeatsList';

// Mock API
vi.mock('../services/api');

// Mock useNavigate
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
  };
});

describe('HeartbeatsList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows heading', async () => {
    vi.mocked(listHeartbeats).mockResolvedValue([]);

    render(<HeartbeatsList />);
    await waitFor(() => {
      expect(screen.getByText('Heartbeats')).toBeInTheDocument();
    });
  });

  it('shows loading state', () => {
    vi.mocked(listHeartbeats).mockReturnValue(new Promise(() => {}));

    render(<HeartbeatsList />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows empty state when no heartbeats', async () => {
    vi.mocked(listHeartbeats).mockResolvedValue([]);

    render(<HeartbeatsList />);
    await waitFor(() => {
      expect(screen.getByText('No heartbeats yet')).toBeInTheDocument();
    });
  });

  it('shows filter chips when heartbeats exist', async () => {
    vi.mocked(listHeartbeats).mockResolvedValue([
      {
        hashId: 'hb1',
        name: 'Test Heartbeat',
        status: 'up',
        periodSeconds: 300,
        graceSeconds: 60,
        lastPingAt: new Date().toISOString(),
      },
    ]);

    render(<HeartbeatsList />);
    await waitFor(() => {
      expect(screen.getByText(/All/)).toBeInTheDocument();
      expect(screen.getByText(/Up/)).toBeInTheDocument();
      expect(screen.getByText(/Late/)).toBeInTheDocument();
      expect(screen.getByText(/Down/)).toBeInTheDocument();
    });
  });
});
