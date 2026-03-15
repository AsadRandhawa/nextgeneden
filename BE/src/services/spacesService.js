const axios = require('axios');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { URL } = require('url');

// Simple singleton S3 client for DO Spaces
let s3Client = null;
function getS3Client() {
  if (s3Client) return s3Client;
  const endpointRaw = process.env.DO_SPACES_ENDPOINT; // e.g. sfo3.digitaloceanspaces.com (NO bucket)
  const region = process.env.DO_SPACES_REGION || 'us-east-1';
  const accessKeyId = process.env.DO_SPACES_ACCESS_KEY;
  const secretAccessKey = process.env.DO_SPACES_SECRET_KEY;
  const bucket = process.env.DO_SPACES_BUCKET || '';

  if (!endpointRaw || !accessKeyId || !secretAccessKey) {
    return null;
  }
  // Normalize endpoint: ensure it does NOT include the bucket prefix to avoid SSL hostname mismatch
  let host = endpointRaw.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  if (bucket && host.toLowerCase().startsWith(`${bucket.toLowerCase()}.`)) {
    host = host.slice(bucket.length + 1); // strip leading "{bucket}."
  }
  const endpoint = `https://${host}`;
  
  s3Client = new S3Client({
    region,
    endpoint,
    forcePathStyle: false,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
  console.log('[Spaces] S3 client configured with endpoint:', endpoint, 'region:', region);
  return s3Client;
}

function buildPublicUrl(bucket, endpoint, key) {
  // Enforce canonical Spaces public URL: https://{bucket}.{region}.digitaloceanspaces.com/{key}
  // Prefer explicit region env; else derive from endpoint host
  const region = (process.env.DO_SPACES_REGION || '').trim();
  let finalRegion = region;
  if (!finalRegion) {
    const endpointHost = endpoint.replace(/^https?:\/\//i, '').replace(/\/$/, '');
    // endpoint host is like sfo3.digitaloceanspaces.com
    finalRegion = endpointHost.split('.')[0] || '';
  }
  const host = `${bucket}.${finalRegion}.digitaloceanspaces.com`;
  return `https://${host}/${key}`;
}

function isAlreadySpacesUrl(url) {
  try {
    const u = new URL(url);
    const endpoint = (process.env.DO_SPACES_ENDPOINT || '').toLowerCase();
    return endpoint && u.hostname.toLowerCase().includes(endpoint.replace(/^https?:\/\//i, ''));
  } catch (_) {
    return false;
  }
}

async function uploadFromUrlToSpaces(sourceUrl, keyHint = '', options = {}) {
  const bucket = process.env.DO_SPACES_BUCKET;
  const endpoint = process.env.DO_SPACES_ENDPOINT;
  const client = getS3Client();

  if (!client || !bucket || !endpoint) {
    console.warn('[Spaces] Skipping upload - DO Spaces not fully configured');
    // Spaces not configured; return original URL
    return { uploaded: false, url: sourceUrl };
  }

  if (options.force !== true && isAlreadySpacesUrl(sourceUrl)) {
    console.log('[Spaces] URL already points to Spaces, skipping upload');
    return { uploaded: true, url: sourceUrl };
  }

  // Derive a key
  let key = keyHint && typeof keyHint === 'string' ? keyHint.trim() : '';
  if (!key) {
    try {
      const u = new URL(sourceUrl);
      const parts = u.pathname.split('/').filter(Boolean);
      const filename = parts[parts.length - 1] || `video-${Date.now()}.mp4`;
      key = `videos/${new Date().toISOString().slice(0, 10)}/${filename}`;
    } catch (_) {
      key = `videos/${new Date().toISOString().slice(0, 10)}/video-${Date.now()}.mp4`;
    }
  }

  // Stream download and upload
  console.log('[Spaces] Starting upload from URL:', sourceUrl);
  // Try to learn content-length via HEAD first (helps S3/Spaces headers)
  let contentLength = undefined;
  let contentType = 'video/mp4';
  try {
    const head = await axios.head(sourceUrl, { timeout: 15000 });
    const len = head.headers['content-length'];
    if (len && !isNaN(Number(len))) contentLength = Number(len);
    if (head.headers['content-type']) contentType = head.headers['content-type'];
  } catch (_) {}

  // If we got a length, stream upload; otherwise download into Buffer
  try {
    if (typeof contentLength === 'number') {
      const response = await axios.get(sourceUrl, { responseType: 'stream', timeout: 300000 });
      if (response.headers['content-type']) contentType = response.headers['content-type'];
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: response.data,
        ContentType: contentType,
        ContentLength: contentLength,
        ACL: 'public-read',
      }));
    } else {
      // Fallback: load into memory when content-length not provided by origin
      const response = await axios.get(sourceUrl, { responseType: 'arraybuffer', timeout: 300000 });
      if (response.headers['content-type']) contentType = response.headers['content-type'];
      const buffer = Buffer.from(response.data);
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        ContentLength: buffer.length,
        ACL: 'public-read',
      }));
    }
  } catch (err) {
    console.error('[Spaces] PutObject failed:', err?.name || 'Error', '-', err?.message);
    return { uploaded: false, url: sourceUrl, error: `put_failed: ${err?.message}` };
  }

  const publicUrl = buildPublicUrl(bucket, endpoint, key);
  console.log('[Spaces] Upload successful. Public URL:', publicUrl);
  return { uploaded: true, url: publicUrl, key };
}

module.exports = {
  uploadFromUrlToSpaces,
  buildPublicUrl,
};
