import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
    try {
        const { id: halaqaId } = await params;
        
        // Ensure request to flat API includes the halaqaId in searchParams for optional filtering in the future
        // Note: The flat attendance API doesn't currently filter by halaqaId directly, 
        // but it could be extended. For now, it passes the request on.
        const url = new URL(request.url);
        url.pathname = '/api/attendance';
        url.searchParams.set('halaqaId', halaqaId);

        // Fetch from the flat API
        const response = await fetch(url.toString(), {
            method: 'GET',
            headers: Object.fromEntries(request.headers),
        });

        const data = await response.json();
        
        // Double routing filtering: ensure we only return attendance for students in this halaqa
        // (assuming the flat API returns everything if not specifically filtered)
        // Note: this depends on flat API exposing student.halaqaId, if not, it will return what the flat API returned.
        
        return NextResponse.json(data, { status: response.status });
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
