import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import PropertyForm from "../src/components/PropertyForm";
import { mockProperties } from "../src/data/mock/properties";

vi.mock("../src/services/locationService", () => ({ getProvinces: async () => ({ provinces: [] }) }));

it("muestra y guarda las comodidades que corresponden al tipo de inmueble", async () => {
  const user = userEvent.setup();
  const submit = vi.fn(async () => {});
  render(<PropertyForm initialProperty={mockProperties[0]} onSubmit={submit} onCancel={() => undefined} submitLabel="Guardar cambios" />);

  async function goToDetails() {
    for (let step = 0; step < 3; step++) {
      await user.click(screen.getByRole("button", { name: "Continuar" }));
    }
  }

  async function changeType(type: string) {
    await user.click(screen.getByRole("button", { name: /Datos básicos/ }));
    screen.getByRole("combobox", { name: /Tipo de inmueble/ }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: type }));
    await goToDetails();
  }

  const amenities = () => within(screen.getByRole("group", { name: "Comodidades" }));
  const buildingLabels = ["Patio", "Balcón", "Aire acondicionado", "Calefacción", "Parrilla", "Pileta", "Estacionamiento"];
  await goToDetails();
  expect(amenities().getAllByRole("checkbox")).toHaveLength(buildingLabels.length);
  for (const label of buildingLabels) expect(amenities().getByRole("checkbox", { name: label })).toBeTruthy();
  expect(amenities().getByRole("checkbox", { name: "Patio", checked: true })).toBeTruthy();
  await user.click(amenities().getByRole("checkbox", { name: "Pileta" }));

  for (const type of ["Departamento", "Local Comercial"]) {
    await changeType(type);
    expect(amenities().getAllByRole("checkbox")).toHaveLength(buildingLabels.length);
    expect(amenities().getByRole("checkbox", { name: "Pileta", checked: true })).toBeTruthy();
  }

  await changeType("Terreno");
  const landLabels = ["Cercado perimetral", "Medianeras", "Terreno nivelado", "Terreno en esquina", "Acceso pavimentado"];
  expect(amenities().getAllByRole("checkbox")).toHaveLength(landLabels.length);
  for (const label of landLabels) expect(amenities().getByRole("checkbox", { name: label, checked: false })).toBeTruthy();
  await user.click(amenities().getByRole("checkbox", { name: "Terreno en esquina" }));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

  expect(submit).toHaveBeenCalledOnce();
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ propertyType: "land", amenities: ["corner_lot"] }),
  }));
});
