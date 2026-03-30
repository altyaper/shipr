import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "../../test/test-utils";
import ApiKeysPage from "./ApiKeysPage";

vi.mock("../../services/api");

const { listApiKeys } = await import("../../services/api");

describe("ApiKeysPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders API Keys heading", () => {
    vi.mocked(listApiKeys).mockResolvedValue([]);
    render(<ApiKeysPage />);
    expect(screen.getByText("API Keys")).toBeInTheDocument();
  });

  it("shows loading state initially", () => {
    vi.mocked(listApiKeys).mockReturnValue(new Promise(() => {})); // never resolves
    render(<ApiKeysPage />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows create button", async () => {
    vi.mocked(listApiKeys).mockResolvedValue([]);
    render(<ApiKeysPage />);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /create api key/i })).toBeInTheDocument();
    });
  });

  it("shows table of keys when data exists", async () => {
    vi.mocked(listApiKeys).mockResolvedValue([
      {
        hashId: "key1",
        name: "Test Key",
        keyPrefix: "sk_test",
        createdAt: "2024-01-01T00:00:00Z",
      },
    ]);

    render(<ApiKeysPage />);

    await waitFor(() => {
      expect(screen.getByText("Test Key")).toBeInTheDocument();
      expect(screen.getByText("sk_test...")).toBeInTheDocument();
    });
  });

  it("shows empty state when no keys exist", async () => {
    vi.mocked(listApiKeys).mockResolvedValue([]);
    render(<ApiKeysPage />);

    await waitFor(() => {
      expect(screen.getByText("No API keys yet")).toBeInTheDocument();
    });
  });
});
