import { GET as flatGet, POST as flatPost } from '@/app/api/points/route';

export async function GET(request, { params }) {
    const { id } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', id);
    const newRequest = new Request(url, request);
    return flatGet(newRequest);
}

export async function POST(request, { params }) {
    const { id } = await params;
    const body = await request.json();
    body.studentId = id;
    
    const newRequest = new Request(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify(body)
    });
    return flatPost(newRequest);
}
