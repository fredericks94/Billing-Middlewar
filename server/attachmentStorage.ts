import { ObjectStorageService, objectStorageClient } from "./replit_integrations/object_storage";
import { randomUUID } from "crypto";

const objectStorageService = new ObjectStorageService();

interface AttachmentSaveResult {
  objectPath: string;
  fileName: string;
  contentType: string;
}

/**
 * Save an email attachment (from base64 content) to object storage
 */
export async function saveEmailAttachment(
  attachment: {
    name: string;
    contentType: string;
    contentBytes: string; // base64 encoded
  },
  emailId?: number
): Promise<AttachmentSaveResult> {
  const privateDir = objectStorageService.getPrivateObjectDir();
  
  // Generate unique filename with timestamp and original name
  const timestamp = Date.now();
  const sanitizedName = attachment.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const objectId = randomUUID();
  const objectName = `invoices/${emailId ? `email-${emailId}` : objectId}/${timestamp}-${sanitizedName}`;
  
  // Parse the full path to get bucket and object name
  const fullPath = `${privateDir}/${objectName}`;
  const { bucketName, objectNameParsed } = parseObjectPath(fullPath);
  
  // Convert base64 to buffer
  const buffer = Buffer.from(attachment.contentBytes, "base64");
  
  // Upload to storage
  const bucket = objectStorageClient.bucket(bucketName);
  const file = bucket.file(objectNameParsed);
  
  await file.save(buffer, {
    contentType: attachment.contentType,
    metadata: {
      originalName: attachment.name,
      uploadedAt: new Date().toISOString(),
      emailId: emailId?.toString() || "",
    },
  });
  
  // Return normalized path for database storage
  const objectPath = `/objects/${objectName}`;
  
  return {
    objectPath,
    fileName: attachment.name,
    contentType: attachment.contentType,
  };
}

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

/**
 * Get a signed download URL for an attachment using Replit's sidecar API
 */
export async function getAttachmentDownloadUrl(
  objectPath: string,
  ttlSeconds: number = 3600
): Promise<string> {
  if (!objectPath.startsWith("/objects/")) {
    throw new Error("Invalid object path");
  }
  
  const privateDir = objectStorageService.getPrivateObjectDir();
  const entityId = objectPath.slice("/objects/".length);
  const fullPath = `${privateDir}/${entityId}`;
  
  const { bucketName, objectNameParsed } = parseObjectPath(fullPath);
  const bucket = objectStorageClient.bucket(bucketName);
  const file = bucket.file(objectNameParsed);
  
  const [exists] = await file.exists();
  if (!exists) {
    throw new Error("Attachment not found");
  }
  
  // Use Replit sidecar API to sign the URL
  const request = {
    bucket_name: bucketName,
    object_name: objectNameParsed,
    method: "GET",
    expires_at: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
  };
  
  const response = await fetch(
    `${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    }
  );
  
  if (!response.ok) {
    throw new Error(`Failed to sign URL: ${response.status}`);
  }
  
  const { signed_url: signedUrl } = await response.json();
  return signedUrl;
}

/**
 * Download attachment and return as Buffer
 */
export async function downloadAttachment(objectPath: string): Promise<Buffer> {
  const file = await getAttachmentFile(objectPath);
  const [contents] = await file.download();
  return contents;
}

/**
 * Get the file object for streaming
 */
export async function getAttachmentFile(objectPath: string) {
  if (!objectPath.startsWith("/objects/")) {
    throw new Error("Invalid object path");
  }
  
  const privateDir = objectStorageService.getPrivateObjectDir();
  const entityId = objectPath.slice("/objects/".length);
  const fullPath = `${privateDir}/${entityId}`;
  
  const { bucketName, objectNameParsed } = parseObjectPath(fullPath);
  const bucket = objectStorageClient.bucket(bucketName);
  const file = bucket.file(objectNameParsed);
  
  const [exists] = await file.exists();
  if (!exists) {
    throw new Error("Attachment not found");
  }
  
  return file;
}

function parseObjectPath(path: string): {
  bucketName: string;
  objectNameParsed: string;
} {
  if (!path.startsWith("/")) {
    path = `/${path}`;
  }
  const pathParts = path.split("/");
  if (pathParts.length < 3) {
    throw new Error("Invalid path: must contain at least a bucket name");
  }

  const bucketName = pathParts[1];
  const objectNameParsed = pathParts.slice(2).join("/");

  return {
    bucketName,
    objectNameParsed,
  };
}
