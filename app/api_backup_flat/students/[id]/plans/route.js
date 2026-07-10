import { GET as flatGet, DELETE as flatDelete, POST as flatPost } from '@/app/api/students/plan/route';

export async function GET(request, { params }) {
    const { id: studentId } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', studentId);
    const newRequest = new Request(url, request);
    return flatGet(newRequest);
}

export async function DELETE(request, { params }) {
    const { id: studentId } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', studentId);
    const newRequest = new Request(url, request);
    return flatDelete(newRequest);
}

export async function POST(request, { params }) {
    const { id: studentId } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', studentId);
    const newRequest = new Request(url, request);
    return flatPost(newRequest);
}
