import { GET as getPoints } from '@/app/api/points/route';

export async function GET(request, { params }) {
    const { id } = await params;
    
    const url = new URL(request.url);
    url.searchParams.set('studentId', id);
    
    const proxyRequest = new Request(url, request);
    
    return getPoints(proxyRequest);
}
