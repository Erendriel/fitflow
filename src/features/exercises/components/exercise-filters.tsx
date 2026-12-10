import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip, Icon, SectionHeader, Text } from '@/shared/components';
import { colors, spacing } from '@/shared/theme';

import { CATEGORIES, DIFFICULTIES, EQUIPMENT, type Equipment } from '../schemas';
import { emptyFilters, hasActiveFilters, type ExerciseFilters as Filters } from '../services/filter-exercises';
import { categoryLabels, difficultyLabels, equipmentLabels } from '../services/labels';
import { heartFillIcon } from './category-icons';
import { SearchField } from './search-field';

export type ExerciseFiltersProps = {
  filters: Filters;
  onChange: (filters: Filters) => void;
  /** null while the catalog is loading. */
  resultCount: number | null;
  fromCache: boolean;
};

const toggleIn = (list: Equipment[], item: Equipment) =>
  list.includes(item) ? list.filter((e) => e !== item) : [...list, item];

export function ExerciseFilters({ filters, onChange, resultCount, fromCache }: ExerciseFiltersProps) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  return (
    <View style={styles.container}>
      <SearchField value={filters.query} onChangeText={(query) => set({ query })} />

      <ChipRow>
        {CATEGORIES.map((c) => (
          <Chip
            key={c}
            label={categoryLabels[c]}
            selected={filters.category === c}
            onPress={() => set({ category: filters.category === c ? null : c })}
          />
        ))}
      </ChipRow>

      <ChipRow>
        <Chip
          label="Favorites"
          icon={heartFillIcon}
          selected={filters.favoritesOnly}
          onPress={() => set({ favoritesOnly: !filters.favoritesOnly })}
        />
        <Divider />
        {DIFFICULTIES.map((d) => (
          <Chip
            key={d}
            label={difficultyLabels[d]}
            selected={filters.difficulty === d}
            onPress={() => set({ difficulty: filters.difficulty === d ? null : d })}
          />
        ))}
        <Divider />
        {EQUIPMENT.map((e) => (
          <Chip
            key={e}
            label={equipmentLabels[e]}
            selected={filters.equipment.includes(e)}
            onPress={() => set({ equipment: toggleIn(filters.equipment, e) })}
          />
        ))}
      </ChipRow>

      {resultCount !== null && (
        <View accessibilityLiveRegion="polite">
          <SectionHeader
            title={`${resultCount} ${resultCount === 1 ? 'exercise' : 'exercises'}`}
            action={hasActiveFilters(filters) ? { label: 'Clear all', onPress: () => onChange(emptyFilters) } : undefined}
          />
        </View>
      )}
      {fromCache && (
        <View style={styles.cached}>
          <Icon name={{ ios: 'icloud.slash', android: 'cloud_off' }} size={14} color="textMuted" />
          <Text variant="caption">Offline. Showing saved exercises.</Text>
        </View>
      )}
    </View>
  );
}

function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.rowBleed}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, paddingBottom: spacing.xs },
  // Rows scroll edge to edge while chips line up with the screen padding.
  rowBleed: { marginHorizontal: -spacing.lg },
  row: { gap: spacing.sm, paddingHorizontal: spacing.lg, alignItems: 'center' },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginVertical: spacing.md, backgroundColor: colors.border },
  cached: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: -spacing.sm },
});
