import { createBearerClient } from "@/lib/supabase/server";

// Exclui a adesão ao app. A identidade global de Auth pertence ao projeto compartilhado.
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return new Response("unauthorized", { status: 401 });
  const client = createBearerClient(token);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return new Response("unauthorized", { status: 401 });
  const { error: deleteError } = await client.rpc("delete_account");
  if (deleteError) return new Response("delete failed", { status: 500 });
  return new Response(null, { status: 204 });
}
