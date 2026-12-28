"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Mail, Phone, Copy, Pencil, Trash2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge, Modal } from "@/components/ui/modal";
import { ImageUploadField } from "@/components/ui/image-upload";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingText } from "@/components/motion/motion-primitives";

interface StaffClientProps {
  businessId: string;
  canManage: boolean;
  maxStaff: number;
  initialStaff: any[];
  initialMembers: any[];
  services: Array<{ id: string; name: string }>;
  staffServices: Array<{ staff_id: string; service_id: string }>;
}

export function StaffClient({
  businessId,
  canManage,
  maxStaff,
  initialStaff,
  initialMembers,
  services,
  staffServices,
}: StaffClientProps) {
  const router = useRouter();
  const [staffList, setStaffList] = useState(initialStaff);
  const [members, setMembers] = useState(initialMembers);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("Specialist");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [roleId, setRoleId] = useState<"staff" | "manager">("staff");
  const [acceptsBookings, setAcceptsBookings] = useState(true);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

  function openCreate() {
    if (staffList.length >= maxStaff) {
      toast.error(`Your current plan allows up to ${maxStaff} staff members.`);
      return;
    }
    setEditingId(null);
    setFullName("");
    setEmail("");
    setPhone("");
    setJobTitle("Specialist");
    setAvatarUrl("");
    setBio("");
    setRoleId("staff");
    setAcceptsBookings(true);
    setSelectedServiceIds(services.map((s) => s.id));
    setModalOpen(true);
  }

  function openEdit(st: any) {
    setEditingId(st.id);
    setFullName(st.full_name);
    setEmail(st.email || "");
    setPhone(st.phone || "");
    setJobTitle(st.job_title || "Specialist");
    setAvatarUrl(st.avatar_url || "");
    setBio(st.bio || "");
    setAcceptsBookings(st.accepts_bookings);
    const linked = staffServices
      .filter((ss) => ss.staff_id === st.id)
      .map((ss) => ss.service_id);
    setSelectedServiceIds(linked);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error("Full name is required.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();

      if (editingId) {
        const { data, error } = await supabase
          .from("staff_profiles")
          .update({
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            job_title: jobTitle.trim(),
            avatar_url: avatarUrl || null,
            bio: bio.trim(),
            accepts_bookings: acceptsBookings,
          })
          .eq("id", editingId)
          .select("*")
          .single();
        if (error) {
          toast.error(error.message);
          return;
        }
        await supabase.from("staff_services").delete().eq("staff_id", editingId);
        if (selectedServiceIds.length > 0) {
          await supabase.from("staff_services").insert(
            selectedServiceIds.map((sid) => ({
              business_id: businessId,
              staff_id: editingId,
              service_id: sid,
            }))
          );
        }
        setStaffList((prev) => prev.map((s) => (s.id === editingId ? data : s)));
        toast.success("Staff profile updated");
      } else {
        // Create invite membership if email is supplied
        let memberId: string | null = null;
        if (email.trim()) {
          const inviteToken = crypto.randomUUID().replace(/-/g, "");
          const { data: mem, error: memErr } = await supabase
            .from("business_members")
            .insert({
              business_id: businessId,
              role_id: roleId,
              status: "invited",
              invited_email: email.trim().toLowerCase(),
              invite_token: inviteToken,
              invited_at: new Date().toISOString(),
            })
            .select("*")
            .single();
          if (!memErr && mem) {
            memberId = mem.id;
            setMembers((prev) => [...prev, mem]);
          }
        }

        const { data, error } = await supabase
          .from("staff_profiles")
          .insert({
            business_id: businessId,
            member_id: memberId,
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            job_title: jobTitle.trim(),
            avatar_url: avatarUrl || null,
            bio: bio.trim(),
            accepts_bookings: acceptsBookings,
            is_active: true,
          })
          .select("*")
          .single();
        if (error) {
          toast.error(error.message);
          return;
        }

        if (selectedServiceIds.length > 0) {
          await supabase.from("staff_services").insert(
            selectedServiceIds.map((sid) => ({
              business_id: businessId,
              staff_id: data.id,
              service_id: sid,
            }))
          );
        }
        setStaffList((prev) => [...prev, data]);
        toast.success("Staff member added! You can copy their invite link below.");
      }

      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(st: any) {
    const supabase = createClient();
    const { error } = await supabase.from("staff_profiles").delete().eq("id", st.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setStaffList((prev) => prev.filter((s) => s.id !== st.id));
    toast.success(`Removed ${st.full_name}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Staff & Team"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Manage service providers, roles, invitations, and assigned services.
          </p>
        </div>
        {canManage && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add / Invite Staff
          </Button>
        )}
      </div>

      {staffList.length === 0 ? (
        <EmptyState
          title="No staff profiles yet"
          description="Add team members so customers can choose who they book with."
          action={
            canManage ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Add Team Member
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {staffList.map((st) => {
            const mem = members.find((m) => m.id === st.member_id);
            const inviteUrl =
              mem?.invite_token && typeof window !== "undefined"
                ? `${window.location.origin}/auth/invite/${mem.invite_token}`
                : null;

            return (
              <Card key={st.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {st.avatar_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={st.avatar_url}
                          alt={st.full_name}
                          className="h-11 w-11 shrink-0 rounded-full border border-[#E3E9E1] object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#245C35] font-heading text-base font-bold text-white">
                          {st.full_name[0]?.toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h3 className="font-heading text-base font-bold text-[#17251B]">
                          {st.full_name}
                        </h3>
                        <p className="text-xs text-[#69766B]">{st.job_title}</p>
                      </div>
                    </div>
                    <Badge
                      className={
                        mem?.status === "invited"
                          ? "bg-amber-50 border-amber-200 text-amber-800"
                          : "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                      }
                    >
                      {mem?.role_id || "staff"}
                    </Badge>
                  </div>

                  <div className="space-y-1 text-xs text-[#69766B]">
                    {st.email && (
                      <p className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5" /> {st.email}
                      </p>
                    )}
                    {st.phone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5" /> {st.phone}
                      </p>
                    )}
                  </div>

                  {inviteUrl && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs">
                      <p className="font-semibold text-amber-900">Pending Invitation</p>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(inviteUrl);
                          toast.success("Invite link copied!");
                        }}
                        className="mt-1 inline-flex items-center gap-1 font-medium text-[#245C35] hover:underline cursor-pointer"
                      >
                        <Copy className="h-3 w-3" /> Copy invite link
                      </button>
                    </div>
                  )}

                  {canManage && (
                    <div className="flex items-center justify-between border-t border-[#E3E9E1] pt-3">
                      <span className="text-xs text-[#69766B]">
                        {st.accepts_bookings ? "Accepting bookings" : "Not bookable"}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(st)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        {mem?.role_id !== "owner" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => handleDelete(st)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Staff Profile" : "Add / Invite Staff Member"}
        description="Assign role, contact details, and bookable services."
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Full Name *</Label>
              <Input
                required
                placeholder="Jordan Reyes"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div>
              <Label>Job Title</Label>
              <Input
                placeholder="Senior Stylist, Therapist, Consultant..."
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
            </div>
            <div>
              <Label>Email (for invitation link)</Label>
              <Input
                type="email"
                placeholder="jordan@business.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                placeholder="+1 (555) 010-2020"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            {!editingId && (
              <div>
                <Label>Workspace Role</Label>
                <Select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value as "staff" | "manager")}
                >
                  <option value="staff">Staff Member (assigned bookings & own hours)</option>
                  <option value="manager">Business Manager (bookings, customers, services)</option>
                </Select>
              </div>
            )}
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-[#17251B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptsBookings}
                  onChange={(e) => setAcceptsBookings(e.target.checked)}
                  className="h-4 w-4 accent-[#245C35]"
                />
                Available for customer bookings
              </label>
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Profile Photo (optional)"
                value={avatarUrl}
                onChange={setAvatarUrl}
                businessId={businessId}
                folder="staff"
                maxWidthPx={512}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Bio (shown on booking page)</Label>
              <Textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Short introduction and specialties..."
              />
            </div>
            {services.length > 0 && (
              <div className="sm:col-span-2">
                <Label>Assigned Services</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {services.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] px-3 py-2 text-xs font-medium cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedServiceIds.includes(s.id)}
                        onChange={(e) =>
                          setSelectedServiceIds((prev) =>
                            e.target.checked
                              ? [...prev, s.id]
                              : prev.filter((id) => id !== s.id)
                          )
                        }
                        className="h-3.5 w-3.5 accent-[#245C35]"
                      />
                      <span>{s.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E3E9E1] pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingId ? "Save Changes" : "Add Staff Member"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
