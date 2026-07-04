import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { shareArticle } from "../ArticleCard";

const mockArticle = {
  title: "Test Article",
  url: "https://example.com/article",
  published_at: "2026-01-01T10:00:00Z",
};

describe("ArticleCard shareArticle error handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    delete global.navigator;
  });

  test("handles clipboard.writeText rejection without throwing", async () => {
    global.navigator = {
      clipboard: {
        writeText: vi.fn().mockRejectedValueOnce(new Error("Clipboard not available")),
      },
    };

    await expect(shareArticle(mockArticle)).resolves.toBeUndefined();

    expect(global.navigator.clipboard.writeText).toHaveBeenCalledWith(mockArticle.url);
  });

  test("handles navigator.share properly when available", async () => {
    const mockShare = vi.fn().mockResolvedValueOnce(undefined);

    global.navigator = {
      share: mockShare,
    };

    await shareArticle(mockArticle);

    expect(mockShare).toHaveBeenCalledWith({
      title: mockArticle.title,
      url: mockArticle.url,
    });
  });

  test("handles navigator.share rejection (user cancellation) without throwing", async () => {
    const mockShare = vi.fn().mockRejectedValueOnce(new Error("User cancelled"));

    global.navigator = {
      share: mockShare,
    };

    await expect(shareArticle(mockArticle)).resolves.toBeUndefined();

    expect(mockShare).toHaveBeenCalled();
  });

  test("handles clipboard.writeText success with alert", async () => {
    const mockAlert = vi.fn();
    global.alert = mockAlert;

    global.navigator = {
      clipboard: {
        writeText: vi.fn().mockResolvedValueOnce(undefined),
      },
    };

    await shareArticle(mockArticle);

    expect(global.navigator.clipboard.writeText).toHaveBeenCalledWith(mockArticle.url);
    expect(mockAlert).toHaveBeenCalledWith("Link copiado!");
  });

  test("handles permission denied on clipboard", async () => {
    global.navigator = {
      clipboard: {
        writeText: vi.fn().mockRejectedValueOnce(
          new DOMException("Clipboard permission denied", "NotAllowedError")
        ),
      },
    };

    await expect(shareArticle(mockArticle)).resolves.toBeUndefined();

    expect(global.navigator.clipboard.writeText).toHaveBeenCalledWith(mockArticle.url);
  });
});
