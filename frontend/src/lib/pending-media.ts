// One-shot handoff so /learn can pass a compressed image or voice attachment to /chat without putting base64 in the URL.
import type { PreparedMedia } from "./media";

let staged: PreparedMedia | null = null;

export function setPendingMedia(media: PreparedMedia | null) {
  staged = media;
}

export function consumePendingMedia(): PreparedMedia | null {
  const value = staged;
  staged = null;
  return value;
}
