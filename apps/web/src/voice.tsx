import { useCallback, useEffect, useState } from 'react';
import { AudioLines, Check, Copy, Download, ExternalLink } from 'lucide-react';
import { api, type Snapshot } from './model';

type PairingStatus = { active: boolean; expires: number | null; lastSeen: number | null };

export function VoiceShortcut() {
  return <div className="voice-shortcut">
    <AudioLines size={20} aria-hidden="true" />
    <div><strong>Hold, speak, release.</strong>
      <p>Use your Agent Mode shortcut. For <kbd>control</kbd> + <kbd>option</kbd>, hold both keys, ask a question, then release.</p>
      <small>Check your Agent Mode shortcut in VoiceOS Settings.</small>
    </div>
  </div>;
}

export function VoicePanel({ base, state }: { base: string; state: Snapshot }) {
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<PairingStatus | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [useVoicePreview, setUseVoicePreview] = useState(false);
  const inspectingLocalPreview = ['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '4174';
  useEffect(() => {
    if (!inspectingLocalPreview) return;
    const controller = new AbortController();
    const path = '/v1' + base + '/pairing/manifest?origin=' + encodeURIComponent(location.origin);
    fetch(path, { signal: controller.signal }).then(async response => {
      if (response.ok) {
        const manifest = await response.json();
        if (!controller.signal.aborted) setUseVoicePreview(manifest.version === '0.2.0');
      }
    }).catch(() => {});
    return () => controller.abort();
  }, [base, inspectingLocalPreview]);
  const preview = location.hostname.endsWith('.preview.devinapps.com');
  const refresh = useCallback(async () => {
    const value = await api<PairingStatus>(base + '/pairing');
    setStatus(value);
    if (!value.active) setToken('');
  }, [base]);
  useEffect(() => {
    const check = () => { void refresh().catch(err => setError((err as Error).message)); };
    check();
    const timer = window.setInterval(check, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  async function copy(value: string, label: string) {
    try { await navigator.clipboard.writeText(value); setMessage(label + ' copied.'); }
    catch { setError('Clipboard access is unavailable. Select and copy the field manually.'); }
  }
  async function pair(revoke = false) {
    setBusy(true); setError(''); setMessage('');
    try {
      if (revoke) { await api(base + '/pairing', undefined, 'DELETE'); setToken(''); setMessage('Pairing revoked.'); }
      else {
        const value = await api<{ token: string }>(base + '/pairing', { confirm: true });
        setToken(value.token);
        setMessage('Paste this token into VoiceOS. It expires in two hours.');
      }
      await refresh();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }
  if (useVoicePreview) {
    const url = new URL('/p/' + state.projectId + '/explore?voice=1', location.origin);
    url.port = '4176';
    return <section className="form-stack voice-setup">
      <h3>Continue in the VoiceOS preview</h3>
      <p>The local preview on port 4176 supports the latest gallery and camera roll commands. Open this project there to finish pairing.</p>
      <a className="btn primary self-start" href={url.href}>Continue setup <ExternalLink size={15} /></a>
    </section>;
  }
  return <div className="form-stack voice-setup">
    <div className="connection-state" role="status">
      {status?.active && status.lastSeen ? <Check size={20} /> : <AudioLines size={20} />}
      <div><strong>{!status ? 'Checking pairing…' : !status.active ? 'Ready to pair' : status.lastSeen ? 'Connected to VoiceOS' : 'Waiting for your first command'}</strong>
        <p>{status?.active && status.lastSeen ? 'Last activity ' + new Date(status.lastSeen).toLocaleTimeString() : 'Connect your memories to VoiceOS Agent Mode.'}</p>
        {status?.active && status.expires && <small>Token expires at {new Date(status.expires).toLocaleTimeString()}</small>}
      </div>
    </div>
    {preview && <p className="setup-note">This preview requires a Devin login. For VoiceOS, run Everwhere on your Mac and open its local address to create a project and pair there. Preview project IDs and tokens belong to this server.</p>}
    <section className="voice-start" aria-labelledby="voice-start-title">
      <h3 id="voice-start-title">1. Open Everwhere in VoiceOS</h3>
      <p>In VoiceOS, open <strong>Custom → Everwhere</strong> and choose <strong>Configure</strong>. If it’s already paired, use your Agent Mode shortcut to ask about this project.</p>
    </section>
    <details className="voice-pairing" open={!status?.lastSeen || !!token}>
      <summary>2. Pair this project</summary>
      <div className="form-stack">
        <p className="muted">Click Create pairing token, copy the three fields into VoiceOS, and save. You can keep these settings if VoiceOS is already connected.</p>
        <label>API origin<div className="copy-field"><input readOnly value={location.origin} onFocus={e => e.target.select()} /><button className="icon-btn" aria-label="Copy API origin" onClick={() => void copy(location.origin, 'API origin')}><Copy size={15} /></button></div></label>
        <label>Project ID<div className="copy-field"><input readOnly value={state.projectId} onFocus={e => e.target.select()} /><button className="icon-btn" aria-label="Copy project ID" onClick={() => void copy(state.projectId, 'Project ID')}><Copy size={15} /></button></div></label>
        {token && <label>Pairing token<div className="copy-field"><input type="password" readOnly value={token} autoComplete="off" onFocus={e => e.target.select()} /><button className="icon-btn" aria-label="Copy pairing token" onClick={() => void copy(token, 'Pairing token')}><Copy size={15} /></button></div></label>}
        <div className="button-row"><button className="btn primary" disabled={busy} onClick={() => void pair()}><AudioLines size={16} /> {busy ? 'Updating…' : status?.active ? 'Replace pairing token' : 'Create pairing token'}</button>
          <button className="btn" disabled={busy || !status?.active} onClick={() => void pair(true)}>Revoke token</button></div>
        <p className="muted">Tokens expire after two hours. Create a replacement here and update the integration’s pairing token in VoiceOS. Replacing or revoking a token removes the previous token’s access.</p>
      </div>
    </details>
    <section className="voice-start" aria-labelledby="voice-test-title">
      <h3 id="voice-test-title">3. Try a voice command</h3>
      <VoiceShortcut />
      <div className="voice-example"><div><small>Try your first question</small><p>“What memory is open in Everwhere?”</p></div>
        <button className="icon-btn" aria-label="Copy example question" onClick={() => void copy('What memory is open in Everwhere?', 'Example question')}><Copy size={16} /></button></div>
      <p className="muted">Keep Everwhere running. A successful command updates the bridge activity above.</p>
    </section>
    <details className="voice-install">
      <summary>Everwhere isn’t listed in VoiceOS?</summary>
      <p>Install the Everwhere integration folder on the Mac running VoiceOS. It contains <code>voiceos.integration.json</code>. Node.js 24+ must be available to the desktop app.</p>
      <p>Choose Settings → Agent Mode → Integrations → Install from folder and select the Everwhere repository folder with its Node dependencies installed. If Everwhere is already installed, use Reload after updating the folder.</p>
      <div className="voice-links"><a className="text-button" href="https://docs.voiceos.com/integrations/distribution" target="_blank" rel="noreferrer">VoiceOS installation guide <ExternalLink size={13} /></a>
        <a className="text-button" href="https://github.com/xingexu/terminalhacks/blob/main/README.md#voiceos" target="_blank" rel="noreferrer">Everwhere setup guide <ExternalLink size={13} /></a>
        <a className="text-button" href={'/v1' + base + '/pairing/manifest?origin=' + encodeURIComponent(location.origin)} download="voiceos.integration.json"><Download size={13} /> Download server manifest</a></div>
      <p className="muted">For a different server address, replace the repository’s manifest with this download before importing. It declares the server’s hostname.</p>
    </details>
    {message && <p className="muted" role="status">{message}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}
