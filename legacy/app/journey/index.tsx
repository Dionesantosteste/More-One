/**
 * Redireciona o hub antigo (/journey) para a aba Desafios.
 */

import { Redirect } from 'expo-router';

export default function JourneyHubRedirect() {
  return <Redirect href="/(tabs)/challenges" />;
}
