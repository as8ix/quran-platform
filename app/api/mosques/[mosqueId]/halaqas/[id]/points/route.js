import { GET as flatGet, DELETE as flatDelete, POST as flatPost } from '@/app/api_backup_flat/points/route';

export async function GET(request, { params }) {
    const { id } = await params;
    const url = new URL(request.url);
    url.searchParams.set('halaqaId', id);
    const newRequest = new Request(url, request);
    return flatGet(newRequest);
}

export async function DELETE(request, { params }) {
    const { id } = await params;
    const url = new URL(request.url);
    url.searchParams.set('halaqaId', id);
    const newRequest = new Request(url, request);
    return flatDelete(newRequest);
}

export async function POST(request) {
    return flatPost(request);
}
