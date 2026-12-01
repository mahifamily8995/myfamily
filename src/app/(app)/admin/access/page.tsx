import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/misc";
import { AccessGrid } from "@/features/admin/access-grid";
import { loadAccessData } from "@/features/admin/queries";

export const metadata = { title: "Module Access" };

export default async function AccessPage() {
  const { users, modules, initial } = await loadAccessData();
  return (
    <div>
      <PageHeader
        title="Module Access"
        icon={<ShieldCheck className="h-6 w-6" />}
        description="Tap a cell to switch between None → View → Edit. Viewers can never edit."
      />
      <AccessGrid users={users} modules={modules} initial={initial} />
      <div className="mt-5 rounded-xl border border-brand-100 bg-white p-4 text-sm text-slate-600">
        <p className="mb-1 font-medium text-brand-900">How access works</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>View</strong>: sees the module and any records shared with them (or with the whole
            family).
          </li>
          <li>
            <strong>Edit</strong>: can also add records, and edit/delete the ones they created.
          </li>
          <li>Each record can be Private, Family, or shared with selected people.</li>
          <li>These rules are enforced by the database (Row Level Security), not just hidden in the app.</li>
        </ul>
      </div>
    </div>
  );
}
