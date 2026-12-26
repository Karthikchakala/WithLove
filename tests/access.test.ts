import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
const { isOwner } = await import("@/lib/auth");
const { photoType } = await import("@/lib/photos");

const owner = { email: "Me@Gmail.com", email_confirmed_at: "2026-01-01", app_metadata: { providers: ["google"] } };

describe("owner check", () => {
  it("accepts only the owner's confirmed Google account", () => {
    expect(isOwner(owner, "me@gmail.com")).toBe(true);
    expect(isOwner({ ...owner, email: "other@gmail.com" }, "me@gmail.com")).toBe(false);
    expect(isOwner({ ...owner, email_confirmed_at: undefined }, "me@gmail.com")).toBe(false);
    expect(isOwner({ ...owner, app_metadata: { providers: ["email"] } }, "me@gmail.com")).toBe(false);
    expect(isOwner({ ...owner, app_metadata: { providers: ["google", "email"] } }, "me@gmail.com")).toBe(false);
    expect(isOwner({ ...owner, app_metadata: {} }, "me@gmail.com")).toBe(false);
    expect(isOwner(null, "me@gmail.com")).toBe(false);
  });
  it("lets no one in if the owner's address isn't set", () => {
    expect(isOwner({ ...owner, email: "" }, "")).toBe(false);
  });
});

describe("photo check", () => {
  it("goes by the file's contents", () => {
    const bytes = (text: string) => new TextEncoder().encode(text);
    expect(photoType(bytes("RIFF1234WEBPVP8 "))).toBe("webp");
    expect(photoType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(photoType(bytes("<svg onload=alert(1)>"))).toBeNull();
    expect(photoType(new Uint8Array())).toBeNull();
  });
});
