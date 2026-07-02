const { SignJWT } = require('jose');

async function test() {
    try {
        const JWT_SECRET = new TextEncoder().encode("f3ddf3a0bd93d832709eeb615c85856aedf6a1cd0d0d580a895f70e46d3eb9a66836fbdd3f4279a35550f63cf22eeac85242d5a0e07e6f58b666f71216d1efe6");
        const userData = {
            id: 1,
            displayId: 100,
            name: 'Bassam',
            username: 'BassamH',
            role: 'TEACHER',
            halaqaId: 1,
            mosqueId: 1
        };

        const token = await new SignJWT({ 
            id: userData.id, 
            username: userData.username, 
            role: userData.role,
            mosqueId: userData.mosqueId
        })
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime('30d')
        .sign(JWT_SECRET);
        
        console.log("Token generated:", token);
    } catch(e) {
        console.error("Error:", e);
    }
}
test();
