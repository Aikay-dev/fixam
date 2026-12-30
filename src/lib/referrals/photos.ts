export const REFERRAL_MIN_WORK_PHOTOS = 3;

type Media = { publicId?: string | null; url?: string | null };
export type ReferralPhotoProfile = {
  avatar?: Media | null;
  portfolio?: Media[] | null;
};
export type ReferralPhotoRequirements = {
  hasProfilePhoto: boolean;
  workPhotoCount: number;
  complete: boolean;
  missing: string[];
};

function validPhoto(
  photo?: Media | null,
): photo is { publicId: string; url: string } {
  if (!photo?.publicId?.trim() || !photo.url?.trim()) return false;
  try {
    return ["http:", "https:"].includes(new URL(photo.url).protocol);
  } catch {
    return false;
  }
}

/** Count actual, distinct portfolio uploads rather than repeated entries. */
export function referralPhotoRequirements(
  profile?: ReferralPhotoProfile | null,
): ReferralPhotoRequirements {
  const hasProfilePhoto = validPhoto(profile?.avatar);
  const ids = new Set<string>();
  const urls = new Set<string>();
  for (const photo of profile?.portfolio ?? []) {
    if (
      !validPhoto(photo) ||
      ids.has(photo.publicId.trim()) ||
      urls.has(photo.url.trim())
    )
      continue;
    ids.add(photo.publicId.trim());
    urls.add(photo.url.trim());
  }
  const workPhotoCount = ids.size;
  const remaining = Math.max(0, REFERRAL_MIN_WORK_PHOTOS - workPhotoCount);
  return {
    hasProfilePhoto,
    workPhotoCount,
    complete: hasProfilePhoto && remaining === 0,
    missing: [
      ...(!hasProfilePhoto ? ["Add a profile photo (DP)"] : []),
      ...(remaining
        ? [`Add ${remaining} more work photo${remaining === 1 ? "" : "s"}`]
        : []),
    ],
  };
}
