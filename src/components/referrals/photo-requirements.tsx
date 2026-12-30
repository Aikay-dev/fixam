import type { ReferralPhotoRequirements } from "@/lib/referrals/photos";

export function ReferralPhotoChecklist({
  photos,
}: {
  photos: ReferralPhotoRequirements;
}) {
  return (
    <div className="grid gap-1 text-xs">
      <p className="text-muted-foreground">
        Profile photo (DP): {photos.hasProfilePhoto ? "Uploaded" : "Missing"} ·
        Work photos: {photos.workPhotoCount}/3
      </p>
      {!photos.complete ? (
        <p className="text-amber-700 dark:text-amber-300">
          {photos.missing.join(". ")}. Required before the referral can be
          approved or paid.
        </p>
      ) : null}
    </div>
  );
}
