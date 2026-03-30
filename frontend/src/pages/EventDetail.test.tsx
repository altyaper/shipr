import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import EventDetail from './EventDetail';

// Mock API
vi.mock('../services/api', () => ({
  getEvent: vi.fn(),
  getCheck: vi.fn(),
}));

// Mock useParams
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ hashId: 'event123' }),
  };
});

// Mock Monaco editor
vi.mock('@monaco-editor/react', () => ({
  default: () => <div>Monaco Editor</div>,
}));

describe('EventDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    const { getEvent, getCheck } = require('../services/api');
    getEvent.mockReturnValue(new Promise(() => {}));
    getCheck.mockResolvedValue(null);

    render(<EventDetail />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('displays event details', async () => {
    const { getEvent, getCheck } = require('../services/api');
    getEvent.mockResolvedValue({
      hashId: 'event123',
      checkHashId: 'check123',
      checkName: 'Test Check',
      checkEnvironment: 'production',
      status: 'healthy',
      durationMs: 1500,
      createdAt: new Date().toISOString(),
      consoleLogs: [],
      networkLogs: [],
      navigations: [],
    });
    getCheck.mockResolvedValue({
      hashId: 'check123',
      name: 'Test Check',
      script: 'test script',
      environment: 'production',
    });

    render(<EventDetail />);
    await waitFor(() => {
      expect(screen.getByText('Test Check')).toBeInTheDocument();
      expect(screen.getByText(/Back to Events/i)).toBeInTheDocument();
    });
  });

  it('shows tabs for Pages, Console, and Network', async () => {
    const { getEvent, getCheck } = require('../services/api');
    getEvent.mockResolvedValue({
      hashId: 'event123',
      checkHashId: 'check123',
      checkName: 'Test Check',
      checkEnvironment: 'production',
      status: 'healthy',
      durationMs: 1500,
      createdAt: new Date().toISOString(),
      consoleLogs: [],
      networkLogs: [],
      navigations: [],
    });
    getCheck.mockResolvedValue(null);

    render(<EventDetail />);
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /pages/i })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /console/i })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /network/i })).toBeInTheDocument();
    });
  });
});
