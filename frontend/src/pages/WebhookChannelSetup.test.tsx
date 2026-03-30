import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import WebhookChannelSetup from './WebhookChannelSetup';

// Mock API
vi.mock('../services/api', () => ({
  getAlertChannel: vi.fn(),
  createAlertChannel: vi.fn(),
  updateAlertChannel: vi.fn(),
  testWebhook: vi.fn(),
  bulkUpdateAlertChannel: vi.fn(),
}));

// Mock useParams - test create mode
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({}),
    useNavigate: () => vi.fn(),
  };
});

// Mock Monaco editor
vi.mock('@monaco-editor/react', () => ({
  default: () => <div>Monaco Editor</div>,
}));

describe('WebhookChannelSetup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows form heading for new channel', async () => {
    render(<WebhookChannelSetup />);
    await waitFor(() => {
      expect(screen.getByText('Webhook Channel')).toBeInTheDocument();
    });
  });

  it('renders without crashing', async () => {
    render(<WebhookChannelSetup />);
    await waitFor(() => {
      expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/url/i)).toBeInTheDocument();
    });
  });

  it('shows save and cancel buttons', async () => {
    render(<WebhookChannelSetup />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });
  });

  it('shows tabs for Body, Headers, and Query Params', async () => {
    render(<WebhookChannelSetup />);
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /body/i })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /headers/i })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /query params/i })).toBeInTheDocument();
    });
  });
});
