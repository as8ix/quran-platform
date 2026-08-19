import { GET as getSessions } from '@/app/api/sessions/route';

export async function GET(request, { params }) {
    const { id } = await params;
    
    const url = new URL(request.url);
    url.searchParams.set('studentId', id);
    
    const proxyRequest = new Request(url, request);
    
    return getSessions(proxyRequest);
}
