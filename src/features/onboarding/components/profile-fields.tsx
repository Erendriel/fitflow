import { zodResolver } from '@hookform/resolvers/zod';
import { useRef } from 'react';
import { useForm, type Control } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { FormTextField } from '@/shared/components';

import { profileFormSchema, type ProfileValues } from '../schemas';

// Age is typed as text and coerced by the schema on submit.
export type ProfileForm = { name: string; age: string };

export function useProfileForm(defaults: { name?: string | null; age?: number | null }) {
  return useForm<ProfileForm, unknown, ProfileValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: { name: defaults.name ?? '', age: defaults.age != null ? String(defaults.age) : '' },
  });
}

type Props = {
  control: Control<ProfileForm, unknown, ProfileValues>;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
};

export function ProfileFields({ control, onSubmitEditing, autoFocus }: Props) {
  const ageRef = useRef<TextInputInstance>(null);
  return (
    <>
      <FormTextField
        control={control as unknown as Control<ProfileForm>} // FormTextField is typed for forms without a transform
        name="name"
        label="Name"
        testID="profile-name-input"
        placeholder="What should we call you?"
        autoComplete="given-name"
        textContentType="givenName"
        autoCapitalize="words"
        autoFocus={autoFocus}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => ageRef.current?.focus()}
      />
      <FormTextField
        ref={ageRef}
        control={control as unknown as Control<ProfileForm>}
        name="age"
        label="Age"
        testID="profile-age-input"
        placeholder="30"
        keyboardType="number-pad"
        maxLength={3}
        returnKeyType="done"
        onSubmitEditing={onSubmitEditing}
      />
    </>
  );
}
