"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { idSchema, normalizeShare } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail, type ActionResult } from "@/lib/utils";
import { todayISO } from "@/lib/format";
import {
  ALLOWED_DOC_TYPES,
  childDateSchema,
  childSchema,
  feeSchema,
  MAX_DOC_BYTES,
  type ChildDateInput,
  type ChildInput,
  type FeeInput,
} from "./schema";

const BUCKET = "child-docs";

function refresh(childId?: string) {
  revalidatePath("/children");
  if (childId) revalidatePath(`/children/${childId}`);
  revalidatePath("/calendar");
  revalidatePath("/");
}

async function guard() {
  return !!(await checkModule("children", "edit"));
}

// --- Child -----------------------------------------------------------------
export async function saveChildAction(input: ChildInput): Promise<ActionResult<{ id: string }>> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = normalizeShare(parsed.data);
  if (values.profile_id && !idSchema.safeParse(values.profile_id).success) return fail("Invalid account.");
  const res = await saveRow("children", id, values);
  if (res.ok) refresh(res.data?.id);
  return res;
}

export async function deleteChildAction(id: string): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const supabase = await createClient();
  // Remove stored documents first (rows cascade with the child).
  const { data: docs } = await supabase.from("child_documents").select("file_path").eq("child_id", id);
  const paths = (docs ?? []).map((d) => d.file_path).filter(Boolean) as string[];
  const res = await deleteRow("children", id);
  if (!res.ok) return res;
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
  refresh();
  redirect("/children");
}

// --- Fees --------------------------------------------------------------------
export async function saveFeeAction(input: FeeInput): Promise<ActionResult<{ id: string }>> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = feeSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...v } = parsed.data;
  const values = { ...v, paid_on: v.is_paid ? (v.paid_on ?? todayISO()) : null };
  const res = await saveRow("child_fees", id, values);
  if (res.ok) refresh(v.child_id);
  return res;
}

export async function toggleFeePaidAction(id: string, paid: boolean): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await saveRow("child_fees", id, { is_paid: paid, paid_on: paid ? todayISO() : null });
  if (res.ok) refresh();
  return res.ok ? { ok: true } : res;
}

export async function deleteFeeAction(id: string): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("child_fees", id);
  if (res.ok) refresh();
  return res;
}

// --- Important dates --------------------------------------------------------
export async function saveChildDateAction(input: ChildDateInput): Promise<ActionResult<{ id: string }>> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = childDateSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = parsed.data;
  const res = await saveRow("child_dates", id, values);
  if (res.ok) refresh(values.child_id);
  return res;
}

export async function deleteChildDateAction(id: string): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("child_dates", id);
  if (res.ok) refresh();
  return res;
}

// --- Documents --------------------------------------------------------------
const docMeta = z.object({
  child_id: idSchema,
  title: z.string().trim().min(1, "Give the document a title").max(100),
  notes: z.string().trim().max(500).optional(),
});

function safeFileName(name: string) {
  return name.replace(/[^\w.\-]+/g, "_").slice(-80) || "file";
}

export async function uploadDocumentAction(formData: FormData): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = docMeta.safeParse({
    child_id: formData.get("child_id"),
    title: formData.get("title"),
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");

  const file = formData.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile) {
    if (file.size > MAX_DOC_BYTES) return fail("File is larger than 10 MB.");
    if (!ALLOWED_DOC_TYPES.includes(file.type)) return fail("Use PDF, image, Word, Excel or text files.");
  }

  const supabase = await createClient();
  let path: string | null = null;
  if (hasFile) {
    path = `${parsed.data.child_id}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) return fail(/row-level|policy|unauthor/i.test(upErr.message) ? "You can't add documents for this child." : upErr.message);
  }

  const { error } = await supabase.from("child_documents").insert({
    child_id: parsed.data.child_id,
    title: parsed.data.title,
    notes: parsed.data.notes || null,
    file_path: path,
    file_name: hasFile ? file.name : null,
    mime_type: hasFile ? file.type : null,
    size_bytes: hasFile ? file.size : null,
  });
  if (error) {
    if (path) await supabase.storage.from(BUCKET).remove([path]);
    return fail(dbError(error));
  }
  refresh(parsed.data.child_id);
  return { ok: true };
}

export async function deleteDocumentAction(id: string): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const supabase = await createClient();
  const { data: doc } = await supabase.from("child_documents").select("file_path, child_id").eq("id", id).maybeSingle();
  const res = await deleteRow("child_documents", id);
  if (res.ok && doc?.file_path) await supabase.storage.from(BUCKET).remove([doc.file_path]);
  if (res.ok) refresh(doc?.child_id);
  return res;
}
