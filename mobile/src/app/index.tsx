import { Redirect } from 'expo-router';

import { useSession } from '@/providers/session';

// Entrada do app, fora das guardas: é onde o app abre e para onde os links de retorno do login
// levam. Quem já está pronto vai para Hoje; os outros, para as boas-vindas do onboarding.
export default function Index() {
  const { ready } = useSession();
  return <Redirect href={ready ? '/today' : '/welcome'} />;
}
