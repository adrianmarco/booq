"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Search, Download, Mail, Phone, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingText } from "@/components/motion/motion-primitives";
import { downloadCsv, formatCurrency } from "@/lib/utils";

interface CustomersClientProps {
  business: { id: string; currency: string };
  canManage: boolean;
  initialCustomers: any[];
  bookings: any[];
}

export function CustomersClient({
  business,
  canManage,
  initialCustomers,
  bookings,
}: CustomersClientProps) {
  const [customers, setCustomers] = useState(initialCustomers);
  const [search, setSearch] = useState("");
  const [segment, setSegment] = useState<"all" | "repeat" | "new">("all");
  const [selected, setSelected] = useState<any | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  const enriched = useMemo(() => {
    return customers.map((c) => {
      const custBookings = bookings.filter((b) => b.customer_id === c.id);
      const completed = custBookings.filter((b) => b.status === "completed").length;
      const totalSpent = custBookings
        .filter((b) => b.status !== "cancelled")
        .reduce((acc, b) => acc + (b.total_price_cents || 0), 0);
      return {
        ...c,
        bookingCount: custBookings.length,
        completedCount: completed,
        totalSpent,
        history: custBookings,
      };
    });
  }, [customers, bookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((c) => {
      if (segment === "repeat" && c.bookingCount < 2) return false;
      if (segment === "new" && c.bookingCount > 1) return false;
      if (q) {
        const hay = `${c.full_name} ${c.email} ${c.phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, search, segment]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("customers")
        .insert({
          business_id: business.id,
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          notes: notes.trim(),
        })
        .select("*")
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      setCustomers((prev) => [data, ...prev]);
      setCreateOpen(false);
      setFullName("");
      setEmail("");
      setPhone("");
      setNotes("");
      toast.success("Customer added");
    } finally {
      setSaving(false);
    }
  }

  async function saveNotes() {
    if (!selected) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("customers")
      .update({ notes: notesDraft })
      .eq("id", selected.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setCustomers((prev) =>
      prev.map((c) => (c.id === selected.id ? { ...c, notes: notesDraft } : c))
    );
    setSelected((prev: any) => ({ ...prev, notes: notesDraft }));
    toast.success("Customer notes updated");
  }

  function exportCsv() {
    downloadCsv(
      `booq-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Full Name", "Email", "Phone", "Total Bookings", "Completed", "Total Spend", "Created At"],
      filtered.map((c) => [
        c.full_name,
        c.email,
        c.phone,
        c.bookingCount,
        c.completedCount,
        (c.totalSpent / 100).toFixed(2),
        c.created_at,
      ])
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Customers"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Your private, business-isolated customer directory and booking history.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          {canManage && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Add Customer
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#69766B]" />
          <Input
            className="pl-9"
            placeholder="Search by name, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="inline-flex rounded-[9px] border border-[#E3E9E1] bg-white p-0.5 text-xs">
          {(
            [
              { id: "all", label: "All Customers" },
              { id: "repeat", label: "Returning (2+)" },
              { id: "new", label: "First-Time" },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSegment(s.id)}
              className={`rounded-[7px] px-3 py-1.5 font-semibold cursor-pointer ${
                segment === s.id
                  ? "bg-[#245C35] text-white"
                  : "text-[#69766B] hover:text-[#17251B]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No customers found"
                description="Customers are created automatically when they book online, or you can add them manually."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E3E9E1] bg-[#F7F9F6] text-xs font-semibold uppercase text-[#69766B]">
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Bookings</th>
                    <th className="px-4 py-3">Total Spend</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E9E1]">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-[#F7F9F6]/70">
                      <td className="px-4 py-3 font-semibold text-[#17251B]">
                        {c.full_name}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#69766B]">
                        {c.email && (
                          <div className="flex items-center gap-1">
                            <Mail className="h-3 w-3" /> {c.email}
                          </div>
                        )}
                        {c.phone && (
                          <div className="flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {c.phone}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-[#17251B]">
                          {c.bookingCount}
                        </span>{" "}
                        <span className="text-xs text-[#69766B]">
                          ({c.completedCount} completed)
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#245C35]">
                        {formatCurrency(c.totalSpent, business.currency)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#69766B]">
                        {new Date(c.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelected(c);
                            setNotesDraft(c.notes || "");
                          }}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Customer Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Customer"
        maxWidth="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>Full Name *</Label>
            <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save Customer
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.full_name || "Customer"}
        description={`${selected?.email || ""} ${selected?.phone ? `· ${selected.phone}` : ""}`}
        maxWidth="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-[10px] bg-[#F7F9F6] p-3 text-center">
                <p className="text-xs text-[#69766B]">Total Bookings</p>
                <p className="mt-1 font-heading text-xl font-extrabold text-[#17251B]">
                  {selected.bookingCount}
                </p>
              </div>
              <div className="rounded-[10px] bg-[#F7F9F6] p-3 text-center">
                <p className="text-xs text-[#69766B]">Completed</p>
                <p className="mt-1 font-heading text-xl font-extrabold text-[#17251B]">
                  {selected.completedCount}
                </p>
              </div>
              <div className="rounded-[10px] bg-[#EAF2E6] p-3 text-center">
                <p className="text-xs text-[#245C35]">Total Spend</p>
                <p className="mt-1 font-heading text-xl font-extrabold text-[#245C35]">
                  {formatCurrency(selected.totalSpent, business.currency)}
                </p>
              </div>
            </div>

            {canManage && (
              <div className="space-y-2">
                <Label>Customer Notes</Label>
                <Textarea
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                />
                <Button size="sm" variant="outline" onClick={saveNotes}>
                  Save Notes
                </Button>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#69766B]">
                Booking History
              </p>
              {selected.history.length === 0 ? (
                <p className="text-xs text-[#69766B]">No appointments yet.</p>
              ) : (
                <ul className="divide-y divide-[#E3E9E1] rounded-[10px] border border-[#E3E9E1]">
                  {selected.history.map((b: any) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#17251B]">
                          {b.service?.name || "Appointment"} ({b.reference})
                        </p>
                        <p className="text-[#69766B]">
                          {new Date(b.start_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#245C35]">
                          {formatCurrency(b.total_price_cents, b.currency)}
                        </p>
                        <p className="capitalize text-[#69766B]">{b.status}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
