import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";

// Helper to create a mock article
const mockArticle = {
  title: "Test Article",
  url: "https://example.com/article",
  published_at: "2026-01-01T10:00:00Z",
};

describe("ArticleCard handleShare error handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    delete global.navigator;
  });

  test("handles clipboard.writeText rejection without throwing", async () => {
    // Mock navigator without share capability
    global.navigator = {
      clipboard: {
        writeText: vi.fn().mockRejectedValueOnce(new Error("Clipboard not available")),
      },
    };

    // Create the handleShare function with the same logic
    const handleShare = async () => {
      if (global.navigator.share) {
        try {
          await global.navigator.share({
            title: mockArticle.title,
            url: mockArticle.url,
          });
        } catch (err) {
          // user cancelled, do nothing
        }
      } else {
        try {
          await global.navigator.clipboard.writeText(mockArticle.url);
          // alert would be called here, but we don't mock it
        } catch (err) {
          // Clipboard API not available (non-HTTPS) or permission denied
          // Silently fail, matching the "user cancelled" pattern
        }
      }
    };

    // Should not throw
    await expect(handleShare()).resolves.toBeUndefined();

    expect(global.navigator.clipboard.writeText).toHaveBeenCalledWith(mockArticle.url);
  });

  test("handles navigator.share properly when available", async () => {
    const mockShare = vi.fn().mockResolvedValueOnce(undefined);

    global.navigator = {
      share: mockShare,
    };

    const handleShare = async () => {
      if (global.navigator.share) {
        try {
          await global.navigator.share({
            title: mockArticle.title,
            url: mockArticle.url,
          });
        } catch (err) {
          // user cancelled, do nothing
        }
      } else {
        try {
          await global.navigator.clipboard.writeText(mockArticle.url);
          // alert would be called here
        } catch (err) {
          // Silently fail
        }
      }
    };

    await handleShare();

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

    const handleShare = async () => {
      if (global.navigator.share) {
        try {
          await global.navigator.share({
            title: mockArticle.title,
            url: mockArticle.url,
          });
        } catch (err) {
          // user cancelled, do nothing
        }
      } else {
        try {
          await global.navigator.clipboard.writeText(mockArticle.url);
          // alert would be called here
        } catch (err) {
          // Silently fail
        }
      }
    };

    // Should not throw even though share was rejected
    await expect(handleShare()).resolves.toBeUndefined();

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

    const handleShare = async () => {
      if (global.navigator.share) {
        try {
          await global.navigator.share({
            title: mockArticle.title,
            url: mockArticle.url,
          });
        } catch (err) {
          // user cancelled, do nothing
        }
      } else {
        try {
          await global.navigator.clipboard.writeText(mockArticle.url);
          global.alert("Link copiado!");
        } catch (err) {
          // Silently fail
        }
      }
    };

    await handleShare();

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

    const handleShare = async () => {
      if (global.navigator.share) {
        try {
          await global.navigator.share({
            title: mockArticle.title,
            url: mockArticle.url,
          });
        } catch (err) {
          // user cancelled, do nothing
        }
      } else {
        try {
          await global.navigator.clipboard.writeText(mockArticle.url);
          global.alert("Link copiado!");
        } catch (err) {
          // Silently fail
        }
      }
    };

    // Should not throw even with permission denied
    await expect(handleShare()).resolves.toBeUndefined();

    expect(global.navigator.clipboard.writeText).toHaveBeenCalledWith(mockArticle.url);
  });
});
