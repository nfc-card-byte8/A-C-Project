"use server";

import { refresh } from "next/cache";
import type { FormState } from "@/lib/form-state";
import { str, toFormState } from "@/lib/form-utils";
import { submitReview } from "@/server/reviews";
import { toggleWishlist } from "@/server/wishlist";

export async function toggleWishlistAction(formData: FormData): Promise<void> {
  await toggleWishlist(str(formData, "slug"), str(formData, "save") === "1");
  refresh();
}

export async function submitReviewAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const slug = str(formData, "slug");
  const result = await submitReview(slug, {
    rating: str(formData, "rating"),
    title: str(formData, "title"),
    body: str(formData, "body"),
  });
  const state = toFormState(result, formData, "¡Gracias! Publicaremos tu opinión cuando la revisemos.");
  if (result.ok) refresh();
  return state;
}
