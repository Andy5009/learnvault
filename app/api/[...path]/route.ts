const allowedMethods: Record<string, readonly string[]> = {
  'auth/register': ['POST'],
  'auth/admin-setup': ['POST'],
  'auth/login': ['POST'],
  'auth/logout': ['POST'],
  'auth/me': ['GET', 'PATCH'],
  'auth/password/change': ['POST'],
  'auth/password-reset': ['POST'],
  'auth/password-reset/confirm': ['POST'],
  'admin/dashboard': ['GET'],
  'admin/reports/resources': ['GET'],
  'admin/users': ['GET', 'POST'],
  resources: ['GET', 'POST'],
  subjects: ['GET', 'POST'],
  'skill-levels': ['GET', 'POST'],
  'resource-types': ['GET', 'POST'],
  videos: ['GET', 'POST'],
};

const userStatusPath = /^admin\/users\/\d+$/;
const resourcePath = /^resources\/\d+$/;
const resourceFilePath = /^resources\/\d+\/files$/;
const resourceProtectedFilePath = /^resources\/\d+\/files\/\d+(?:\/view)?$/;
const catalogItemPath = /^(?:subjects|skill-levels|resource-types)\/\d+$/;
const videoPath = /^videos\/\d+$/;
const videoFilePath = /^videos\/\d+\/file$/;
const videoWatchPath = /^videos\/\d+\/watch$/;

function methodsForPath(path: string) {
  const exactMethods = allowedMethods[path];
  if (exactMethods) return exactMethods;
  if (catalogItemPath.test(path) || userStatusPath.test(path) || resourcePath.test(path) || videoPath.test(path)) {
    return ['PATCH'];
  }
  if (resourceFilePath.test(path) || videoFilePath.test(path)) return ['POST'];
  if (resourceProtectedFilePath.test(path) || videoWatchPath.test(path)) return ['GET'];
  return null;
}

async function proxyToFlask(request: Request) {
  const requestUrl = new URL(request.url);
  const path = requestUrl.pathname.slice('/api/'.length);
  const methods = methodsForPath(path);

  if (!methods) {
    return Response.json({ error: 'API route not found.' }, { status: 404 });
  }
  if (!methods.includes(request.method)) {
    return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  }

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  const cookie = request.headers.get('cookie');
  if (contentType) headers.set('content-type', contentType);
  if (cookie) headers.set('cookie', cookie);

  try {
    const backendUrl = process.env.FLASK_API_URL || 'http://127.0.0.1:5000';
    const upstream = await fetch(new URL(`/api/${path}${requestUrl.search}`, backendUrl), {
      method: request.method,
      headers,
      body: request.method === 'GET' ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
    });
    const responseHeaders = new Headers({ 'cache-control': 'no-store' });
    for (const name of [
      'content-type',
      'content-disposition',
      'content-security-policy',
      'x-content-type-options',
      'set-cookie',
    ]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    const body = await upstream.arrayBuffer();

    return new Response(body.byteLength ? body : null, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error(`Unable to reach Flask API for ${path}.`, error);
    return Response.json(
      { error: 'The LearnVault API is unavailable. Please try again later.' },
      { status: 502 },
    );
  }
}

export const GET = proxyToFlask;
export const POST = proxyToFlask;
export const PATCH = proxyToFlask;
