import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
} from 'expo-router/ui';
import { Pressable, StyleSheet, Text } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Paleta } from '@/constants/tema';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild style={styles.tabList}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton icon="home" label="Inicio" />
        </TabTrigger>
        <TabTrigger name="inventario" href="/inventario" asChild>
          <TabButton icon="box" label="Inventario" />
        </TabTrigger>
        <TabTrigger name="movimientos" href="/movimientos" asChild>
          <TabButton icon="swap-vertical" label="Movimientos" />
        </TabTrigger>
        <TabTrigger name="reportes" href="/reportes" asChild>
          <TabButton icon="chart-bar" label="Reportes" />
        </TabTrigger>
        <TabTrigger name="ajustes" href="/ajustes" asChild>
          <TabButton icon="cog" label="Ajustes" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

function TabButton({ isFocused, children, ...props }: { icon: string; label: string; isFocused?: boolean; [key: string]: any }) {
  const { icon, label } = props as any;
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [
        styles.tabButton,
        isFocused && styles.tabButtonFocused,
        pressed && styles.tabButtonPressed,
      ]}>
      <MaterialCommunityIcons
        name={icon}
        size={22}
        color={isFocused ? Paleta.terracota : Paleta.tintaSecundaria}
      />
      <Text style={[
        styles.tabLabel,
        isFocused && styles.tabLabelFocused,
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabList: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderTopWidth: 1,
    borderTopColor: Paleta.borde,
    backgroundColor: Paleta.superficie,
  },
  tabButton: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    minWidth: 70,
  },
  tabButtonFocused: {},
  tabButtonPressed: {
    opacity: 0.7,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: Paleta.tintaSecundaria,
  },
  tabLabelFocused: {
    color: Paleta.terracota,
    fontWeight: '600',
  },
});