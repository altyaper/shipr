import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import HeartbeatForm from './HeartbeatForm';

// Mock API
vi.mock('../services/api', () => ({
  getHeartbeat: vi.fn(),
  createHeartbeat: vi.fn(),
  updateHeartbeat: vi.fn(),
  listAlertChannels: vi.fn(),
}));

// Mock useParams - test both create and edit modes
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({}),
    useNavigate: () => vi.fn(),
  };
});

describe('HeartbeatForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows form heading for new heartbeat', async () => {
    const { listAlertChannels } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);

    render(<HeartbeatForm />);
    await waitFor(() => {
      expect(screen.getByText('New Heartbeat')).toBeInTheDocument();
    });
  });

  it('renders without crashing', async () => {
    const { listAlertChannels } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);

    render(<HeartbeatForm />);
    await waitFor(() => {
      expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    });
  });

  it('shows save and cancel buttons', async () => {
    const { listAlertChannels } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);

    render(<HeartbeatForm />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });
  });

  it('shows ping URL section', async () => {
    const { listAlertChannels } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);

    render(<HeartbeatForm />);
    await waitFor(() => {
      expect(screen.getByText('Ping URL')).toBeInTheDocument();
    });
  });
});
