import { describe, expect, it } from "vitest";
import { detectImageMimeFromBytes } from "./image-signature";

describe("detectImageMimeFromBytes", () => {
  it("detects jpeg signatures", () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    expect(detectImageMimeFromBytes(bytes)).toBe("image/jpeg");
  });

  it("detects png signatures", () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(detectImageMimeFromBytes(bytes)).toBe("image/png");
  });

  it("returns null for unsupported bytes", () => {
    const bytes = new Uint8Array([0x00, 0x11, 0x22, 0x33]);
    expect(detectImageMimeFromBytes(bytes)).toBeNull();
  });
});
