import { POST as flatPost } from '@/app/api_backup_flat/reset-points/route';

export async function POST(request, { params }) {
    const { id } = await params;
    
    let body = {};
    try {
        body = await request.json();
    } catch(e) {}
    
    body.halaqaId = parseInt(id);
    
    const newRequest = new Request(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify(body)
    });
    return flatPost(newRequest);
}
