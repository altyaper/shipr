import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '../test/test-utils';
import { listAlertChannels, listEnvVariables } from '../services/api';
import Playground from './Playground';

// Mock API
vi.mock('../services/api');

// Mock hooks
vi.mock('../hooks/useRunCheck', () => ({
  useRunCheck: () => ({
    submit: vi.fn(),
    reset: vi.fn(),
    logs: '',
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
  websocketService: {
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
  },
  checkWebSocketService: {
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
  },
}));

// Mock Monaco editor
vi.mock('@monaco-editor/react', () => ({
  default: (props: any) => <div data-testid="monaco-editor">{props.value}</div>,
  __esModule: true,
}));

// Mock type imports
vi.mock('../types/playwright.d.ts?raw', () => ({ default: '' }));
vi.mock('../types/node.d.ts?raw', () => ({ default: '' }));

describe('Playground', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);
    vi.mocked(listEnvVariables).mockResolvedValue([]);

    render(<Playground />);
    expect(screen.getByPlaceholderText('Untitled Check')).toBeInTheDocument();
  });

  it('shows run button', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);
    vi.mocked(listEnvVariables).mockResolvedValue([]);

    render(<Playground />);
    expect(screen.getByRole('button', { name: /schedule now/i })).toBeInTheDocument();
  });

  it('shows save button', async () => {
    vi.mocked(listAlertChannels).mockResolvedValue([]);
    vi.mocked(listEnvVariables).mockResolvedValue([]);

    render(<Playground />);
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
  });
});
