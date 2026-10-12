# Storage API Specification

## Overview

This document describes the backend API endpoints required to support the **Roadmap Storage** feature in the frontend. All endpoints are under the base path `/storage`.

---

## Base Configuration

- **Base Path**: `/storage`
- **Authentication**: Required (Bearer Token)
- **Response Format**: All responses wrapped in `ApiResponse<T>`:

```json
{
  "success": true,
  "message": "string",
  "result": { ... },
  "timestamp": "2026-05-04T00:00:00Z"
}
```

---

## 1. Upload File

Upload a file with optional roadmap attribution.

| Method | Path |
|--------|------|
| `POST` | `/storage/file/upload` |

### Request

- **Content-Type**: `multipart/form-data`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `file` | File | Yes | The file to upload |
| `customName` | string | No | Custom display name for the file |
| `roadmapId` | string | No | Roadmap ID to associate the file with |
| `roadmapAssetType` | string | No | Asset type classification for the roadmap file |

### Response

```typescript
interface FileUploadResponse {
  fileId: string;
  name: string;
  originalName: string;
  contentType: string;
  size: number;
  md5Checksum: string;
  downloadUrl: string;
  createdAt: string | null;
}
```

```json
{
  "success": true,
  "result": {
    "fileId": "abc-123",
    "name": "abc-123.pdf",
    "originalName": "report.pdf",
    "contentType": "application/pdf",
    "size": 1048576,
    "md5Checksum": "d41d8cd98f00b204e9800998ecf8427e",
    "downloadUrl": "/storage/file/abc-123/download",
    "createdAt": "2026-05-04T10:00:00Z"
  }
}
```

---

## 2. Get File Info

Retrieve metadata for a specific file.

| Method | Path |
|--------|------|
| `GET` | `/storage/file/{fileId}` |

### Path Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `fileId` | string | The unique file identifier |

### Response

```typescript
interface FileInfoResponse {
  fileId: string;
  name: string;
  originalName: string;
  contentType: string;
  size: number;
  md5Checksum: string;
  downloadUrl: string;
  createdAt: string | null;
}
```

---

## 3. Get My Files

Retrieve all files uploaded by the authenticated user.

| Method | Path |
|--------|------|
| `GET` | `/storage/file/my-files` |

### Response

```json
{
  "success": true,
  "result": [
    {
      "fileId": "abc-123",
      "name": "abc-123.pdf",
      "originalName": "report.pdf",
      "contentType": "application/pdf",
      "size": 1048576,
      "md5Checksum": "d41d8cd98f00b204e9800998ecf8427e",
      "downloadUrl": "/storage/file/abc-123/download",
      "createdAt": "2026-05-04T10:00:00Z"
    }
  ]
}
```

---

## 4. Delete File

Delete a file by its ID.

| Method | Path |
|--------|------|
| `DELETE` | `/storage/file/{fileId}` |

### Path Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `fileId` | string | The unique file identifier |

### Response

```json
{
  "success": true,
  "result": "File deleted successfully"
}
```

---

## 5. Download File

Download a file by its ID. Returns binary content.

| Method | Path |
|--------|------|
| `GET` | `/storage/file/{fileId}/download` |

### Path Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `fileId` | string | The unique file identifier |

### Response

- **Content-Type**: Depends on the file's `contentType`
- **Body**: Binary file content
- **Headers**: `Content-Disposition: attachment; filename="originalName"`

---

## 6. Access File

Get an access URL or serve the file for viewing (inline).

| Method | Path |
|--------|------|
| `GET` | `/storage/file/{fileId}/access` |

### Path Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `fileId` | string | The unique file identifier |

### Response

- Binary content or redirect to a presigned URL (depending on storage implementation)

---

## 7. Get My Roadmap Storage Summary

Get aggregate storage usage statistics across all roadmaps.

| Method | Path |
|--------|------|
| `GET` | `/storage/file/my-roadmap-storage/summary` |

### Response

```typescript
interface RoadmapStorageUsageSummary {
  totalBytes: number;
  totalFiles: number;
  roadmapCount: number;
}
```

```json
{
  "success": true,
  "result": {
    "totalBytes": 524288000,
    "totalFiles": 42,
    "roadmapCount": 5
  }
}
```

---

## 8. Get My Roadmap Storage Items

Get per-roadmap storage usage breakdown.

| Method | Path |
|--------|------|
| `GET` | `/storage/file/my-roadmap-storage/items` |

### Response

```typescript
interface RoadmapStorageUsageItem {
  roadmapId: string;
  totalBytes: number;
  fileCount: number;
  lastUploadedAt: string | null;
}
```

```json
{
  "success": true,
  "result": [
    {
      "roadmapId": "rm-001",
      "totalBytes": 104857600,
      "fileCount": 10,
      "lastUploadedAt": "2026-05-03T15:30:00Z"
    },
    {
      "roadmapId": "rm-002",
      "totalBytes": 52428800,
      "fileCount": 5,
      "lastUploadedAt": "2026-05-01T09:00:00Z"
    }
  ]
}
```

---

## 9. Get Files by Roadmap

Get all files associated with a specific roadmap.

| Method | Path |
|--------|------|
| `GET` | `/storage/file/my-roadmap-storage/{roadmapId}/files` |

### Path Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `roadmapId` | string | The roadmap identifier |

### Response

```json
{
  "success": true,
  "result": [
    {
      "fileId": "file-001",
      "name": "file-001.png",
      "originalName": "diagram.png",
      "contentType": "image/png",
      "size": 204800,
      "md5Checksum": "abc123...",
      "downloadUrl": "/storage/file/file-001/download",
      "createdAt": "2026-05-02T12:00:00Z"
    }
  ]
}
```

---

## Error Responses

All endpoints may return the following error structure:

```json
{
  "success": false,
  "message": "Error description",
  "result": null,
  "timestamp": "2026-05-04T00:00:00Z"
}
```

### Common HTTP Status Codes

| Code | Description |
|------|-------------|
| `200` | Success |
| `400` | Bad Request (invalid parameters) |
| `401` | Unauthorized (missing or invalid token) |
| `403` | Forbidden (user does not own the resource) |
| `404` | Not Found (file or roadmap does not exist) |
| `413` | Payload Too Large (file exceeds size limit) |
| `415` | Unsupported Media Type |
| `500` | Internal Server Error |

---

## Notes for Backend Implementation

1. **File Storage**: Consider using cloud storage (S3, GCS, etc.) with presigned URLs for scalable file handling.

2. **Roadmap Attribution**: Only files uploaded after roadmap attribution was enabled should be counted in the storage summary/items endpoints.

3. **Storage Limits**: The frontend currently hardcodes a 1 GB plan limit. Consider exposing plan/quota information via a separate endpoint for dynamic limits.

4. **Pagination**: For `my-files` and `files by roadmap` endpoints, consider adding pagination support if file counts grow large.

5. **Security**: Validate that users can only access/delete files they own or have permission to access.

6. **Cleanup**: When a file is deleted, ensure associated storage metrics are updated accordingly.
