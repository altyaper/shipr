import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import EnvironmentVariables from './EnvironmentVariables';

// Mock API
vi.mock('../services/api', () => ({
  listEnvVariables: vi.fn(),
  createEnvVariable: vi.fn(),
  updateEnvVariable: vi.fn(),
  deleteEnvVariable: vi.fn(),
}));

describe('EnvironmentVariables', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows heading', async () => {
    const { listEnvVariables } = require('../services/api');
    listEnvVariables.mockResolvedValue([]);

    render(<EnvironmentVariables />);
    await waitFor(() => {
      expect(screen.getByText('Environment Variables')).toBeInTheDocument();
    });
  });

  it('shows loading state', () => {
    const { listEnvVariables } = require('../services/api');
    listEnvVariables.mockReturnValue(new Promise(() => {}));

    render(<EnvironmentVariables />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows empty state for environment variables', async () => {
    const { listEnvVariables } = require('../services/api');
    listEnvVariables.mockResolvedValue([]);

    render(<EnvironmentVariables />);
    await waitFor(() => {
      expect(screen.getByText('No environment variables configured.')).toBeInTheDocument();
    });
  });

  it('shows both environment variables and secrets sections', async () => {
    const { listEnvVariables } = require('../services/api');
    listEnvVariables.mockResolvedValue([]);

    render(<EnvironmentVariables />);
    await waitFor(() => {
      const headings = screen.getAllByText('Environment Variables');
      expect(headings.length).toBeGreaterThan(0);
      expect(screen.getByText('Secrets')).toBeInTheDocument();
    });
  });
});
