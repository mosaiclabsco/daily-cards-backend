import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import {
  createLiveRepository,
  parseCards,
  localDay,
  shiftDay,
  safeSource,
  cardKey,
} from "../src/lib/live-data.ts";
const user = "00000000-0000-4000-8000-000000000001";
const area = "00000000-0000-4000-8000-000000000002";
const card = {
  card_id: "00000000-0000-4000-8000-000000000003",
  area_id: area,
  version: 1,
  day: "2026-12-04",
  type: "question",
  layer: "technical",
  widget_text: "Pergunta",
  body: "PRIVATE explanation",
  locked: true,
  question: { options: ["A", "B"], answer: 1 },
  source_url: "https://example.com",
  source_label: "Fonte",
  fact_date: null,
  community_updated: false,
  my_rating: null,
  favorited: false,
};
function fixture(handler) {
  const requests = [];
  const client = createClient(
    "https://fixture.example.test",
    "public-fixture-key",
    {
      db: { schema: "dailycards" },
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: async (url, init) => {
          const path = new URL(url).pathname;
          const body = init?.body ? JSON.parse(init.body) : null;
          const headers = new Headers(init?.headers);
          requests.push({
            url: String(url),
            path,
            body,
            headers,
            method: init.method,
          });
          const result = handler(path, body, headers) ?? {
            status: 501,
            data: { code: "unmodelled_route" },
          };
          return new Response(
            result.status === 204 ? null : JSON.stringify(result.data),
            {
              status: result.status ?? 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        },
      },
    },
  );
  return {
    repo: createLiveRepository(client, user, "account-A-token"),
    requests,
    client,
  };
}
test("datas locais atravessam meia-noite, ano bissexto e horário de verão sem usar o fuso do servidor", () => {
  assert.equal(
    localDay("America/Sao_Paulo", new Date("2026-12-05T01:00:00Z")),
    "2026-12-04",
  );
  assert.equal(
    localDay("Asia/Tokyo", new Date("2026-12-04T16:00:00Z")),
    "2026-12-05",
  );
  assert.equal(shiftDay("2024-03-01", -1), "2024-02-29");
  assert.equal(shiftDay("2027-01-01", -1), "2026-12-31");
  assert.equal(shiftDay("2026-03-08", 1), "2026-03-09");
});
test("explicação bloqueada é descartada, pergunta mantém alternativas e versão identifica a resposta", () => {
  const parsed = parseCards([card])[0];
  assert.equal(parsed.body, null);
  assert.equal(parsed.question.answer, 1);
  assert.equal(cardKey(parsed), `${card.card_id}:1`);
  assert.equal(
    parseCards([{ ...card, locked: false }])[0].body,
    "PRIVATE explanation",
  );
  for (const malformed of [
    null,
    {},
    [null],
    [{ ...card, question: { options: ["a"], answer: 5 } }],
    [{ ...card, type: "other" }],
  ])
    assert.throws(() => parseCards(malformed));
});
test("fonte só abre HTTPS sem credenciais nem protocolos locais", () => {
  assert.equal(safeSource("https://example.com/a"), true);
  for (const value of [
    "http://example.com",
    "javascript:alert(1)",
    "file:///tmp/a",
    "https://user:pass@example.com",
    "//example.com",
  ])
    assert.equal(safeSource(value), false);
});
test("SDK envia schema e bearer capturado; mutações não aceitam plano ou identidade do formulário", async () => {
  const { repo, requests } = fixture((path) => ({
    data: path.endsWith("toggle_favorite")
      ? false
      : path.endsWith("report_card")
        ? "report-id"
        : null,
  }));
  await repo.enroll(area, "studies", "America/Sao_Paulo");
  await repo.rate(card.card_id, 4);
  assert.equal(await repo.favorite(card.card_id), false);
  await repo.report(card.card_id, {
    category: "context",
    text: " detalhe ",
    source: " RFC 9110 ",
  });
  assert.deepEqual(
    requests.map((r) => r.path.split("/").at(-1)),
    [
      "save_profile",
      "follow_area",
      "rate_card",
      "toggle_favorite",
      "report_card",
    ],
  );
  for (const r of requests) {
    assert.equal(r.headers.get("authorization"), "Bearer account-A-token");
    assert.equal(r.headers.get("content-profile"), "dailycards");
    assert.ok(!Object.hasOwn(r.body, "user_id"));
    assert.ok(!Object.hasOwn(r.body, "plan"));
  }
  assert.deepEqual(requests.at(-1).body, {
    p_card: card.card_id,
    p_category: "context",
    p_text: "detalhe",
    p_source: "RFC 9110",
  });
});
test("SDK propaga erro sem repetir favorito ou mostrar correção enviada", async () => {
  const { repo, requests } = fixture(() => ({
    status: 403,
    data: { code: "42501", message: "permission_denied" },
  }));
  await assert.rejects(
    () => repo.favorite(card.card_id),
    (e) => e.code === "42501",
  );
  assert.equal(requests.length, 1);
  await assert.rejects(
    () =>
      repo.report(card.card_id, {
        category: "incorrect",
        text: "",
        source: "",
      }),
    (e) => e.code === "42501",
  );
  assert.equal(requests.length, 2);
  await assert.rejects(() => repo.rate(card.card_id, 6));
  await assert.rejects(() =>
    repo.report(card.card_id, { category: null, text: "", source: "" }),
  );
  assert.equal(requests.length, 2);
});
test("usuário sem perfil é lido sem inscrição automática, cards ou favoritos fictícios", async () => {
  const { repo, requests } = fixture((path) => ({
    data: path.endsWith("/profiles") ? null : [],
  }));
  const data = await repo.load();
  assert.equal(data.profile, null);
  assert.deepEqual(data.cards, []);
  assert.deepEqual(data.favorites, []);
  assert.equal(requests.length, 4);
  assert.ok(requests.every((r) => r.method === "GET"));
});
test("carrega somente catálogo disponível no país, trilha seguida e favoritos retornados pelo servidor", async () => {
  const { repo, requests } = fixture((path) => ({
    data: path.endsWith("/profiles")
      ? {
          id: user,
          relationship: "works",
          locale: "pt-BR",
          country: "BR",
          timezone: "America/Sao_Paulo",
        }
      : path.endsWith("/areas")
        ? [
            {
              id: area,
              slug: "software",
              name_key: "area.software",
              group_key: "technology",
            },
            { id: "unavailable" },
          ]
        : path.endsWith("/area_countries")
          ? [{ area_id: area, layer: "full" }]
          : path.endsWith("/user_areas")
            ? [
                {
                  area_id: area,
                  started_on: "2020-01-01",
                  created_at: "2020-01-01",
                },
              ]
            : [card],
  }));
  const data = await repo.load();
  assert.equal(data.professions.length, 1);
  assert.equal(data.cards.length, 1);
  assert.equal(data.cards[0].body, null);
  assert.equal(data.favorites.length, 1);
  const request = requests.find((r) => r.path.endsWith("/get_track"));
  assert.equal(request.body.p_area, area);
  assert.equal(request.body.p_from, shiftDay(data.today, -30));
  assert.equal(request.body.p_to, data.today);
  assert.ok(
    requests
      .filter((r) => r.method === "GET")
      .every((r) => r.headers.get("accept-profile") === "dailycards"),
  );
});
test("resposta vazia é vazia; falha da trilha ou do perfil não vira amostra local", async () => {
  const { repo } = fixture(() => ({
    status: 503,
    data: { message: "offline" },
  }));
  await assert.rejects(() => repo.load());
  const empty = fixture(() => ({ data: [] }));
  assert.deepEqual(
    await empty.repo.track(area, "2026-12-01", "2026-12-04"),
    [],
  );
});
