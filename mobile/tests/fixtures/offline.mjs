import { shiftDay } from "../../src/lib/live-data.ts";
export const OWNER = "00000000-0000-4000-8000-000000000001";
export const OTHER = "00000000-0000-4000-8000-000000000002";
export const AREA = "00000000-0000-4000-8000-000000000010";
export const SECOND = "00000000-0000-4000-8000-000000000020";
export const NOW = Date.parse("2026-12-04T12:00:00Z");
export function fixture(owner = OWNER) {
  const card = (offset, type = "question") => ({
    card_id: `00000000-0000-4000-8000-${String(offset + 100).padStart(12, "0")}`,
    area_id: AREA,
    version: 1,
    day: shiftDay("2026-12-04", offset),
    type,
    layer: "technical",
    widget_text: `Card ${offset}`,
    body: "Explicação restrita",
    locked: false,
    question: type === "question" ? { options: ["A", "B"], answer: 1 } : null,
    source_url: "https://example.com",
    source_label: "Fonte",
    fact_date: null,
    community_updated: false,
    my_rating: null,
    favorited: false,
  });
  const cards = Array.from({ length: 16 }, (_, i) => card(i - 2));
  const favorites = [
    { ...card(-1), day: null, saved_at: "2026-12-03T12:00:00Z" },
    { ...card(-4), day: null, saved_at: "2026-11-30T12:00:00Z" },
    {
      ...card(-1, "term"),
      card_id: "00000000-0000-4000-8000-000000000777",
      area_id: SECOND,
      day: null,
      saved_at: "2026-12-03T12:00:00Z",
    },
  ];
  const snapshot = {
    profile: {
      id: owner,
      relationship: "works",
      locale: "pt-BR",
      country: "BR",
      timezone: "America/Sao_Paulo",
    },
    professions: [
      {
        id: AREA,
        slug: "software",
        name_key: "area.software",
        group_key: "technology",
        layer: "full",
      },
      {
        id: SECOND,
        slug: "design",
        name_key: "area.ux_ui",
        group_key: "design",
        layer: "full",
      },
    ],
    follows: [
      {
        area_id: AREA,
        started_on: "2026-11-01",
        created_at: "2026-11-01T12:00Z",
      },
      {
        area_id: SECOND,
        started_on: "2026-11-02",
        created_at: "2026-11-02T12:00Z",
      },
    ],
    cards: [card(-30, "term"), ...cards.filter((c) => c.day <= "2026-12-04")],
    favorites,
    today: "2026-12-04",
    from: "2026-11-04",
  };
  const bundle = {
    user_id: owner,
    area_id: AREA,
    primary_area_id: AREA,
    timezone: "America/Sao_Paulo",
    locale: "pt-BR",
    country: "BR",
    today: "2026-12-04",
    generated_at: new Date(NOW).toISOString(),
    valid_until: "2026-12-18T03:00:00Z",
    premium_until: "2026-12-06T03:00:00Z",
    cards,
    favorites,
  };
  return { snapshot, bundle };
}
export function memory() {
  const values = new Map();
  return {
    values,
    getItem: async (k) => values.get(k) ?? null,
    setItem: async (k, v) => {
      values.set(k, v);
    },
    removeItem: async (k) => {
      values.delete(k);
    },
  };
}
