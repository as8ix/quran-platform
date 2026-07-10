import { GET as flatGet, POST as flatPost, PUT as flatPut, DELETE as flatDelete } from '@/app/api/sessions/route';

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
    body.studentId = parseInt(id);
    
    const newRequest = new Request(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify(body)
    });
    return flatPost(newRequest);
}

export async function PUT(request, { params }) {
    const { id } = await params;
    let body = {};
    try {
        body = await request.json();
    } catch(e) {}
    body.studentId = parseInt(id);
    
    const newRequest = new Request(request.url, {
        method: 'PUT',
        headers: request.headers,
        body: JSON.stringify(body)
    });
    return flatPut(newRequest);
}

export async function DELETE(request, { params }) {
    const { id } = await params;
    const url = new URL(request.url);
    url.searchParams.set('studentId', id);
    const newRequest = new Request(url, request);
    return flatDelete(newRequest);
}
