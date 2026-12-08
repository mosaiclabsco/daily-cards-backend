import { beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  profile: vi.fn(),
  upsert: vi.fn(),
  fetchSubscriber: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (name: string) => {
      if (name === "revenuecat_events")
        return {
          upsert: () => ({ select: async () => ({ data: [{ id: "event" }], error: null }) }),
          delete: () => ({ eq: mock.remove }),
        };
      if (name === "profiles")
        return { select: () => ({ eq: () => ({ maybeSingle: mock.profile }) }) };
      if (name === "subscriptions") return { upsert: mock.upsert };
      throw Error("unexpected table");
    },
  }),
}));
vi.mock("@/lib/revenuecat", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/revenuecat")>()),
  fetchSubscriber: mock.fetchSubscriber,
}));
import { POST } from "./route";
const uid = "00000000-0000-4000-8000-000000000001";
function request() {
  return new Request("https://example.test/api/webhooks/revenuecat", {
    method: "POST",
    headers: { authorization: "Bearer synthetic-hook-secret", "content-type": "application/json" },
    body: JSON.stringify({ event: { id: "event", type: "TEST", app_user_id: uid } }),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("REVENUECAT_WEBHOOK_SECRET", "synthetic-hook-secret");
  mock.upsert.mockResolvedValue({ error: null });
  mock.fetchSubscriber.mockResolvedValue({ subscriber: {} });
  mock.remove.mockResolvedValue({ error: null });
});
it("não consulta RevenueCat nem cria assinatura para identidade de outro app ou conta excluída", async () => {
  mock.profile.mockResolvedValue({ data: null, error: null });
  expect((await POST(request())).status).toBe(200);
  expect(mock.fetchSubscriber).not.toHaveBeenCalled();
  expect(mock.upsert).not.toHaveBeenCalled();
});
it("sincroniza só quando há adesão ao Daily Cards", async () => {
  mock.profile.mockResolvedValue({ data: { id: uid }, error: null });
  expect((await POST(request())).status).toBe(200);
  expect(mock.fetchSubscriber).toHaveBeenCalledWith(uid);
  expect(mock.upsert).toHaveBeenCalledOnce();
});
it("falha ao consultar adesão permite retry sem conceder assinatura", async () => {
  mock.profile.mockResolvedValue({ data: null, error: { message: "db error" } });
  expect((await POST(request())).status).toBe(500);
  expect(mock.remove).toHaveBeenCalledWith("id", "event");
  expect(mock.upsert).not.toHaveBeenCalled();
});
