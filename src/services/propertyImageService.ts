import { getAuthToken } from "./authStorage.ts";
import { apiRequest } from "./api.ts";

export type UploadedPropertyImage = { url: string; path: string };

export async function uploadPropertyImages(files: File[]) {
  const form = new FormData();
  for (const file of files) form.append("images", file);
  const { images } = await apiRequest<{ images: UploadedPropertyImage[] }>("/publisher/property-images", {
    method: "POST",
    token: getAuthToken(),
    body: form,
  });
  return images;
}
export function deletePropertyImages(paths: string[]) { return apiRequest<void>("/publisher/property-images", { method: "DELETE", token: getAuthToken(), body: { paths } }); }
