import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '../test/test-utils';
import Playground from './Playground';

// Mock API
vi.mock('../services/api', () => ({
  getCheck: vi.fn(),
  listAlertChannels: vi.fn(),
  listEnvVariables: vi.fn(),
}));

// Mock hooks
vi.mock('../hooks/useRunCheck', () => ({
  useRunCheck: () => ({
    submit: vi.fn(),
    logs: [],
    jobStatus: null,
    report: null,
    isSubmitting: false,
    isPolling: false,
  }),
}));

vi.mock('../hooks/useSaveCheck', () => ({
  useSaveCheck: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));

// Mock useParams
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({}),
  };
});

// Mock websocket
vi.mock('../services/websocket', () => ({
  checkWebSocketService: {
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
  },
}));

describe('Playground', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', async () => {
    const { listAlertChannels, listEnvVariables } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);
    listEnvVariables.mockResolvedValue([]);

    render(<Playground />);
    expect(screen.getByPlaceholderText('Untitled Check')).toBeInTheDocument();
  });

  it('shows run button', async () => {
    const { listAlertChannels, listEnvVariables } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);
    listEnvVariables.mockResolvedValue([]);

    render(<Playground />);
    expect(screen.getByRole('button', { name: /run/i })).toBeInTheDocument();
  });

  it('shows save button', async () => {
    const { listAlertChannels, listEnvVariables } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);
    listEnvVariables.mockResolvedValue([]);

    render(<Playground />);
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
  });
});
