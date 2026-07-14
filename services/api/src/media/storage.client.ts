import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { loadConfig } from "../config.js";

interface StorageUploadResponse {
  url: string;
}

export interface StorageObjectInfo {
  size: number;
  mimetype: string;
}

@Injectable()
export class StorageClient {
  private readonly bucket: string;
  private readonly headers: Record<string, string>;
  private readonly storageUrl: string;

  constructor() {
    const config = loadConfig(process.env);
    this.bucket = config.supabaseMediaBucket;
    this.storageUrl = `${config.supabaseUrl}/storage/v1`;
    this.headers = {
      apikey: config.supabaseSecretKey,
      authorization: `Bearer ${config.supabaseSecretKey}`,
      "content-type": "application/json",
    };
  }

  async createSignedUpload(path: string): Promise<{ token: string }> {
    const response = await this.request<StorageUploadResponse>(
      `/object/upload/sign/${this.bucket}/${path}`,
      { method: "POST", body: "{}" },
    );
    const token = new URL(response.url, this.storageUrl).searchParams.get("token");
    if (!token) throw new ServiceUnavailableException("Storage did not return an upload token");
    return { token };
  }

  info(path: string): Promise<StorageObjectInfo> {
    return this.request<{ size?: number; content_type?: string }>(
      `/object/info/${this.bucket}/${path}`,
    ).then((object) => {
      if (object.size === undefined || !object.content_type) {
        throw new ServiceUnavailableException("Storage returned incomplete object details");
      }
      return { size: object.size, mimetype: object.content_type };
    });
  }

  async createSignedRead(path: string, expiresIn = 300): Promise<string> {
    const response = await this.request<{ signedURL: string }>(
      `/object/sign/${this.bucket}/${path}`,
      { method: "POST", body: JSON.stringify({ expiresIn }) },
    );
    return new URL(response.signedURL, this.storageUrl).toString();
  }

  async remove(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    await this.request(`/object/${this.bucket}`, {
      method: "DELETE",
      body: JSON.stringify({ prefixes: paths }),
    });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.storageUrl}${path}`, {
        ...init,
        headers: { ...this.headers, ...init.headers },
      });
    } catch {
      throw new ServiceUnavailableException("Private media storage is unavailable");
    }
    if (!response.ok) {
      throw new ServiceUnavailableException("Private media storage rejected the request");
    }
    return response.json() as Promise<T>;
  }
}