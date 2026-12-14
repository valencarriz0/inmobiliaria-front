import assert from "node:assert/strict";
import test from "node:test";
import { adminService } from "../src/services/adminService.ts";
import { searchAlertService } from "../src/services/searchAlertService.ts";
import { AUTH_TOKEN_KEY, setAuthToken } from "../src/services/authStorage.ts";

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

test("alertas actualiza todos los criterios permitidos con PATCH y Bearer", async () => {
  setAuthToken("alert-token");
  let request: Request | undefined;
  globalThis.fetch = async (input, init) => { request = new Request(input, init); return response({ alert: { id: "a", isActive: true } }); };
  await searchAlertService.update("a", { name: "Centro", operationType: "sale", propertyType: "apartment", provinceId: null, cityId: "city", currency: "USD", minPrice: 10, maxPrice: 20 });
  assert.equal(request?.method, "PATCH");
  assert.deepEqual(await request?.json(), { name: "Centro", operationType: "sale", propertyType: "apartment", provinceId: null, cityId: "city", currency: "USD", minPrice: 10, maxPrice: 20 });
});

test("alertas elimina mediante el endpoint DELETE correspondiente", async () => {
  setAuthToken("alert-token");
  let request: Request | undefined;
  globalThis.fetch = async (input, init) => { request = new Request(input, init); return new Response(null, { status: 204 }); };

  await searchAlertService.remove("alert-1");

  assert.equal(request?.url.endsWith("/users/me/search-alerts/alert-1"), true);
  assert.equal(request?.method, "DELETE");
});

test("admin envía la búsqueda, el orden y la página al listar usuarios", async (t) => {
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (key: string) => key === AUTH_TOKEN_KEY ? "admin-token" : null },
  });
  t.after(() => {
    if (previousStorage) Object.defineProperty(globalThis, "localStorage", previousStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  let request: Request | undefined;
  globalThis.fetch = async (input, init) => { request = new Request(input, init); return response({ users: [], pagination: { total: 0 } }); };
  await adminService.users({ q: "Ana Pérez", page: "2", limit: "20", sort: "alphabetical" });
  assert.ok(request);
  const url = new URL(request.url);
  assert.equal(url.pathname, "/api/admin/users");
  assert.deepEqual(Object.fromEntries(url.searchParams), { q: "Ana Pérez", page: "2", limit: "20", sort: "alphabetical" });
  assert.equal(request.method, "GET");
  assert.equal(request.headers.get("Authorization"), "Bearer admin-token");
});

test("admin envía motivo y observaciones para pausa y eliminación y consulta el historial", async () => {
  setAuthToken("admin-token");
  const requests: Request[] = [];
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init); requests.push(request);
    return response(request.url.endsWith("/history") ? { history: [] } : { property: { id: "p" } });
  };
  const pause = { reason: "duplicate" } as const;
  const remove = { reason: "other", observations: "Detalle de eliminación" } as const;
  await adminService.pauseProperty("p", pause);
  await adminService.reactivateProperty("p");
  await adminService.deleteProperty("p", remove);
  await adminService.propertyHistory("p");
  assert.deepEqual(requests.map((request) => [new URL(request.url).pathname, request.method]), [
    ["/api/admin/properties/p/pause", "PATCH"],
    ["/api/admin/properties/p/reactivate", "PATCH"],
    ["/api/admin/properties/p", "DELETE"],
    ["/api/admin/properties/p/history", "GET"],
  ]);
  assert.deepEqual(await requests[0].json(), pause);
  assert.equal(requests[1].body, null);
  assert.deepEqual(await requests[2].json(), remove);
});
