import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { Building2, House } from "lucide-react";
import { useFormValidation } from "../hooks/use-form-validation";
import { createUserFormValues, validateUserForm } from "../lib/user-form";
import { cn } from "../lib/utils";
import type { AuthUser, UserFormValues, UserRole } from "../types/user";
import { Button } from "./ui/button";
import { InputField } from "./ui/input-field";
import { Label } from "./ui/label";
import { FieldError } from "./ui/field-error";

interface UserFormProps {
  role: UserRole;
  initialUser?: AuthUser;
  withPassword?: boolean;
  emailField?: "editable" | "hidden";
  publisherFields?: boolean;
  submitLabel: string;
  onSubmit: (values: UserFormValues) => void | boolean | Promise<void | boolean>;
  onCancel?: () => void;
  isSubmitting?: boolean;
  formError?: string;
  serverErrors?: Partial<Record<keyof UserFormValues, string>>;
  guided?: boolean;
}

const registrationSteps = ["Tus datos", "Tu cuenta"] as const;
const publisherTypes = [
  { value: "individual", label: "Propietario particular", icon: House },
  { value: "agency", label: "Inmobiliaria", icon: Building2 },
] as const;

export default function UserForm({ role, initialUser, withPassword = false, emailField = "editable", publisherFields = false, submitLabel, onSubmit, onCancel, isSubmitting = false, formError, serverErrors = {}, guided = false }: UserFormProps) {
  const [values, setValues] = useState(() => createUserFormValues(initialUser));
  const [step, setStep] = useState(0);
  const stepNumberId = useId();
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const stepError = useRef<HTMLParagraphElement>(null);
  const isPublisherRequest = publisherFields && Boolean(initialUser);
  const agency = publisherFields && values.publisherType === "agency";
  const validate = () => {
    const errors = validateUserForm(values, role, withPassword, publisherFields);
    if (emailField === "hidden") errors.email = undefined;
    if (isPublisherRequest) {
      errors.firstName = undefined;
      errors.lastName = undefined;
    }
    return errors;
  };
  const { errors, fieldProps, errorId, validateForm, touch } = useFormValidation(validate);

  useEffect(() => {
    if (guided) stepHeading.current?.focus({ preventScroll: true });
  }, [guided, step]);

  useEffect(() => {
    if (guided && formError) stepError.current?.focus();
  }, [guided, formError]);

  function input(field: keyof UserFormValues, label: string, options: ComponentProps<"input"> = {}) {
    return <InputField
      {...fieldProps(field)} label={label} required value={values[field]}
      onChange={(event) => setValues({ ...values, [field]: event.target.value })}
      {...options} className={cn(publisherFields && "h-11 border-border shadow-none", options.className)}
      disabled={isSubmitting || options.disabled} error={errors[field] ?? serverErrors[field]} errorId={errorId(field)}
    />;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    if (guided && step === 0) {
      const errors = validate();
      const fields: (keyof UserFormValues)[] = ["firstName", "lastName", "phone"];
      fields.forEach((field) => touch(field));
      const firstInvalid = fields.find((field) => errors[field]);
      if (firstInvalid) {
        const form = event.currentTarget;
        requestAnimationFrame(() => form.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus());
        return;
      }
      setStep(1);
      return;
    }
    if (!validateForm(event.currentTarget)) return;
    const succeeded = await onSubmit(values);
    if (succeeded !== false) setValues((previous) => ({ ...previous, password: "", passwordConfirm: "" }));
  }

  const emailInput = emailField !== "hidden" && input("email", "Correo electrónico", {
    type: "email", autoComplete: "email",
  });
  const nameInputs = <>
    {input("firstName", agency ? "Nombre de la persona responsable" : "Nombre", { autoComplete: "given-name" })}
    {input("lastName", agency ? "Apellido de la persona responsable" : "Apellido", { autoComplete: "family-name" })}
  </>;
  const phoneInput = input("phone", publisherFields ? "WhatsApp / teléfono" : "WhatsApp / teléfono (opcional)", {
    type: "tel", autoComplete: "tel", required: publisherFields,
  });
  const passwordInputs = <>
    {input("password", "Contraseña", { type: "password", autoComplete: "new-password", placeholder: "Al menos 6 caracteres" })}
    {input("passwordConfirm", "Repetir contraseña", { type: "password", autoComplete: "new-password" })}
  </>;

  if (guided) {
    return (
      <form noValidate onSubmit={submit} className="flex min-h-0 flex-col" aria-busy={isSubmitting}>
        <div className="flex shrink-0 items-center gap-3 border-b px-5 py-2.5 sm:px-7">
          <p id={stepNumberId} className="shrink-0 text-xs font-medium text-foreground/70">
            Paso {step + 1} de {registrationSteps.length}
          </p>
          <div className="flex flex-1 gap-1.5" aria-hidden="true">
            {registrationSteps.map((title, index) => (
              <span key={title} className={cn("h-1.5 flex-1 rounded-full", index <= step ? "bg-primary" : "bg-border")} />
            ))}
          </div>
        </div>

        <div key={step} className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">
          <div className="space-y-1">
            <h3 ref={stepHeading} tabIndex={-1} aria-describedby={stepNumberId} className="font-grotesk text-lg leading-tight font-semibold outline-none">
              {registrationSteps[step]}
            </h3>
            <p className="text-sm text-foreground/70">
              {step === 0 ? "Los campos con * son obligatorios." : "Usá un correo al que tengas acceso para verificar tu cuenta."}
            </p>
          </div>
          {step === 0 ? (
            <>
              <div className="grid gap-4 min-[480px]:grid-cols-2">{nameInputs}</div>
              {phoneInput}
            </>
          ) : (
            <>
              {emailInput}
              {withPassword && <div className="grid gap-4 min-[480px]:grid-cols-2">{passwordInputs}</div>}
            </>
          )}
          <FieldError ref={stepError} tabIndex={-1} variant="banner">{formError}</FieldError>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 border-t bg-muted/40 px-5 pt-3 sm:px-7">
          {step === 1 ? (
            <Button type="button" variant="outline" className="grow" aria-label="Volver al paso anterior" disabled={isSubmitting} onClick={() => setStep(0)}>
              Volver
            </Button>
          ) : onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>}
          <Button type="submit" className="grow" disabled={isSubmitting}>
            {isSubmitting ? "Procesando..." : step === 0 ? "Continuar" : submitLabel}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-6" aria-busy={isSubmitting}>
      <p className="text-sm text-muted-foreground">Los campos con * son obligatorios.</p>
      {publisherFields ? (
        <>
          <fieldset disabled={isSubmitting} className="min-w-0">
            <legend className="mb-3 text-sm font-medium">Tipo de publicador <span aria-hidden="true">*</span></legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {publisherTypes.map(({ value, label, icon: Icon }) => (
                <Label key={value} className={cn(
                  "flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring/50",
                  values.publisherType === value ? "border-primary bg-accent/60 dark:bg-muted" : "border-border bg-background hover:bg-muted/50",
                  isSubmitting && "pointer-events-none opacity-60",
                )}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">{label}</span>
                  <input {...fieldProps("publisherType")} id={`${fieldProps("publisherType").id}-${value}`}
                    type="radio" required value={value} checked={values.publisherType === value} className="size-4 shrink-0 accent-primary"
                    onChange={() => setValues({ ...values, publisherType: value, agencyName: value === "individual" ? "" : values.agencyName })} />
                </Label>
              ))}
            </div>
            <FieldError id={errorId("publisherType")}>{errors.publisherType}</FieldError>
          </fieldset>

          <section className="space-y-4 border-t border-border pt-5">
            <h3 className="text-base font-semibold">Identificación y contacto</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {!isPublisherRequest && nameInputs}
              {agency && <div className="sm:col-span-2">
                {input("agencyName", "Nombre / Razón social de la inmobiliaria", { autoComplete: "organization" })}
              </div>}
              {input("taxId", agency ? "CUIT fiscal con el que opera la inmobiliaria" : "CUIT/CUIL del propietario", { inputMode: "numeric", placeholder: "20-12345678-9" })}
              {phoneInput}
            </div>
          </section>

          {withPassword && <section className="space-y-4 border-t border-border pt-5">
            <div className="space-y-1">
              <h3 className="text-base font-semibold">Datos de acceso</h3>
              <p className="text-sm text-muted-foreground">Usá un correo al que tengas acceso para verificar tu cuenta.</p>
            </div>
            {emailInput}
            <div className="grid gap-4 sm:grid-cols-2">{passwordInputs}</div>
          </section>}
        </>
      ) : (
        <>
          <div className="grid gap-4">{nameInputs}</div>
          {emailInput}
          {phoneInput}
          {withPassword && <div className="space-y-4">{passwordInputs}</div>}
        </>
      )}
      {publisherFields && <FieldError variant="banner">{formError}</FieldError>}
      <div className={cn("flex flex-col-reverse gap-3 sm:flex-row", publisherFields && "border-t border-border pt-4 sm:justify-end")}>
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>}
        <Button type="submit" className={publisherFields ? undefined : "flex-1"} disabled={isSubmitting}>{isSubmitting ? "Procesando..." : submitLabel}</Button>
      </div>
      {!publisherFields && formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
    </form>
  );
}
