import { GET as getAttendance } from '@/app/api/attendance/route';

export async function GET(request, { params }) {
    const { id } = await params;
    
    const url = new URL(request.url);
    url.searchParams.set('studentId', id);
    
    const proxyRequest = new Request(url, request);
    
    return getAttendance(proxyRequest);
}
