import type { MediaAsset, MediaManifest, MediaSubject } from "@walkies/contracts";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { commitMediaManifest, createMediaUploadIntent, getMediaReadUrl } from "./api";
import { supabase } from "./supabase";

export type PhotoSource = "camera" | "library";

export interface LocalPhoto {
  id: string;
  uri: string;
  width: number;
  height: number;
  byteSize?: number;
  assetId?: string;
}

const maximumDimension = 2048;

export async function choosePhoto(source: PhotoSource, square: boolean): Promise<LocalPhoto | null> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error(permission.canAskAgain
        ? "Camera access is needed to take a photo."
        : "Camera access is off. Enable it in Settings to take a photo.");
    }
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: square,
    quality: 1,
    exif: false,
    ...(square ? { aspect: [1, 1] as [number, number] } : {}),
  };
  const result = source === "camera"
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled) return null;
  const asset = result.assets[0];
  return normalizePhoto(asset.uri, asset.width, asset.height, square);
}

export async function recoverPendingPhoto(square: boolean): Promise<LocalPhoto | null> {
  const result = await ImagePicker.getPendingResultAsync();
  if (!result || "code" in result || result.canceled) return null;
  const asset = result.assets[0];
  return normalizePhoto(asset.uri, asset.width, asset.height, square);
}

async function normalizePhoto(uri: string, width: number, height: number, square: boolean): Promise<LocalPhoto> {
  const context = ImageManipulator.manipulate(uri);
  if (square) {
    const edge = Math.min(width, height);
    context.crop({
      originX: Math.floor((width - edge) / 2),
      originY: Math.floor((height - edge) / 2),
      width: edge,
      height: edge,
    });
    if (edge > maximumDimension) context.resize({ width: maximumDimension, height: maximumDimension });
  } else if (Math.max(width, height) > maximumDimension) {
    context.resize(width >= height
      ? { width: maximumDimension, height: null }
      : { width: null, height: maximumDimension });
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  const bytes = await fetch(saved.uri).then((response) => response.arrayBuffer());
  if (bytes.byteLength > 8_000_000) {
    throw new Error("This photo is still too large after processing. Choose a smaller image.");
  }
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    uri: saved.uri,
    width: saved.width,
    height: saved.height,
    byteSize: bytes.byteLength,
  };
}

export async function saveLocalPhotos(
  accessToken: string,
  subject: MediaSubject,
  expectedVersion: number,
  photos: readonly LocalPhoto[],
): Promise<MediaManifest> {
  const items = [];
  for (const [position, photo] of photos.entries()) {
    if (photo.assetId) {
      items.push({ assetId: photo.assetId, width: photo.width, height: photo.height, position });
      continue;
    }
    if (!photo.byteSize) throw new Error("This photo is not ready to upload.");
    const intent = await createMediaUploadIntent(accessToken, {
      subject,
      mimeType: "image/jpeg",
      byteSize: photo.byteSize,
    });
    const bytes = await fetch(photo.uri).then((response) => response.arrayBuffer());
    const { error } = await supabase.storage
      .from("profile-media")
      .uploadToSignedUrl(intent.path, intent.token, bytes, { contentType: "image/jpeg" });
    if (error) {
      throw new Error("This photo could not be uploaded. Your selection is still here, so try again.");
    }
    items.push({ uploadId: intent.uploadId, width: photo.width, height: photo.height, position });
  }
  return commitMediaManifest(accessToken, { subject, expectedVersion, items });
}

export async function loadStagedPhotos(accessToken: string, assets: readonly MediaAsset[]): Promise<LocalPhoto[]> {
  return Promise.all(assets.map(async (asset) => {
    const { url } = await getMediaReadUrl(accessToken, asset.id);
    return {
      id: asset.id,
      assetId: asset.id,
      uri: url,
      width: asset.width,
      height: asset.height,
    };
  }));
}