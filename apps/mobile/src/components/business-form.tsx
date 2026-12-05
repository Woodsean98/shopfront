import { StyleSheet, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { TextField } from '@/components/text-field';
import { categories } from '@/constants/categories';
import { Spacing } from '@/constants/theme';
import type { BusinessInput } from '@/lib/api';
import { buttonLabels, type Business } from '@/lib/types';

export const emptyBusiness: BusinessInput = {
  name: '',
  category: categories[0],
  town: '',
  description: '',
  website: '',
  buttonLabel: 'Enquire',
};

export function businessToInput(business: Business): BusinessInput {
  return {
    name: business.name,
    category: business.category,
    town: business.town,
    description: business.description ?? '',
    website: business.website ?? '',
    buttonLabel: business.button_label,
  };
}

export function businessIsReady(value: BusinessInput): boolean {
  return value.name.trim().length >= 2 && value.town.trim().length >= 2;
}

type BusinessFormProps = {
  value: BusinessInput;
  onChange: (value: BusinessInput) => void;
};

// The fields for setting up or editing a business. Used at sign-up and from the profile.
export function BusinessForm({ value, onChange }: BusinessFormProps) {
  const set = <K extends keyof BusinessInput>(key: K, next: BusinessInput[K]) => onChange({ ...value, [key]: next });

  return (
    <View style={styles.form}>
      <TextField
        label="Business name"
        value={value.name}
        onChangeText={(text) => set('name', text)}
        maxLength={60}
        autoCapitalize="words"
      />
      <TextField
        label="Town or area you cover"
        value={value.town}
        onChangeText={(text) => set('town', text)}
        maxLength={60}
        autoCapitalize="words"
      />
      <ChoiceChips
        label="What kind of business?"
        options={categories.map((category) => ({ value: category as string, label: category as string }))}
        value={value.category}
        onChange={(category) => set('category', category)}
      />
      <ChoiceChips
        label="Button under your videos"
        options={buttonLabels.map((label) => ({ value: label, label }))}
        value={value.buttonLabel}
        onChange={(label) => set('buttonLabel', label)}
      />
      <TextField
        label="About the business (optional)"
        value={value.description}
        onChangeText={(text) => set('description', text)}
        maxLength={500}
        multiline
        style={styles.multiline}
      />
      <TextField
        label="Website (optional)"
        value={value.website}
        onChangeText={(text) => set('website', text)}
        maxLength={200}
        autoCapitalize="none"
        keyboardType="url"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
  multiline: {
    minHeight: 96,
    paddingTop: Spacing.two,
    textAlignVertical: 'top',
  },
});
