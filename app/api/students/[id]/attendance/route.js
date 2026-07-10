import { GET as flatGet, POST as flatPost } from '@/app/api/attendance/route';

export async function GET(request, { params }) {
    const { id: studentId } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', studentId);
    const newRequest = new Request(url, request);
    return flatGet(newRequest);
}

export async function POST(request, { params }) {
    const { id: studentId } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', studentId);
    const newRequest = new Request(url, request);
    return flatPost(newRequest);
}
