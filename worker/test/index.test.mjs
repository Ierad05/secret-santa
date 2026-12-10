import assert from "node:assert/strict";
import test from "node:test";
import worker from "../src/index.mjs";

const SITE_ORIGIN = "https://ierad05.github.io";

function createEnvironment(initialValue = null) {
  const store = new Map(initialValue === null ? [] : [["shared", initialValue]]);
  return {
    SITE_ORIGIN,
    WISHLISTS: {
      async get(key) {
        return store.get(key) ?? null;
      },
      async put(key, value) {
        store.set(key, value);
      },
    },
    store,
  };
}

function request(path, { method = "GET", origin = SITE_ORIGIN, body, headers = {} } = {}) {
  return new Request(`https://secret-santa-wishlist.test${path}`, {
    method,
    headers: {
      ...(origin ? { Origin: origin } : {}),
      ...headers,
    },
    body,
  });
}

test("GET returns an empty wishlist and allows the published site origin", async () => {
  const env = createEnvironment();
  const response = await worker.fetch(request("/wishlist"), env);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {});
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), SITE_ORIGIN);
});

test("PUT saves a wishlist that GET returns", async () => {
  const env = createEnvironment();
  const wishes = { Alice: "A book", Bob: "Tea" };
  const putResponse = await worker.fetch(
    request("/wishlist", {
      method: "PUT",
      body: JSON.stringify(wishes),
      headers: { "Content-Type": "application/json" },
    }),
    env,
  );

  assert.equal(putResponse.status, 200);
  assert.deepEqual(await putResponse.json(), { saved: true });

  const getResponse = await worker.fetch(request("/wishlist"), env);
  assert.deepEqual(await getResponse.json(), wishes);
});

test("preflight permits the site's JSON PUT request", async () => {
  const response = await worker.fetch(
    request("/wishlist", { method: "OPTIONS" }),
    createEnvironment(),
  );

  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Methods"), "GET, PUT, OPTIONS");
});

test("rejects unapproved origins and invalid wishlist bodies", async () => {
  const env = createEnvironment();
  const badOrigin = await worker.fetch(
    request("/wishlist", { origin: "https://example.com" }),
    env,
  );
  const badBody = await worker.fetch(
    request("/wishlist", {
      method: "PUT",
      body: JSON.stringify({ Alice: 42 }),
      headers: { "Content-Type": "application/json" },
    }),
    env,
  );

  assert.equal(badOrigin.status, 403);
  assert.equal(badBody.status, 400);
  assert.equal(env.store.size, 0);
});
