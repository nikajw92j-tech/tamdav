"use client";

import { ImageOff, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { GuessMap } from "@/components/map/GuessMap";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Field, SelectField, TextArea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { api, errorMessage, fieldErrors } from "@/lib/client/api";
import { CATEGORIES, CONTINENTS, DIFFICULTIES } from "@/lib/constants";
import { locationInputSchema } from "@/lib/validation";
import type { AdminLocation, GalleryPhoto } from "@/types/api";

const MAX_EXTRA_PHOTOS = 4;
const EMPTY_PHOTO: GalleryPhoto = { imageUrl: "", imageSource: "", imageAttribution: "", license: "" };

type FormState = {
  name: string;
  country: string;
  countryCode: string;
  continent: string;
  latitude: string;
  longitude: string;
  imageUrl: string;
  imageSource: string;
  imageAttribution: string;
  license: string;
  gallery: GalleryPhoto[];
  difficulty: string;
  category: string;
  description: string;
  isActive: boolean;
};

const EMPTY: FormState = {
  name: "",
  country: "",
  countryCode: "",
  continent: "Europe",
  latitude: "",
  longitude: "",
  imageUrl: "",
  imageSource: "",
  imageAttribution: "",
  license: "",
  gallery: [],
  difficulty: "medium",
  category: "Landmark",
  description: "",
  isActive: true,
};

function fromLocation(l: AdminLocation): FormState {
  return {
    name: l.name,
    country: l.country,
    countryCode: l.countryCode,
    continent: l.continent,
    latitude: String(l.latitude),
    longitude: String(l.longitude),
    imageUrl: l.imageUrl,
    imageSource: l.imageSource,
    imageAttribution: l.imageAttribution,
    license: l.license,
    gallery: (l.gallery ?? []).map((g) => ({ ...g })),
    difficulty: l.difficulty,
    category: l.category,
    description: l.description,
    isActive: l.isActive,
  };
}

export function LocationForm({
  open,
  location,
  onClose,
  onSaved,
}: {
  open: boolean;
  location: AdminLocation | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the form whenever the dialog opens
    setForm(location ? fromLocation(location) : EMPTY);
    setErrors({});
    setImgError(false);
  }, [open, location]);

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (k === "imageUrl") setImgError(false);
  };

  const setPhoto = (i: number, k: keyof GalleryPhoto) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, gallery: f.gallery.map((g, j) => (j === i ? { ...g, [k]: e.target.value } : g)) }));
  const addPhoto = () => setForm((f) => ({ ...f, gallery: [...f.gallery, { ...EMPTY_PHOTO }] }));
  const removePhoto = (i: number) => setForm((f) => ({ ...f, gallery: f.gallery.filter((_, j) => j !== i) }));

  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  const hasCoords = form.latitude !== "" && form.longitude !== "" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  const save = async () => {
    const payload = { ...form, latitude: Number(form.latitude), longitude: Number(form.longitude) };
    const parsed = locationInputSchema.safeParse(payload);
    if (!parsed.success || form.latitude === "" || form.longitude === "") {
      const errs: Record<string, string> = {};
      for (const i of parsed.success ? [] : parsed.error.issues) {
        errs[i.path[0] === "gallery" && i.path.length > 2 ? i.path.join(".") : String(i.path[0])] ??= i.message;
      }
      if (form.latitude === "") errs.latitude = "Required";
      if (form.longitude === "") errs.longitude = "Required";
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      if (location) await api(`/api/admin/locations/${location.id}`, { method: "PATCH", json: parsed.data });
      else await api("/api/admin/locations", { json: parsed.data });
      toast.success(location ? "Location updated" : "Location added");
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error("Couldn't save the location", errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={location ? `Edit · ${location.name}` : "Add a location"}
      description="Only use photos you are allowed to reuse, and verify they were taken at the coordinates you set."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            {location ? "Save changes" : "Add location"}
          </Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Field label="Name" value={form.name} onChange={set("name")} error={errors.name} placeholder="e.g. Ha Long Bay" />
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Field label="Country" value={form.country} onChange={set("country")} error={errors.country} />
            <Field label="ISO code" value={form.countryCode} onChange={set("countryCode")} error={errors.countryCode} maxLength={2} placeholder="VN" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <SelectField label="Continent" value={form.continent} onChange={set("continent")} error={errors.continent}>
              {CONTINENTS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectField>
            <SelectField label="Category" value={form.category} onChange={set("category")} error={errors.category}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectField>
            <SelectField label="Difficulty" value={form.difficulty} onChange={set("difficulty")} error={errors.difficulty}>
              {DIFFICULTIES.map((c) => (
                <option key={c} value={c}>
                  {c[0]!.toUpperCase() + c.slice(1)}
                </option>
              ))}
            </SelectField>
          </div>
          <Field label="Image URL (https)" value={form.imageUrl} onChange={set("imageUrl")} error={errors.imageUrl} placeholder="https://upload.wikimedia.org/…" />
          <Field label="Image source page" value={form.imageSource} onChange={set("imageSource")} error={errors.imageSource} placeholder="https://commons.wikimedia.org/wiki/File:…" />
          <Field label="Attribution" value={form.imageAttribution} onChange={set("imageAttribution")} error={errors.imageAttribution} placeholder="Author — CC BY-SA 4.0, via Wikimedia Commons" />
          <Field label="License" value={form.license} onChange={set("license")} error={errors.license} placeholder="CC BY-SA 4.0" />
          <TextArea label="Description (shown after the round)" value={form.description} onChange={set("description")} error={errors.description} maxLength={500} />
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="size-4 accent-[#2f7bff]" />
            Active (included in new games)
          </label>
        </div>
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-sm font-medium">Photo preview</p>
            <div className="flex aspect-[16/10] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-ink-900">
              {form.imageUrl.startsWith("https://") && !imgError ? (
                // eslint-disable-next-line @next/next/no-img-element -- admin preview of an arbitrary URL
                <img src={form.imageUrl} alt="Preview" className="size-full object-cover" referrerPolicy="no-referrer" onError={() => setImgError(true)} />
              ) : (
                <div className="flex flex-col items-center gap-2 text-fg-subtle">
                  <ImageOff className="size-6" />
                  <span className="text-xs">{imgError ? "This URL doesn't load as an image" : "Enter an image URL"}</span>
                </div>
              )}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">Coordinates — click the map or type them</p>
            <div className="h-64 overflow-hidden rounded-2xl border border-white/10">
              <GuessMap
                marker={hasCoords ? { lat, lng } : null}
                onGuess={(p) => setForm((f) => ({ ...f, latitude: p.lat.toFixed(5), longitude: p.lng.toFixed(5) }))}
                interactive
              />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label="Latitude" type="number" step="any" value={form.latitude} onChange={set("latitude")} error={errors.latitude} />
              <Field label="Longitude" type="number" step="any" value={form.longitude} onChange={set("longitude")} error={errors.longitude} />
            </div>
          </div>
        </div>
      </div>

      <section className="mt-8 border-t border-white/[0.06] pt-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Extra photos ({form.gallery.length}/{MAX_EXTRA_PHOTOS})</p>
            <p className="text-xs text-fg-subtle">Players can flip through up to 5 photos of the place. Each needs its own source and attribution.</p>
          </div>
          <Button variant="secondary" size="sm" onClick={addPhoto} disabled={form.gallery.length >= MAX_EXTRA_PHOTOS} icon={<Plus className="size-4" />}>
            Add photo
          </Button>
        </div>
        {errors.gallery && <p className="mb-3 text-xs text-danger">{errors.gallery}</p>}
        <div className="space-y-4">
          {form.gallery.map((g, i) => (
            <div key={i} className="grid gap-3 rounded-2xl border border-white/10 p-3 sm:grid-cols-[8rem_1fr_auto]">
              <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-ink-900">
                {g.imageUrl.startsWith("https://") ? (
                  // eslint-disable-next-line @next/next/no-img-element -- admin preview of an arbitrary URL
                  <img src={g.imageUrl} alt={`Extra photo ${i + 1}`} className="size-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <ImageOff className="size-5 text-fg-subtle" />
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Image URL (https)" value={g.imageUrl} onChange={setPhoto(i, "imageUrl")} error={errors[`gallery.${i}.imageUrl`]} />
                <Field label="Source page" value={g.imageSource} onChange={setPhoto(i, "imageSource")} error={errors[`gallery.${i}.imageSource`]} />
                <Field label="Attribution" value={g.imageAttribution} onChange={setPhoto(i, "imageAttribution")} error={errors[`gallery.${i}.imageAttribution`]} />
                <Field label="License" value={g.license} onChange={setPhoto(i, "license")} error={errors[`gallery.${i}.license`]} />
              </div>
              <Button variant="ghost" size="sm" onClick={() => removePhoto(i)} aria-label={`Remove extra photo ${i + 1}`} icon={<Trash2 className="size-4" />}>
                Remove
              </Button>
            </div>
          ))}
        </div>
      </section>
    </Modal>
  );
}
