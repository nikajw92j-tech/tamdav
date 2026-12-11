"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/providers/ToastProvider";
import { AVATAR_GRADIENTS, Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Field, TextArea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { api, errorMessage, fieldErrors } from "@/lib/client/api";
import { AVATAR_PRESETS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { MeResponse, PublicUser } from "@/types/api";

type User = NonNullable<MeResponse["user"]>;

export function EditProfileModal({
  open,
  user,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: PublicUser & { email?: string };
  onClose: () => void;
  onSaved: (u: User) => void;
}) {
  const toast = useToast();
  const [username, setUsername] = useState(user.username);
  const [avatar, setAvatar] = useState(user.avatar);
  const [customUrl, setCustomUrl] = useState(user.avatar.startsWith("https://") ? user.avatar : "");
  const [bio, setBio] = useState(user.bio);
  const [homeCountry, setHomeCountry] = useState(user.homeCountry);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the form each time it opens
    setUsername(user.username);
    setAvatar(user.avatar);
    setCustomUrl(user.avatar.startsWith("https://") ? user.avatar : "");
    setBio(user.bio);
    setHomeCountry(user.homeCountry);
    setErrors({});
  }, [open, user]);

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      const finalAvatar = customUrl.trim() ? customUrl.trim() : avatar.startsWith("https://") ? "preset:aurora" : avatar;
      const { user: updated } = await api<{ user: User }>("/api/users/profile", {
        method: "PATCH",
        json: { username: username.trim(), avatar: finalAvatar, bio: bio.trim(), homeCountry: homeCountry.trim() },
      });
      toast.success("Profile updated");
      onSaved(updated);
    } catch (err) {
      const fe = fieldErrors(err);
      const msg = errorMessage(err);
      if (!Object.keys(fe).length && msg.toLowerCase().includes("username")) fe.username = msg;
      setErrors(fe);
      if (!Object.keys(fe).length) toast.error("Couldn't save your profile", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit profile"
      description="Your scores and XP are calculated by the server and can't be edited."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-medium">Avatar</p>
          <div className="flex flex-wrap gap-2">
            {AVATAR_PRESETS.map((p) => {
              const value = `preset:${p}`;
              const selected = !customUrl && avatar === value;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setAvatar(value);
                    setCustomUrl("");
                  }}
                  aria-label={`Use ${p} avatar`}
                  aria-pressed={selected}
                  className={cn(
                    "relative size-12 rounded-full bg-gradient-to-br ring-2 transition",
                    AVATAR_GRADIENTS[p],
                    selected ? "ring-cyan" : "ring-transparent hover:ring-white/30",
                  )}
                >
                  {selected && <Check className="absolute inset-0 m-auto size-5 text-white" />}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-end gap-3">
            <Field
              className="flex-1"
              label="Or use an image URL"
              placeholder="https://…"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              error={errors.avatar}
              hint="Must be an https link to an image."
            />
            <Avatar avatar={customUrl.startsWith("https://") ? customUrl : avatar} username={username || user.username} size="lg" className="mb-6" />
          </div>
        </div>
        <Field label="Username" value={username} onChange={(e) => setUsername(e.target.value)} error={errors.username} maxLength={20} />
        <TextArea label="Bio" value={bio} onChange={(e) => setBio(e.target.value)} error={errors.bio} maxLength={160} placeholder="Map nerd, mountain lover…" />
        <Field label="Home country" value={homeCountry} onChange={(e) => setHomeCountry(e.target.value)} error={errors.homeCountry} maxLength={60} />
      </div>
    </Modal>
  );
}
