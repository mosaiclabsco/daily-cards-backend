import { beforeEach, expect, it, vi } from "vitest";
const { getUser, rpc, createBearerClient } = vi.hoisted(() => {
  const getUser = vi.fn();
  const rpc = vi.fn();
  return { getUser, rpc, createBearerClient: vi.fn(() => ({ auth: { getUser }, rpc })) };
});
vi.mock("@/lib/supabase/server", () => ({ createBearerClient }));
import { POST } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "self" } }, error: null });
  rpc.mockResolvedValue({ error: null });
});
it("nega sem bearer antes de criar cliente", async () => {
  expect(
    (await POST(new Request("https://example.test/api/account/delete", { method: "POST" }))).status,
  ).toBe(401);
  expect(createBearerClient).not.toHaveBeenCalled();
});
it("nega token rejeitado sem chamar exclusão", async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: { message: "invalid" } });
  expect(
    (
      await POST(
        new Request("https://example.test/api/account/delete", {
          method: "POST",
          headers: { authorization: "Bearer synthetic" },
        }),
      )
    ).status,
  ).toBe(401);
  expect(rpc).not.toHaveBeenCalled();
});
it("ignora identidade no corpo e usa RPC sem parâmetros sob o bearer validado", async () => {
  const response = await POST(
    new Request("https://example.test/api/account/delete", {
      method: "POST",
      headers: { authorization: "Bearer synthetic" },
      body: JSON.stringify({ user_id: "other" }),
    }),
  );
  expect(response.status).toBe(204);
  expect(createBearerClient).toHaveBeenCalledWith("synthetic");
  expect(getUser).toHaveBeenCalledWith("synthetic");
  expect(rpc).toHaveBeenCalledExactlyOnceWith("delete_account");
});
it("não confirma exclusão se a RPC falhar", async () => {
  rpc.mockResolvedValue({ error: { message: "db" } });
  expect(
    (
      await POST(
        new Request("https://example.test/api/account/delete", {
          method: "POST",
          headers: { authorization: "Bearer synthetic" },
        }),
      )
    ).status,
  ).toBe(500);
});
