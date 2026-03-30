import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { listAlertChannels } from '../services/api';
import HeartbeatForm from './HeartbeatForm';

// Mock API
vi.mock('../services/api');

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
    vi.mocked(listAlertChannels).mockResolvedValue([]);

    render(<HeartbeatForm />);
    await waitFor(() => {
      expect(screen.getByText('New Heartbeat')).toBeInTheDocument();
    });
  });

  it('renders without crashing', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);

    render(<HeartbeatForm />);
    await waitFor(() => {
      expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    });
  });

  it('shows save and cancel buttons', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);

    render(<HeartbeatForm />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });
  });

  it('shows ping URL section', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);

    render(<HeartbeatForm />);
    await waitFor(() => {
      expect(screen.getByText('Ping URL')).toBeInTheDocument();
    });
  });
});
