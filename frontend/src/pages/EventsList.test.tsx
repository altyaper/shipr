import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import EventsList from './EventsList';

// Mock API
vi.mock('../services/api', () => ({
  listEvents: vi.fn(),
}));

describe('EventsList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    const { listEvents } = require('../services/api');
    listEvents.mockReturnValue(new Promise(() => {}));

    render(<EventsList />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows heading and description', async () => {
    const { listEvents } = require('../services/api');
    listEvents.mockResolvedValue([]);

    render(<EventsList />);
    await waitFor(() => {
      expect(screen.getByText('Events')).toBeInTheDocument();
      expect(screen.getByText(/A log of every check run/i)).toBeInTheDocument();
    });
  });

  it('shows empty state when no events', async () => {
    const { listEvents } = require('../services/api');
    listEvents.mockResolvedValue([]);

    render(<EventsList />);
    await waitFor(() => {
      expect(screen.getByText('No events yet. Run a check to see results here.')).toBeInTheDocument();
    });
  });

  it('shows filter chips when events exist', async () => {
    const { listEvents } = require('../services/api');
    listEvents.mockResolvedValue([
      {
        id: 1,
        hashId: 'event1',
        checkHashId: 'check1',
        checkName: 'Test Check',
        checkEnvironment: 'production',
        status: 'failed',
        durationMs: 1000,
        createdAt: new Date().toISOString(),
      },
    ]);

    render(<EventsList />);
    await waitFor(() => {
      expect(screen.getByText(/All/)).toBeInTheDocument();
      expect(screen.getByText(/Failures/)).toBeInTheDocument();
      expect(screen.getByText(/Degradations/)).toBeInTheDocument();
      expect(screen.getByText(/Recoveries/)).toBeInTheDocument();
    });
  });
});
