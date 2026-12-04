// Settings → add a Removalist list: the same one-screen setup as first launch. The recovery code belongs to the
// phone and is set up at the first backup (usability review item 1).
import { useApp } from '../../context';
import { navigate } from '../../router';
import { RemovalistSetup } from './Setup';

export function AddRemovalistPage() {
  const { db, workspace, setWorkspace } = useApp();
  return (
    <RemovalistSetup db={db} lang={workspace?.language ?? 'en'}
      onCancel={() => navigate('/settings')}
      onDone={(ws) => { setWorkspace(ws); navigate('/', true); }} />
  );
}
