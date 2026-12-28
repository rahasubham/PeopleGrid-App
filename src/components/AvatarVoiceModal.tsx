import { Check, ImagePlus, Play, User, Volume2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import assistantPortrait from '../assets/images/hr_assistant_avatar_1798382707174.jpg';
import type { UserPrivate } from '../types';
import { Modal } from './Modal';

interface AvatarVoiceModalProps {
  open: boolean;
  onClose: () => void;
  userDisplayName: string;
  userPhotoUrl: string;
  userPriv: UserPrivate | null;
  voiceGender: 'female' | 'male';
  onChangeDefaultGender: (gender: 'female' | 'male') => void;
  onPreviewDefaultVoice: (gender: 'female' | 'male') => void;
  onSaveAvatarPrefs: (updates: {
    avatarMode?: 'default' | 'personal';
    avatarSource?: 'profile' | 'custom';
    customAvatarData?: string;
  }) => Promise<void>;
  onToast: (msg: string) => void;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Choose an image under 8 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read this image file.'));
      el.src = bitmapUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is unavailable in this browser.');

    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    for (const quality of [0.84, 0.72, 0.6, 0.48]) {
      const url = canvas.toDataURL('image/jpeg', quality);
      if (url.length <= 58000) return url;
    }
    throw new Error('Image is still too large after compression. Try a simpler headshot.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function AvatarVoiceModal({
  open,
  onClose,
  userDisplayName,
  userPhotoUrl,
  userPriv,
  voiceGender,
  onChangeDefaultGender,
  onPreviewDefaultVoice,
  onSaveAvatarPrefs,
  onToast,
}: AvatarVoiceModalProps) {
  const [avatarMode, setAvatarMode] = useState<'default' | 'personal'>(userPriv?.avatarMode || 'default');
  const [avatarSource, setAvatarSource] = useState<'profile' | 'custom'>(
    userPriv?.avatarSource || (userPhotoUrl ? 'profile' : 'custom')
  );
  const [customAvatar, setCustomAvatar] = useState(userPriv?.customAvatarData || '');
  const [busyPhoto, setBusyPhoto] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setAvatarMode(userPriv?.avatarMode || 'default');
    setAvatarSource(userPriv?.avatarSource || (userPriv?.customAvatarData ? 'custom' : userPhotoUrl ? 'profile' : 'custom'));
    setCustomAvatar(userPriv?.customAvatarData || '');
  }, [open, userPriv, userPhotoUrl]);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setBusyPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setCustomAvatar(dataUrl);
      setAvatarSource('custom');
      setAvatarMode('personal');
      onToast('Custom photo ready. Save to apply.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setBusyPhoto(false);
    }
  };

  const handleSave = async () => {
    setBusySave(true);
    setError('');
    try {
      if (avatarMode === 'personal' && avatarSource === 'custom' && !customAvatar && !userPhotoUrl) {
        setError('Upload a custom photo or switch to Default assistant.');
        setBusySave(false);
        return;
      }
      await onSaveAvatarPrefs({
        avatarMode,
        avatarSource,
        customAvatarData: customAvatar,
      });
      onToast(avatarMode === 'personal' ? 'Personal avatar activated.' : 'Switched to default assistant.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save avatar settings.');
    } finally {
      setBusySave(false);
    }
  };

  const personalPreviewImg =
    avatarSource === 'custom' ? customAvatar || userPhotoUrl : userPhotoUrl || customAvatar;
  const activePreviewImg = avatarMode === 'personal' ? personalPreviewImg : assistantPortrait;

  return (
    <Modal open={open} title="Personalize assistant appearance & voice" onClose={onClose}>
      <div className="space-y-5">
        {/* Live Identity Preview */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[var(--brand)]/40 bg-slate-200 dark:bg-slate-800 flex items-center justify-center shrink-0">
            {activePreviewImg ? (
              <img
                src={activePreviewImg}
                alt={avatarMode === 'personal' ? userDisplayName : 'HR Assistant'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <User className="w-7 h-7 text-slate-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {avatarMode === 'personal' ? `${userDisplayName} (AI Avatar)` : 'Default HR Assistant'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {avatarMode === 'personal'
                ? 'Displays your photo while replying in chat and voice mode.'
                : 'Uses the studio portrait with your preferred speaking voice.'}
            </div>
            <div className="text-[11px] font-medium text-brand mt-1">
              Voice: {voiceGender === 'female' ? 'Female' : 'Male'} · Ready
            </div>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setAvatarMode('personal')}
            className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
              avatarMode === 'personal'
                ? 'border-brand bg-brand-soft'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-brand" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                My photo avatar
                {avatarMode === 'personal' && <Check className="w-3.5 h-3.5 text-brand" />}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Use your profile picture or upload a custom headshot.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setAvatarMode('default')}
            className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
              avatarMode === 'default'
                ? 'border-brand bg-brand-soft'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
              <Volume2 className="w-4 h-4 text-brand" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                Default assistant
                {avatarMode === 'default' && <Check className="w-3.5 h-3.5 text-brand" />}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Keep the built-in studio portrait for your HR assistant.
              </p>
            </div>
          </button>
        </div>

        {/* Personal Photo Controls */}
        {avatarMode === 'personal' && (
          <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Avatar photo source</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!userPhotoUrl}
                onClick={() => setAvatarSource('profile')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-40 transition-colors ${
                  avatarSource === 'profile'
                    ? 'btn-brand border-transparent'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                Use profile photo
              </button>

              <label className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-brand text-slate-700 dark:text-slate-200 cursor-pointer inline-flex items-center gap-1.5 transition-colors">
                <ImagePlus className="w-3.5 h-3.5 text-brand" />
                {busyPhoto ? 'Processing...' : 'Upload custom photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    void handlePhotoUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {userPhotoUrl
                ? 'Choose your signed-in account photo or upload a square JPEG, PNG, or WebP headshot.'
                : 'No profile photo on this account — upload a clear JPEG, PNG, or WebP headshot.'}
            </p>
          </div>
        )}

        {/* Voice Preference */}
        <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-3">
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Speaking voice</div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Choose the voice used when your assistant reads replies aloud.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['female', 'male'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onChangeDefaultGender(g)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  voiceGender === g
                    ? 'btn-brand border-transparent'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                {g === 'female' ? 'Female voice' : 'Male voice'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onPreviewDefaultVoice(voiceGender)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-brand text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-brand" />
              Preview
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busySave}
            onClick={() => void handleSave()}
            className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {busySave ? 'Saving...' : 'Save & apply'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
