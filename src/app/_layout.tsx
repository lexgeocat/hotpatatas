import { DarkTheme, DefaultTheme, ThemeProvider as RouterThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Provider as PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TemaAppClaro, TemaAppOscuro } from '@/constants/tema';
import { useColorScheme, View } from 'react-native';
import { useEffect, useState } from 'react';
import { useDatos } from '@/store/use-datos';
import * as Font from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';

import AppTabs from '@/components/app-tabs';

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const marcarDbLista = useDatos((s) => s.marcarDbLista);
  const [fontsLoaded, setFontsLoaded] = useState(false);

  useEffect(() => {
    const loadFonts = async () => {
      await Font.loadAsync({
        'PlusJakartaSans_400Regular': PlusJakartaSans_400Regular,
        'PlusJakartaSans_500Medium': PlusJakartaSans_500Medium,
        'PlusJakartaSans_600SemiBold': PlusJakartaSans_600SemiBold,
        'PlusJakartaSans_700Bold': PlusJakartaSans_700Bold,
        'SpaceGrotesk_400Regular': SpaceGrotesk_400Regular,
        'SpaceGrotesk_500Medium': SpaceGrotesk_500Medium,
        'SpaceGrotesk_600SemiBold': SpaceGrotesk_600SemiBold,
        'SpaceGrotesk_700Bold': SpaceGrotesk_700Bold,
      });
      setFontsLoaded(true);
    };
    loadFonts();
  }, []);

  useEffect(() => {
    // La primera consulta a la DB (en datosInicio) inicializa esquema + seed.
    // Marcamos lista tras un tick para que el splash nativo desaparezca limpio.
    const t = setTimeout(() => {
      marcarDbLista();
      SplashScreen.hideAsync();
    }, 0);
    return () => clearTimeout(t);
  }, [marcarDbLista]);

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: '#FAF6F1', justifyContent: 'center', alignItems: 'center' }}>
          <StatusBar style="dark" />
        </View>
      </SafeAreaProvider>
    );
  }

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