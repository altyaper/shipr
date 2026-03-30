import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { listEnvVariables, createEnvVariable, updateEnvVariable, deleteEnvVariable } from '../services/api';
import EnvironmentVariables from './EnvironmentVariables';

// Mock API
vi.mock('../services/api');

describe('EnvironmentVariables', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows heading', async () => {
    vi.mocked(listEnvVariables).mockResolvedValue([]);

    render(<EnvironmentVariables />);
    await waitFor(() => {
      const headings = screen.getAllByText('Environment Variables');
      expect(headings.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('shows loading state', () => {
    vi.mocked(listEnvVariables).mockReturnValue(new Promise(() => {}));

    render(<EnvironmentVariables />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows empty state for environment variables', async () => {
    vi.mocked(listEnvVariables).mockResolvedValue([]);

    render(<EnvironmentVariables />);
    await waitFor(() => {
      expect(screen.getByText('No environment variables configured.')).toBeInTheDocument();
    });
  });

  it('shows both environment variables and secrets sections', async () => {
    vi.mocked(listEnvVariables).mockResolvedValue([]);

    render(<EnvironmentVariables />);
    await waitFor(() => {
      const headings = screen.getAllByText('Environment Variables');
      expect(headings.length).toBeGreaterThan(0);
      expect(screen.getByText('Secrets')).toBeInTheDocument();
    });
  });
});
