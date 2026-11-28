import { NativeTabs } from 'expo-router/native-tabs';
import { Paleta } from '@/constants/tema';

/**
 * Tabs nativas (SDK 58). Usamos símbolos del sistema (SF en iOS / Material en
 * Android) en vez de vectores JS: más liviano y se integra mejor con el SO.
 *
 * `disableAutomaticContentInsets` deja el control del safe area a nuestro
 * componente `Pantalla`, evitando padding doble.
 */
export default function AppTabs() {
  return (
    <NativeTabs
      backgroundColor={Paleta.superficie}
      indicatorColor={Paleta.terracota}
      labelStyle={{ selected: { color: Paleta.terracota, fontWeight: '600' } }}
      iconColor={{ default: Paleta.gris, selected: Paleta.terracota }}
      disableTransparentOnScrollEdge>
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Inicio</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'house', selected: 'house.fill' }}
          md="home"
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="inventario" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Inventario</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'shippingbox', selected: 'shippingbox.fill' }}
          md="inventory_2"
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="movimientos" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Movimientos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="arrow.up.arrow.down"
          md="swap_vert"
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="reportes" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Reportes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }}
          md="bar_chart"
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="ajustes" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Ajustes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'gearshape', selected: 'gearshape.fill' }}
          md="settings"
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}