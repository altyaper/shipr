import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import Alerts from './Alerts';

// Mock API
vi.mock('../services/api', () => ({
  getAlertsConfig: vi.fn(),
  listAlertChannels: vi.fn(),
  saveAlertsConfig: vi.fn(),
  deleteAlertChannel: vi.fn(),
  testEmail: vi.fn(),
  testWebhook: vi.fn(),
}));

describe('Alerts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    const { listAlertChannels, getAlertsConfig } = require('../services/api');
    listAlertChannels.mockReturnValue(new Promise(() => {}));
    getAlertsConfig.mockResolvedValue({ escalation: { consecutiveFailures: 1 }, reminders: { maxReminders: 3, intervalMinutes: 15 }, channels: [] });

    render(<Alerts />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows heading and save button', async () => {
    const { listAlertChannels, getAlertsConfig } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);
    getAlertsConfig.mockResolvedValue({ escalation: { consecutiveFailures: 1 }, reminders: { maxReminders: 3, intervalMinutes: 15 }, channels: [] });

    render(<Alerts />);
    await waitFor(() => {
      expect(screen.getByText('Alerts')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
    });
  });

  it('shows alert configuration sections', async () => {
    const { listAlertChannels, getAlertsConfig } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);
    getAlertsConfig.mockResolvedValue({ escalation: { consecutiveFailures: 1 }, reminders: { maxReminders: 3, intervalMinutes: 15 }, channels: [] });

    render(<Alerts />);
    await waitFor(() => {
      expect(screen.getByText('Escalation')).toBeInTheDocument();
      expect(screen.getByText('Reminders')).toBeInTheDocument();
      expect(screen.getByText('Alert Channels')).toBeInTheDocument();
    });
  });

  it('shows empty channels message when no channels configured', async () => {
    const { listAlertChannels, getAlertsConfig } = require('../services/api');
    listAlertChannels.mockResolvedValue([]);
    getAlertsConfig.mockResolvedValue({ escalation: { consecutiveFailures: 1 }, reminders: { maxReminders: 3, intervalMinutes: 15 }, channels: [] });

    render(<Alerts />);
    await waitFor(() => {
      expect(screen.getByText(/No channels configured/i)).toBeInTheDocument();
    });
  });
});
