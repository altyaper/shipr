import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { getHeartbeat, getHeartbeatPingDetail } from '../services/api';
import HeartbeatEventDetail from './HeartbeatEventDetail';

// Mock API
vi.mock('../services/api');

// Mock useParams
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ hashId: 'hb123', pingHashId: 'ping456' }),
    useNavigate: () => vi.fn(),
  };
});

describe('HeartbeatEventDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    vi.mocked(getHeartbeat).mockResolvedValue({ hashId: 'hb123', name: 'Test Heartbeat' });
    vi.mocked(getHeartbeatPingDetail).mockReturnValue(new Promise(() => {}));

    render(<HeartbeatEventDetail />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('displays ping details', async () => {
    vi.mocked(getHeartbeat).mockResolvedValue({
      hashId: 'hb123',
      name: 'Test Heartbeat',
    });
    vi.mocked(getHeartbeatPingDetail).mockResolvedValue({
      hashId: 'ping456',
      pingedAt: new Date().toISOString(),
      method: 'POST',
      sourceIp: '192.168.1.1',
      fromStatus: 'up',
      toStatus: 'up',
      headers: { 'user-agent': 'curl/7.64.1' },
    });

    render(<HeartbeatEventDetail />);
    await waitFor(() => {
      expect(screen.getByText('Test Heartbeat')).toBeInTheDocument();
      expect(screen.getByText('Ping URL')).toBeInTheDocument();
    });
  });

  it('shows request details section', async () => {
    vi.mocked(getHeartbeat).mockResolvedValue({
      hashId: 'hb123',
      name: 'Test Heartbeat',
    });
    vi.mocked(getHeartbeatPingDetail).mockResolvedValue({
      hashId: 'ping456',
      pingedAt: new Date().toISOString(),
      method: 'POST',
      sourceIp: '192.168.1.1',
      fromStatus: 'up',
      toStatus: 'up',
      headers: {},
    });

    render(<HeartbeatEventDetail />);
    await waitFor(() => {
      expect(screen.getByText('Request Details')).toBeInTheDocument();
      expect(screen.getByText('Request Headers')).toBeInTheDocument();
    });
  });
});
