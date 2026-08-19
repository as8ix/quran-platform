import { GET as getStudents } from '@/app/api/students/route';

export async function GET(request, { params }) {
    const { id } = await params;
    
    // Inject halaqaId into the search params
    const url = new URL(request.url);
    url.searchParams.set('halaqaId', id);
    
    // Create a new request object to pass to the original handler
    const proxyRequest = new Request(url, request);
    
    return getStudents(proxyRequest);
}
