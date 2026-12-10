import type { Ref } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { TextField, type TextFieldProps } from './text-field';

export type FormTextFieldProps<T extends FieldValues> = Omit<
  TextFieldProps,
  'value' | 'onChangeText' | 'onBlur' | 'error'
> & {
  control: Control<T>;
  name: FieldPath<T>;
  ref?: Ref<TextInputInstance>;
};

/** TextField bound to react-hook-form; shows the field's validation message. */
export function FormTextField<T extends FieldValues>({ control, name, ref, ...props }: FormTextFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur, ref: fieldRef }, fieldState: { error } }) => (
        <TextField
          // RHF needs the input to focus the first invalid field; callers may need it for "next" focus.
          ref={(node) => {
            fieldRef(node);
            if (typeof ref === 'function') ref(node);
            else if (ref) ref.current = node;
          }}
          value={value ?? ''}
          onChangeText={onChange}
          onBlur={onBlur}
          error={error?.message}
          {...props}
        />
      )}
    />
  );
}
