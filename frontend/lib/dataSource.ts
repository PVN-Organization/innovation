/**
 * Selects where the frontend reads and writes data.
 * - "api" (default): the FastAPI backend at NEXT_PUBLIC_API_URL.
 * - "supabase": Supabase directly, for the serverless demo deployment.
 */
export const isSupabaseMode = process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase";
