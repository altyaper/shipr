import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import { getAlertsConfig, listAlertChannels, saveAlertsConfig, deleteAlertChannel, testEmail, testWebhook } from '../services/api';
import Alerts from './Alerts';

// Mock API
vi.mock('../services/api');

describe('Alerts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    vi.mocked(listAlertChannels).mockReturnValue(new Promise(() => {}));
    vi.mocked(getAlertsConfig).mockResolvedValue({ escalation: { consecutiveFailures: 1 }, reminders: { maxReminders: 3, intervalMinutes: 15 }, channels: [] });

    render(<Alerts />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows heading and save button', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);
    vi.mocked(getAlertsConfig).mockResolvedValue({ escalation: { consecutiveFailures: 1 }, reminders: { maxReminders: 3, intervalMinutes: 15 }, channels: [] });

    render(<Alerts />);
    await waitFor(() => {
      expect(screen.getByText('Alerts')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
    });
  });

  it('shows alert configuration sections', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);
    vi.mocked(getAlertsConfig).mockResolvedValue({ escalation: { consecutiveFailures: 1 }, reminders: { maxReminders: 3, intervalMinutes: 15 }, channels: [] });

    render(<Alerts />);
    await waitFor(() => {
      expect(screen.getByText('Escalation')).toBeInTheDocument();
      expect(screen.getByText('Reminders')).toBeInTheDocument();
      expect(screen.getByText('Alert Channels')).toBeInTheDocument();
    });
  });

  it('shows empty channels message when no channels configured', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);
    vi.mocked(getAlertsConfig).mockResolvedValue({ escalation: { consecutiveFailures: 1 }, reminders: { maxReminders: 3, intervalMinutes: 15 }, channels: [] });

    render(<Alerts />);
    await waitFor(() => {
      expect(screen.getByText(/No channels configured/i)).toBeInTheDocument();
    });
  });
});
