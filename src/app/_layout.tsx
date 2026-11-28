import { DarkTheme, DefaultTheme, ThemeProvider as RouterThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Provider as PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TemaAppClaro, TemaAppOscuro } from '@/constants/tema';
import { useColorScheme, View } from 'react-native';
import { useEffect } from 'react';
import { useDatos } from '@/store/use-datos';

import AppTabs from '@/components/app-tabs';

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const marcarDbLista = useDatos((s) => s.marcarDbLista);

  useEffect(() => {
    // La primera consulta a la DB (en datosInicio) inicializa esquema + seed.
    // Marcamos lista tras un tick para que el splash nativo desaparezca limpio.
    const t = setTimeout(() => {
      marcarDbLista();
      SplashScreen.hideAsync();
    }, 0);
    return () => clearTimeout(t);
  }, [marcarDbLista]);

  const isDark = colorScheme === 'dark';
  const theme = isDark ? TemaAppOscuro : TemaAppClaro;
  const routerTheme = isDark ? DarkTheme : DefaultTheme;
  const bg = theme.colors.background;

  return (
    <SafeAreaProvider>
      <RouterThemeProvider value={routerTheme}>
        <PaperProvider theme={theme}>
          <View style={{ flex: 1, backgroundColor: bg }}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <AppTabs />
          </View>
        </PaperProvider>
      </RouterThemeProvider>
    </SafeAreaProvider>
  );
}