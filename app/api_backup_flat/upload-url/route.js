import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const { filename, contentType } = await request.json();

    if (!filename || !contentType) {
      return NextResponse.json({ error: "Filename and contentType are required" }, { status: 400 });
    }

    const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
    const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
    const bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME;
    const publicUrl = process.env.CLOUDFLARE_R2_PUBLIC_URL;

    if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
      return NextResponse.json({ error: "Cloudflare R2 is not configured properly." }, { status: 500 });
    }

    // Security Check: Prevent malicious files (like .php, .exe, etc.)
    const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    
    const fileExtension = filename.split('.').pop().toLowerCase();
    
    if (!allowedExtensions.includes(fileExtension) || !allowedMimeTypes.includes(contentType.toLowerCase())) {
        return NextResponse.json({ error: "غير مسموح بهذا النوع من الملفات. يرجى رفع صورة صحيحة فقط (JPG, PNG, WEBP, GIF)." }, { status: 400 });
    }

    const S3 = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    const key = `avatars/student-${Date.now()}.${fileExtension}`;

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(S3, command, { expiresIn: 3600 });
    
    return NextResponse.json({ 
      uploadUrl,
      publicUrl: `${publicUrl}/${key}`
    });
  } catch (error) {
    console.error("Error generating presigned URL:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
