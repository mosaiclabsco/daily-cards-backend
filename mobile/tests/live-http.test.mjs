import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { createLiveRepository } from "../src/lib/live-data.ts";
const base = process.env.ACCOUNT_SIMULATION_URL;
test(
  "perfil e feedback através do SDK real e da simulação HTTP, com tokens isolados",
  { skip: !base },
  async () => {
    const offset = (await (await fetch(`${base}/test/requests`)).json()).length;
    const client = createClient(base, "synthetic-publishable-key", {
      db: { schema: "dailycards" },
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: "Bearer account-B-token" } },
    });
    const a = "00000000-0000-4000-8000-000000000001";
    const b = "00000000-0000-4000-8000-000000000002";
    const repoA = createLiveRepository(client, a, "account-A-token");
    const repoB = createLiveRepository(client, b, "account-B-token");
    const [dataA, dataB] = await Promise.all([repoA.load(), repoB.load()]);
    assert.equal(dataA.profile.id, a);
    assert.equal(dataB.profile.id, b);
    assert.deepEqual(dataA.cards, []);
    assert.deepEqual(dataB.favorites, []);
    await repoA.enroll(dataA.professions[0].id, "studies", "America/Sao_Paulo");
    const card = "00000000-0000-4000-8000-000000000020";
    await repoA.rate(card, 5);
    assert.equal(await repoA.favorite(card), true);
    assert.equal(
      await repoA.report(card, {
        category: "context",
        text: "Contexto",
        source: "RFC 9110",
      }),
      card,
    );
    await assert.rejects(
      () => repoB.favorite("denied"),
      (e) => e.code === "42501",
    );
    const requests = (await (await fetch(`${base}/test/requests`)).json())
      .slice(offset)
      .filter((r) => r.path.startsWith("/rest/v1/"));
    assert.ok(requests.every((r) => r.schema === "dailycards"));
    assert.equal(
      requests.filter((r) => r.path.endsWith("/toggle_favorite")).length,
      2,
    );
    assert.ok(
      requests
        .filter(
          (r) =>
            r.path.endsWith("/rate_card") || r.path.endsWith("/report_card"),
        )
        .every((r) => r.fixtureIdentity === "A"),
    );
    assert.ok(
      requests.every(
        (r) =>
          !r.payload ||
          (!Object.hasOwn(r.payload, "user_id") &&
            !Object.hasOwn(r.payload, "plan")),
      ),
    );
    client.auth.stopAutoRefresh();
  },
);
