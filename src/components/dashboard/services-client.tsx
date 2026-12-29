"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, FolderPlus, Clock, Tag, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge, Modal } from "@/components/ui/modal";
import {
  ServiceImageCropField,
  type ServiceImageCrop,
} from "@/components/ui/image-crop-modal";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingText } from "@/components/motion/motion-primitives";
import {
  durationToMinutes,
  formatCurrency,
  formatServiceDuration,
  type DurationUnit,
} from "@/lib/utils";

interface ServicesClientProps {
  business: { id: string; currency: string };
  canManage: boolean;
  maxServices: number;
  initialServices: any[];
  initialCategories: any[];
  staff: Array<{ id: string; full_name: string; job_title: string }>;
  staffServices: Array<{ staff_id: string; service_id: string }>;
}

export function ServicesClient({
  business,
  canManage,
  maxServices,
  initialServices,
  initialCategories,
  staff,
  staffServices,
}: ServicesClientProps) {
  const router = useRouter();
  const [services, setServices] = useState(initialServices);
  const [categories, setCategories] = useState(initialCategories);
  const [filterCategory, setFilterCategory] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Category form
  const [catName, setCatName] = useState("");

  // Service form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [serviceType, setServiceType] = useState("in_person");
  const [duration, setDuration] = useState(60);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>("minutes");
  const [buffer, setBuffer] = useState(0);
  const [price, setPrice] = useState("50");
  const [imageUrl, setImageUrl] = useState("");
  const [imageCrop, setImageCrop] = useState<ServiceImageCrop | null>(null);
  const [cancellationPolicy, setCancellationPolicy] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [assignedStaffIds, setAssignedStaffIds] = useState<string[]>([]);

  function openCreate() {
    if (services.length >= maxServices) {
      toast.error(`Your current plan allows up to ${maxServices} services.`);
      return;
    }
    setEditingId(null);
    setName("");
    setDescription("");
    setCategoryId("");
    setServiceType("in_person");
    setDuration(60);
    setDurationUnit("minutes");
    setBuffer(0);
    setPrice("50");
    setImageUrl("");
    setImageCrop(null);
    setCancellationPolicy("");
    setIsActive(true);
    setAssignedStaffIds(staff.map((s) => s.id));
    setModalOpen(true);
  }

  function openEdit(svc: any) {
    setEditingId(svc.id);
    setName(svc.name);
    setDescription(svc.description || "");
    setCategoryId(svc.category_id || "");
    setServiceType(svc.service_type || "in_person");
    setDurationUnit((svc.duration_unit as DurationUnit) || "minutes");
    setDuration(svc.duration_value || svc.duration_minutes);
    setBuffer(svc.buffer_minutes || 0);
    setPrice(String((svc.price_cents || 0) / 100));
    setImageUrl(svc.image_url || "");
    setImageCrop((svc.image_crop as ServiceImageCrop | null) || null);
    setCancellationPolicy(svc.cancellation_policy || "");
    setIsActive(svc.is_active);
    const linked = staffServices
      .filter((ss) => ss.service_id === svc.id)
      .map((ss) => ss.staff_id);
    setAssignedStaffIds(linked.length > 0 ? linked : staff.map((s) => s.id));
    setModalOpen(true);
  }

  async function handleSaveService(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Service name is required.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        business_id: business.id,
        name: name.trim(),
        description: description.trim(),
        category_id: categoryId || null,
        service_type: serviceType,
        duration_minutes: durationToMinutes(duration, durationUnit),
        duration_unit: durationUnit,
        duration_value: durationUnit === "tbd" ? 0 : Math.max(1, Number(duration) || 1),
        buffer_minutes: Math.max(0, Number(buffer) || 0),
        price_cents: Math.round(Math.max(0, parseFloat(price || "0")) * 100),
        currency: business.currency,
        image_url: imageUrl || null,
        image_crop: imageUrl ? imageCrop : null,
        cancellation_policy: cancellationPolicy.trim(),
        is_active: isActive,
      };

      let serviceId = editingId;
      if (editingId) {
        const { data, error } = await supabase
          .from("services")
          .update(payload)
          .eq("id", editingId)
          .select("*")
          .single();
        if (error) {
          toast.error(error.message);
          return;
        }
        setServices((prev) => prev.map((s) => (s.id === editingId ? data : s)));
      } else {
        const { data, error } = await supabase
          .from("services")
          .insert(payload)
          .select("*")
          .single();
        if (error) {
          toast.error(error.message);
          return;
        }
        serviceId = data.id;
        setServices((prev) => [data, ...prev]);
      }

      if (serviceId) {
        await supabase.from("staff_services").delete().eq("service_id", serviceId);
        if (assignedStaffIds.length > 0) {
          await supabase.from("staff_services").insert(
            assignedStaffIds.map((sid) => ({
              business_id: business.id,
              staff_id: sid,
              service_id: serviceId,
            }))
          );
        }
      }

      toast.success(editingId ? "Service updated" : "Service created");
      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(svc: any) {
    const supabase = createClient();
    const next = !svc.is_active;
    const { error } = await supabase
      .from("services")
      .update({ is_active: next })
      .eq("id", svc.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setServices((prev) =>
      prev.map((s) => (s.id === svc.id ? { ...s, is_active: next } : s))
    );
    toast.success(next ? "Service activated" : "Service hidden from public booking");
  }

  async function handleDelete(svc: any) {
    const supabase = createClient();
    const { error } = await supabase.from("services").delete().eq("id", svc.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setServices((prev) => prev.filter((s) => s.id !== svc.id));
    toast.success(`Deleted "${svc.name}"`);
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("service_categories")
        .insert({ business_id: business.id, name: catName.trim() })
        .select("*")
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      setCategories((prev) => [...prev, data]);
      setCatName("");
      setCatModalOpen(false);
      toast.success(`Category "${data.name}" added`);
    } finally {
      setSaving(false);
    }
  }

  const visibleServices =
    filterCategory === "all"
      ? services
      : services.filter((s) => (s.category_id || "uncategorized") === filterCategory);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <RollingText
            as="h1"
            tier="heading"
            text="Services"
            className="font-heading text-2xl font-extrabold text-[#17251B]"
          />
          <p className="text-sm text-[#69766B]">
            Configure offerings, durations, prices, buffer times, and staff assignments.
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setCatModalOpen(true)}>
              <FolderPlus className="h-4 w-4" /> Add Category
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> New Service
            </Button>
          </div>
        )}
      </div>

      {/* Category Filter Pills */}
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterCategory("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filterCategory === "all"
                ? "bg-[#245C35] text-white"
                : "border border-[#E3E9E1] bg-white text-[#69766B] hover:text-[#17251B]"
            }`}
          >
            All ({services.length})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilterCategory(c.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                filterCategory === c.id
                  ? "bg-[#245C35] text-white"
                  : "border border-[#E3E9E1] bg-white text-[#69766B] hover:text-[#17251B]"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {visibleServices.length === 0 ? (
        <EmptyState
          title="No services yet"
          description="Create your first service so customers can browse and book appointments online."
          action={
            canManage ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Create First Service
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleServices.map((svc) => {
            const cat = categories.find((c) => c.id === svc.category_id);
            return (
              <Card key={svc.id} className="flex flex-col justify-between overflow-hidden">
                {svc.image_url && (
                  <div className="aspect-video w-full overflow-hidden border-b border-[#E3E9E1] bg-[#F7F9F6]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={svc.image_url}
                      alt={svc.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-heading text-base font-bold text-[#17251B]">
                          {svc.name}
                        </h3>
                      </div>
                      {cat && (
                        <span className="mt-1 inline-flex items-center gap-1 text-xs text-[#69766B]">
                          <Tag className="h-3 w-3" /> {cat.name}
                        </span>
                      )}
                    </div>
                    <Badge
                      className={
                        svc.is_active
                          ? "bg-[#EAF2E6] border-[#A9D48F] text-[#245C35]"
                          : "bg-slate-100 border-slate-200 text-slate-600"
                      }
                    >
                      {svc.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>

                  {svc.description && (
                    <p className="text-xs text-[#69766B] line-clamp-2">
                      {svc.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#17251B]">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#F0F4EE] px-2.5 py-1 font-medium">
                      <Clock className="h-3.5 w-3.5 text-[#245C35]" />
                      {formatServiceDuration(svc)}
                    </span>
                    <span className="rounded-md bg-[#EAF2E6] px-2.5 py-1 font-bold text-[#245C35]">
                      {formatCurrency(svc.price_cents, svc.currency)}
                    </span>
                    <span className="capitalize text-[#69766B]">
                      {String(svc.service_type).replace("_", " ")}
                    </span>
                  </div>

                  {canManage && (
                    <div className="flex items-center justify-between border-t border-[#E3E9E1] pt-3 mt-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(svc)}
                        className="text-xs font-medium text-[#245C35] hover:underline cursor-pointer"
                      >
                        {svc.is_active ? "Set Inactive" : "Activate"}
                      </button>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(svc)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => handleDelete(svc)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Service Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Service" : "New Service"}
        description="Configure pricing, duration, buffer time, and assigned staff."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveService} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Service Name *</Label>
              <Input
                required
                placeholder="e.g. Deep Tissue Massage"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <Label>Category</Label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Service Type</Label>
              <Select value={serviceType} onChange={(e) => setServiceType(e.target.value)}>
                <option value="in_person">In-Person</option>
                <option value="online">Online</option>
                <option value="consultation">Consultation</option>
                <option value="group">Group Session</option>
                <option value="custom">Custom</option>
              </Select>
            </div>
            <div>
              <Label>Duration</Label>
              <div className="flex gap-2">
                {durationUnit !== "tbd" && (
                  <Input
                    type="number"
                    min={1}
                    className="w-24"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                  />
                )}
                <Select
                  className="flex-1"
                  value={durationUnit}
                  onChange={(e) => {
                    const next = e.target.value as DurationUnit;
                    setDurationUnit(next);
                    if (next === "hours" || next === "days") setDuration(1);
                    else if (next === "minutes") setDuration(60);
                  }}
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                  <option value="tbd">To be discussed</option>
                </Select>
              </div>
            </div>
            <div>
              <Label>Buffer Time After (minutes)</Label>
              <Input
                type="number"
                min={0}
                max={120}
                value={buffer}
                onChange={(e) => setBuffer(Number(e.target.value))}
              />
            </div>
            <div>
              <Label>Price ({business.currency})</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-[#17251B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#245C35]"
                />
                Visible on public booking page
              </label>
            </div>
            <div className="sm:col-span-2">
              <ServiceImageCropField
                label="Service Photo (16:9)"
                value={imageUrl}
                crop={imageCrop}
                onChange={(nextUrl, nextCrop) => {
                  setImageUrl(nextUrl);
                  setImageCrop(nextCrop);
                }}
                businessId={business.id}
                serviceTitle={name}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Description</Label>
              <Textarea
                placeholder="Describe what's included in this service."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Cancellation Policy Override (optional)</Label>
              <Input
                placeholder="Leave blank to use default business cancellation policy"
                value={cancellationPolicy}
                onChange={(e) => setCancellationPolicy(e.target.value)}
              />
            </div>
            {staff.length > 0 && (
              <div className="sm:col-span-2">
                <Label>Assigned Staff</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {staff.map((s) => {
                    const checked = assignedStaffIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 rounded-[9px] border border-[#E3E9E1] bg-[#F7F9F6] px-3 py-2 text-xs font-medium cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setAssignedStaffIds((prev) =>
                              e.target.checked
                                ? [...prev, s.id]
                                : prev.filter((id) => id !== s.id)
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#245C35]"
                        />
                        <span>{s.full_name}</span>
                        <span className="text-[#69766B]">({s.job_title})</span>
                      </label>
                    );
                  })}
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
              {editingId ? "Save Changes" : "Create Service"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="New Service Category"
        maxWidth="sm"
      >
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <div>
            <Label>Category Name *</Label>
            <Input
              required
              placeholder="e.g. Consultations, Wellness, Haircare"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Create Category
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
