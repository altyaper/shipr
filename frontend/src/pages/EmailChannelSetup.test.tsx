import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { getAlertChannel, createAlertChannel, updateAlertChannel, bulkUpdateAlertChannel } from '../services/api';
import EmailChannelSetup from './EmailChannelSetup';

// Mock API
vi.mock('../services/api');

// Mock useParams - test create mode
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({}),
    useNavigate: () => vi.fn(),
  };
});

describe('EmailChannelSetup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows form heading for new channel', async () => {
    render(<EmailChannelSetup />);
    await waitFor(() => {
      expect(screen.getByText('Email Channel')).toBeInTheDocument();
    });
  });

  it('renders without crashing', async () => {
    render(<EmailChannelSetup />);
    await waitFor(() => {
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    });
  });

  it('shows save and cancel buttons', async () => {
    render(<EmailChannelSetup />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });
  });

  it('shows description text', async () => {
    render(<EmailChannelSetup />);
    await waitFor(() => {
      expect(screen.getByText(/Enter the email address that will receive alert notifications/i)).toBeInTheDocument();
    });
  });
});
