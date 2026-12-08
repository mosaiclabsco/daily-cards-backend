import {
  correctionError,
  type CorrectionInput,
  type Relationship,
} from "./preview-model.ts";
type DataClient = Pick<
  NonNullable<typeof import("./supabase").supabase>,
  "from" | "rpc"
>;

export type Profession = {
  id: string;
  slug: string;
  name_key: string;
  group_key: string;
  layer: "full" | "career";
};
export type Profile = {
  id: string;
  relationship: Relationship | null;
  locale: string;
  country: string;
  timezone: string;
};
export type Follow = {
  area_id: string;
  started_on: string;
  created_at: string;
};
export type LiveCard = {
  card_id: string;
  area_id: string;
  version: number;
  day: string | null;
  type: "term" | "tip" | "question" | "trend";
  layer: "technical" | "career";
  widget_text: string;
  body: string | null;
  locked: boolean;
  question: { options: string[]; answer: number } | null;
  source_url: string;
  source_label: string;
  fact_date: string | null;
  community_updated: boolean;
  my_rating: number | null;
  favorited: boolean;
};
export type Snapshot = {
  profile: Profile | null;
  professions: Profession[];
  follows: Follow[];
  cards: LiveCard[];
  favorites: LiveCard[];
  today: string;
  from: string;
};
export const cardKey = (card: LiveCard) => `${card.card_id}:${card.version}`;
export function localDay(timezone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function shiftDay(day: string, offset: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function safeSource(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !!url.hostname &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}
export function parseCards(raw: unknown): LiveCard[] {
  if (!Array.isArray(raw)) throw new Error("invalid_response");
  return raw.map((value) => {
    const c = value as LiveCard;
    if (
      !c ||
      typeof c.card_id !== "string" ||
      typeof c.area_id !== "string" ||
      !Number.isInteger(c.version) ||
      c.version < 1 ||
      !["term", "tip", "question", "trend"].includes(c.type) ||
      typeof c.widget_text !== "string" ||
      typeof c.source_url !== "string" ||
      typeof c.source_label !== "string" ||
      typeof c.locked !== "boolean" ||
      !(c.body === null || typeof c.body === "string") ||
      !(c.day === null || typeof c.day === "string")
    )
      throw new Error("invalid_response");
    if (
      c.type === "question" &&
      (!c.question ||
        !Array.isArray(c.question.options) ||
        c.question.options.length < 2 ||
        !c.question.options.every((x) => typeof x === "string") ||
        !Number.isInteger(c.question.answer) ||
        c.question.answer < 0 ||
        c.question.answer >= c.question.options.length)
    )
      throw new Error("invalid_response");
    // Locked explanations never enter the view model, even if a malformed response includes one.
    return { ...c, body: c.locked ? null : c.body };
  });
}
async function unwrap<T>(
  request: PromiseLike<{ data: T; error: unknown }>,
): Promise<T> {
  const response = await request;
  const { data, error } = response;
  if (error)
    throw {
      ...(typeof error === "object" ? error : {}),
      status: (response as { status?: number }).status ?? 0,
    };
  return data;
}

// Each repository captures one bearer. A pending request cannot switch identity after logout/login.
export function createLiveRepository(
  client: DataClient,
  userId: string,
  bearer: string,
) {
  const rpc = (name: string, args = {}) =>
    client.rpc(name, args).setHeader("Authorization", `Bearer ${bearer}`);
  const table = (name: string, columns: string) =>
    client
      .from(name)
      .select(columns)
      .setHeader("Authorization", `Bearer ${bearer}`);
  const track = async (area: string, from: string, to: string) =>
    parseCards(
      await unwrap(rpc("get_track", { p_area: area, p_from: from, p_to: to })),
    );
  return {
    track,
    async offlineBundle(area: string) {
      return await unwrap(rpc("get_offline_bundle", { p_area: area }));
    },
    async load(): Promise<Snapshot> {
      const [profile, areas, countries, follows] = (await Promise.all([
        unwrap(
          table("profiles", "id,relationship,locale,country,timezone")
            .eq("id", userId)
            .maybeSingle(),
        ),
        unwrap(
          table("areas", "id,slug,name_key,group_key")
            .eq("active", true)
            .eq("kind", "profession")
            .order("sort")
            .order("id"),
        ),
        unwrap(table("area_countries", "area_id,layer").eq("country", "BR")),
        unwrap(
          table("user_areas", "area_id,started_on,created_at")
            .eq("user_id", userId)
            .order("created_at")
            .order("area_id"),
        ),
      ])) as unknown as [
        Profile | null,
        Omit<Profession, "layer">[],
        { area_id: string; layer: Profession["layer"] }[],
        Follow[],
      ];
      const professions = areas.flatMap((area) => {
        const country = countries.find((c) => c.area_id === area.id);
        return country ? [{ ...area, layer: country.layer }] : [];
      });
      const today = localDay(profile?.timezone ?? "America/Sao_Paulo");
      const from = follows[0]
        ? [follows[0].started_on, shiftDay(today, -30)].sort().at(-1)!
        : today;
      const [cards, favorites] =
        profile && follows[0]
          ? await Promise.all([
              track(follows[0].area_id, from, today),
              unwrap(rpc("list_favorites")).then(parseCards),
            ])
          : [[], []];
      return { profile, professions, follows, cards, favorites, today, from };
    },
    async enroll(area: string, relationship: Relationship, timezone: string) {
      await unwrap(
        rpc("save_profile", {
          p_relationship: relationship,
          p_locale: "pt-BR",
          p_country: "BR",
          p_timezone: timezone,
        }),
      );
      await unwrap(rpc("follow_area", { p_area: area }));
    },
    async saveProfile(relationship: Relationship | null, profile: Profile) {
      await unwrap(
        rpc("save_profile", {
          p_relationship: relationship,
          p_locale: profile.locale,
          p_country: profile.country,
          p_timezone: profile.timezone,
        }),
      );
    },
    async rate(card: string, score: number) {
      if (!Number.isInteger(score) || score < 1 || score > 5)
        throw new Error("invalid_score");
      await unwrap(rpc("rate_card", { p_card: card, p_score: score }));
    },
    async favorite(card: string) {
      return (await unwrap(
        rpc("toggle_favorite", { p_card: card }),
      )) as boolean;
    },
    async report(card: string, input: CorrectionInput) {
      if (correctionError(input)) throw new Error("invalid_report");
      const id = await unwrap(
        rpc("report_card", {
          p_card: card,
          p_category: input.category,
          p_text: input.text.trim(),
          p_source: input.source.trim(),
        }),
      );
      if (typeof id !== "string") throw new Error("invalid_response");
      return id;
    },
  };
}
export type LiveRepository = ReturnType<typeof createLiveRepository>;
