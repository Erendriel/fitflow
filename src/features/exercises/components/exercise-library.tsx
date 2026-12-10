import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton } from '@/shared/components';
import { colors, radius, spacing } from '@/shared/theme';

import { useExercises } from '../hooks/use-exercises';
import { useFavorites } from '../hooks/use-favorites';
import { emptyFilters, filterExercises } from '../services/filter-exercises';
import { ExerciseCard } from './exercise-card';
import { ExerciseFilters } from './exercise-filters';

const NO_FAVORITES: ReadonlySet<string> = new Set();

/**
 * Searchable, filterable exercise catalog. It is its own vertical scroll container
 * (a FlatList), so mount it as the screen body, not inside a ScrollView.
 */
/** `header` renders above the filters inside the list, so it scrolls with it (e.g. the screen's segment control). */
export function ExerciseLibrary({ header }: { header?: ReactNode } = {}) {
  const [filters, setFilters] = useState(emptyFilters);
  const exercises = useExercises();
  const favorites = useFavorites().data ?? NO_FAVORITES;
  const results = exercises.data ? filterExercises(exercises.data.data, filters, favorites) : [];

  return (
    <FlatList
      data={results}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <ExerciseCard
          exercise={item}
          favorite={favorites.has(item.id)}
          onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: item.id } })}
        />
      )}
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          <ExerciseFilters
            filters={filters}
            onChange={setFilters}
            resultCount={exercises.data ? results.length : null}
            fromCache={exercises.data?.fromCache ?? false}
          />
        </View>
      }
      ListEmptyComponent={
        exercises.isPending ? (
          <LoadingList />
        ) : exercises.isError ? (
          <ErrorState
            title="Couldn't load exercises"
            message="Check your connection and try again."
            onRetry={() => void exercises.refetch()}
          />
        ) : (
          <EmptyState
            icon={{ ios: 'magnifyingglass', android: 'search' }}
            title="No matching exercises"
            message="Try another search or fewer filters."
            action={{ label: 'Clear filters', onPress: () => setFilters(emptyFilters) }}
          />
        )
      }
      refreshControl={
        <RefreshControl
          refreshing={exercises.isRefetching}
          onRefresh={() => void exercises.refetch()}
          tintColor={colors.textMuted}
        />
      }
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
      style={styles.list}
    />
  );
}

function LoadingList() {
  return (
    <View style={styles.skeletons}>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} height={104} radius={radius.md} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.lg },
  list: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md },
  skeletons: { gap: spacing.md },
});
