# Form Recipes

Reference for the `forms-validation` skill. Use the project's form and schema libraries; React Hook Form + Zod are used for illustration.

## 1. Schema as the single source of truth

```ts
// features/update-profile/model/profileFormSchema.ts
import { z } from 'zod';

export const profileFormSchema = z
  .object({
    name: z.string().trim().min(2, 'validation.nameMin').max(80, 'validation.nameMax'),
    email: z.string().trim().email('validation.email'),
    phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'validation.phone'),
    password: z.string().min(8, 'validation.passwordMin'),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'validation.passwordMismatch',
  });

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
```

- Error messages are keys or codes mapped to localized copy in the UI; the schema stays presentation-agnostic when i18n exists.
- Trim/normalize in the schema (`trim()`) so the submitted values and validation agree.

## 2. Form hook with resolver

```tsx
// features/update-profile/ui/UpdateProfileForm.tsx
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { profileFormSchema, type ProfileFormValues } from '../model/profileFormSchema';

const DEFAULT_VALUES = {
  name: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

export function UpdateProfileForm({ onSubmit }: { onSubmit: (values: ProfileFormValues) => Promise<void> }) {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    defaultValues: DEFAULT_VALUES,
    resolver: zodResolver(profileFormSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      applyServerErrors(error, setError); // maps field errors or sets root error
    }
  });

  return (
    <form onSubmit={submit} noValidate>
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <TextField label="Phone" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
      <TextField label="Password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
      <TextField label="Confirm password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
      {errors.root?.message && <p role="alert">{errors.root.message}</p>}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : 'Save profile'}
      </button>
    </form>
  );
}
```

`applyServerErrors` maps API field errors into `setError(field, { type: 'server', message })` and unmapped errors into `setError('root', { message })`. `mode: 'onSubmit'` with `reValidateMode: 'onChange'` matches the recommended validation timing.

## 3. Accessible field primitive

```tsx
// shared/ui/text-field/TextField.tsx
import { forwardRef, useId, type ComponentPropsWithoutRef } from 'react';

interface TextFieldProps extends ComponentPropsWithoutRef<'input'> {
  label: string;
  error?: string;
  hint?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, hint, id, ...inputProps },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="form-field">
      <label htmlFor={inputId}>{label}</label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {hint && <p id={hintId}>{hint}</p>}
      {error && (
        <p id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
});
```

This primitive wires label/error/hint ids once (follow `design-system` and `frontend-security` for shared UI and user text handling).

## 4. Mapping server errors

```ts
// features/update-profile/model/applyServerErrors.ts
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { isApiError } from '@/shared/api/apiError';

export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): void {
  if (!isApiError(error)) {
    setError('root', { message: 'errors.unexpected' });
    return;
  }

  const fieldErrors = error.fieldErrors ?? {};
  const knownFields = Object.keys(fieldErrors) as Path<T>[];
  for (const field of knownFields) {
    setError(field, { type: 'server', message: fieldErrors[field] });
  }

  if (knownFields.length === 0) {
    setError('root', { message: `errors.${error.code}` });
  }
}
```

- Server field errors overwrite/append client errors for the same field and keep values.
- Focus the error summary or first invalid field after submit failure (use `setFocus` or explicit refs).
- Network errors (no fieldErrors) produce a root message with retry guidance.

## 5. Submit state and error summary

```tsx
const errorEntries = Object.entries(errors);
return (
  <form onSubmit={submit} noValidate>
    {errors.root?.message && <p role="alert">{errors.root.message}</p>}
    {submitCount > 0 && Object.keys(errors).length > 0 && (
      <div role="alert" tabIndex={-1} ref={errorSummaryRef}>
        <h2>Fix the highlighted fields</h2>
        <ul>
          {Object.entries(fields).map(([name, { label, ref }]) =>
            errors[name] ? (
              <li key={name}>
                <a href={`#${name}`} onClick={(event) => { event.preventDefault(); ref.focus(); }}>
                  {label}: {errors[name]?.message}
                </a>
              </li>
            ) : null,
          )}
        </ul>
      </div>
    )}
    {/* fields */}
  </form>
);
```

On failed submit focus the summary (`errorSummaryRef.current?.focus()`), keep `aria-invalid` and `aria-describedby` on fields. Keep actual implementation consistent with the project's form library APIs.

## 6. Dynamic fields with stable ids

```tsx
const { fields, append, remove } = useFieldArray({ control, name: 'items' });

{fields.map((field, index) => (
  <fieldset key={field.id}>
    <legend>Item {index + 1}</legend>
    <TextField label="Title" error={errors.items?.[index]?.title?.message} {...register(`items.${index}.title`)} />
    <button type="button" onClick={() => remove(index)}>Remove item</button>
  </fieldset>
))}
<button type="button" onClick={() => append({ title: '', quantity: 1 })}>Add item</button>
```

- Use `field.id` (generated stable id) as key, never array index.
- Array-level validation (`min(1)`, `max(10)`) in schema; show array error near list.
- Remove buttons need accessible names including context when multiple rows exist (`aria-label={`Remove item ${index + 1}`}`).

## 7. Multi-step form skeleton

```ts
type WizardStep = 'shipping' | 'payment' | 'review';
```

- Store all step values in one form instance at the wizard root (or a reducer), validate current step schema on Next, allow Back without losing data.
- On step change, focus the step heading (`tabIndex={-1}`) and announce step progress (`Step 2 of 3`).
- On final submit, validate full schema; map server errors back to the step/field that owns them if possible.
- Persist draft only when required; version + validate on restore; clear after success.

## 8. Tests for forms

```tsx
it('submits valid values and maps server errors to fields', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn().mockRejectedValueOnce(
    new ApiError('validation', 422, 'Validation failed', { email: 'Email is already used' }),
  );
  render(<UpdateProfileForm onSubmit={onSubmit} />);

  await user.click(screen.getByRole('button', { name: 'Save profile' }));
  expect(screen.getByText('validation.nameMin')).toBeInTheDocument();
  expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');

  await user.type(screen.getByLabelText('Name'), 'Ada Lovelace');
  await user.type(screen.getByLabelText('Email'), 'ada@example.com');
  await user.type(screen.getByLabelText('Phone'), '+1 555 0100');
  await user.type(screen.getByLabelText('Password'), 'correct horse');
  await user.type(screen.getByLabelText('Confirm password'), 'correct horse');
  await user.click(screen.getByRole('button', { name: 'Save profile' }));

  expect(await screen.findByText('Email is already used')).toBeInTheDocument();
  expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace');
});
```

Test also: valid submit payload, pending state disables submit, network error keeps values and shows root message, keyboard-only submission, error focus movement.

## 9. Quick checklist

- [ ] Schema defines values and rules; types inferred, no duplicates.
- [ ] Labels, errors, hints wired programmatically; required/optional clear.
- [ ] Validation timing sensible; errors clear as fixed.
- [ ] Submit keeps values on failure; server field errors mapped; pending state prevents double submit.
- [ ] Success behavior intentional (reset/redirect/toast/close).
- [ ] Dynamic fields use stable keys; conditional fields clear values/errors.
- [ ] No sensitive data persisted/logged unnecessarily; security rules respected.
- [ ] Tests cover validation, server errors, pending and happy path.
