const WISHLIST_PATH = "/wishlist";
const WISHLIST_KEY = "shared";
const MAX_BODY_BYTES = 256 * 1024;
const MAX_WISHLISTS = 100;
const MAX_NAME_LENGTH = 100;
const MAX_IDEAS_LENGTH = 2000;
const LOCAL_ORIGINS = new Set([
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

function isAllowedOrigin(origin, env) {
  return origin === env.SITE_ORIGIN || LOCAL_ORIGINS.has(origin);
}

function responseHeaders(origin, env) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    Vary: "Origin",
  });
  if (origin && isAllowedOrigin(origin, env)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, PUT, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "86400");
  }
  return headers;
}

function jsonResponse(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers });
}

function isWishlistMap(value) {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length > MAX_WISHLISTS
  ) {
    return false;
  }
  return Object.entries(value).every(
    ([name, ideas]) =>
      name.trim() === name &&
      name.length > 0 &&
      name.length <= MAX_NAME_LENGTH &&
      typeof ideas === "string" &&
      ideas.length <= MAX_IDEAS_LENGTH,
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const headers = responseHeaders(origin, env);

    if (url.pathname !== WISHLIST_PATH) {
      return jsonResponse({ error: "Not found." }, 404, headers);
    }
    if (origin && !isAllowedOrigin(origin, env)) {
      return jsonResponse({ error: "Origin not allowed." }, 403, headers);
    }
    if (request.method === "OPTIONS") {
      if (!origin) {
        return jsonResponse({ error: "Origin required." }, 403, headers);
      }
      return new Response(null, { status: 204, headers });
    }

    if (request.method === "GET") {
      const stored = await env.WISHLISTS.get(WISHLIST_KEY);
      if (stored === null) return jsonResponse({}, 200, headers);
      try {
        const wishlist = JSON.parse(stored);
        if (!isWishlistMap(wishlist)) {
          return jsonResponse({ error: "Stored wishlist is invalid." }, 500, headers);
        }
        return jsonResponse(wishlist, 200, headers);
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        return jsonResponse({ error: "Stored wishlist is not valid JSON." }, 500, headers);
      }
    }

    if (request.method === "PUT") {
      const contentLength = Number(request.headers.get("Content-Length") || 0);
      if (contentLength > MAX_BODY_BYTES) {
        return jsonResponse({ error: "Wishlist is too large." }, 413, headers);
      }
      if (!request.headers.get("Content-Type")?.includes("application/json")) {
        return jsonResponse({ error: "Send a JSON wishlist." }, 415, headers);
      }

      const body = await request.text();
      if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES) {
        return jsonResponse({ error: "Wishlist is too large." }, 413, headers);
      }
      let wishlist;
      try {
        wishlist = JSON.parse(body);
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        return jsonResponse({ error: "Request body is not valid JSON." }, 400, headers);
      }
      if (!isWishlistMap(wishlist)) {
        return jsonResponse({ error: "Wishlist format or size is invalid." }, 400, headers);
      }

      await env.WISHLISTS.put(WISHLIST_KEY, JSON.stringify(wishlist));
      return jsonResponse({ saved: true }, 200, headers);
    }

    headers.set("Allow", "GET, PUT, OPTIONS");
    return jsonResponse({ error: "Method not allowed." }, 405, headers);
  },
};
