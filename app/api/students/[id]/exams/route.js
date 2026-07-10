import { GET as flatGet, PUT as flatPut } from '@/app/api/exams/route';

export async function GET(request, { params }) {
    const { id: studentId } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', studentId);
    const newRequest = new Request(url, request);
    return flatGet(newRequest);
}

export async function PUT(request, { params }) {
    const { id: studentId } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', studentId);
    const newRequest = new Request(url, request);
    return flatPut(newRequest);
}
