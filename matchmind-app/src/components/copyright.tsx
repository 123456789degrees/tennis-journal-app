import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

// One consistent footer, reused across every screen instead of each one
// hand-rolling its own copy of the same text/style.
export function Copyright() {
  return (
    <View style={styles.wrap}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
        © 2026 MatchMind
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
        Developed by Joshua Hsu
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: Spacing.four, paddingBottom: Spacing.two, gap: Spacing.half },
  text: { textAlign: 'center' },
});
