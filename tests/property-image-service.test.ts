import assert from "node:assert/strict";
import { test } from "node:test";
import { uploadPropertyImages } from "../src/services/propertyImageService.ts";

const photos = [
  new File(["frente"], "frente.png", { type: "image/png" }),
  new File(["fondo"], "fondo.jpg", { type: "image/jpeg" }),
];

test("sube las fotos como multipart y conserva el orden de la selección", async (t) => {
  let request: Request | undefined;
  const images = photos.map(({ name }) => ({ url: `https://storage.example/${name}`, path: name }));
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    request = new Request(input, init);
    return Response.json({ images }, { status: 201 });
  });

  assert.deepEqual(await uploadPropertyImages(photos), images);
  assert.ok(request);
  assert.equal(request.method, "POST");
  assert.equal(new URL(request.url).pathname, "/api/publisher/property-images");
  assert.match(request.headers.get("Content-Type") ?? "", /^multipart\/form-data; boundary=/);
  const sentPhotos = (await request.formData()).getAll("images");
  assert.ok(sentPhotos.every((photo) => photo instanceof File));
  assert.deepEqual(sentPhotos.map(({ name, type }) => [name, type]), photos.map(({ name, type }) => [name, type]));
});

test("conserva el motivo y el estado HTTP cuando la API rechaza las fotos", async (t) => {
  const message = "La imagen 2 debe ser un archivo JPEG, PNG o WebP válido.";
  t.mock.method(globalThis, "fetch", async () => Response.json({ error: message }, { status: 400 }));

  await assert.rejects(uploadPropertyImages(photos), { name: "ApiError", status: 400, message });
});
