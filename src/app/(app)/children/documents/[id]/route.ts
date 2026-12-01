import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Opens a child document: checks access through RLS (the row must be readable),
 * then redirects to a short-lived signed URL for the private file.
 */
export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL("/login", request.url));
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("child_documents")
    .select("file_path, file_name")
    .eq("id", id)
    .maybeSingle();
  if (!doc?.file_path) return new NextResponse("Not found", { status: 404 });

  const download = request.nextUrl.searchParams.get("download") === "1";
  const { data, error } = await supabase.storage
    .from("child-docs")
    .createSignedUrl(doc.file_path, 60, download ? { download: doc.file_name ?? true } : undefined);
  if (error || !data) return new NextResponse("Not found", { status: 404 });

  return NextResponse.redirect(data.signedUrl);
}
