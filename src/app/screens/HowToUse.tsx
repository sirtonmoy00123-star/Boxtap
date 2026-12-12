import { useState, type ReactNode } from 'react';
import { CircleCheck, Smartphone } from 'lucide-react';
import { useApp } from '../context';
import { navigate } from '../router';
import { Button, Icon, Page } from '../ui';
import { canPromptInstall, isInstalled, platform, promptInstall, type Platform } from '../../core/pwa/install';
import type { Key } from '../../i18n/i18n';

/**
 * How to use Baksho: step-by-step "add to home screen" for iPhone and Android, so it opens like an app.
 * The steps for this phone come first; once Baksho runs from its icon the steps give way to an "all set" note.
 */
export function HowToUse() {
  const { t } = useApp();
  const p = platform();
  const [installed] = useState(isInstalled());
  const [canPrompt, setCanPrompt] = useState(canPromptInstall());
  const install = async () => { await promptInstall(); setCanPrompt(false); };

  // This phone's steps first, then the others (desktop users see both phone guides after their own).
  const order: Platform[] = p === 'ios' ? ['ios', 'android'] : p === 'android' ? ['android', 'ios'] : ['desktop', 'ios', 'android'];

  return (
    <Page title={t('help.title')} back={() => navigate('/settings')}>
      <section className="mt-4 rounded-md bg-surface p-4">
        <div className="flex items-center gap-3">
          <img src="/icons/baksho.svg" alt="" width={40} height={40} className="h-10 w-10 shrink-0" />
          <h2 className="text-title2">{t('help.installTitle')}</h2>
        </div>
        <p className="mt-2 text-text-2">{t('help.installWhy')}</p>
      </section>

      {installed ? (
        <section className="mt-4 rounded-md bg-surface p-4" data-testid="help-installed">
          <p className="flex items-center gap-2 font-medium"><Icon as={CircleCheck} size={20} className="text-accent" />{t('help.installed')}</p>
          {p === 'ios' && <p className="mt-3 rounded-md bg-surface-2 p-3 text-subhead text-warning">{t('help.iosKeepIcon')}</p>}
        </section>
      ) : order.map((os, i) => (
        <section key={os} className="mt-4 rounded-md bg-surface p-4" data-testid={`help-${os}`}>
          <h3 className="flex items-center gap-2 text-headline">
            <Icon as={Smartphone} size={20} className="text-text-2" />
            {t(`help.${os}.title` as Key)}
            {i === 0 && p !== 'desktop' && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-footnote text-text-2">{t('help.thisPhone')}</span>}
          </h3>
          {os === 'ios' && <IosSteps />}
          {os === 'android' && <AndroidSteps showButton={p === 'android' && canPrompt} onInstall={() => void install()} />}
          {os === 'desktop' && <p className="mt-2">{t('install.desktopStep')}</p>}
        </section>
      ))}
    </Page>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="mt-3 list-decimal space-y-2 pl-5">{children}</ol>;
}

function IosSteps() {
  const { t } = useApp();
  const notSafari = platform() === 'ios' && /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  return (
    <>
      {notSafari && <p className="mt-2 font-medium">{t('install.iosChrome')}</p>}
      <Steps>
        <li>{t('help.ios.step1')}</li>
        <li>{t('help.ios.step2')} <ShareIcon /></li>
        <li>{t('help.ios.step3')}</li>
        <li>{t('help.ios.step4')}</li>
        <li>{t('help.ios.step5')}</li>
      </Steps>
      <p className="mt-3 text-subhead text-text-2">{t('help.ios.tip')}</p>
      <p className="mt-3 rounded-md bg-surface-2 p-3 text-subhead text-warning">{t('install.iosNote')}</p>
      <p className="mt-2 rounded-md bg-surface-2 p-3 text-subhead text-warning">{t('help.iosKeepIcon')}</p>
    </>
  );
}

function AndroidSteps({ showButton, onInstall }: { showButton: boolean; onInstall: () => void }) {
  const { t } = useApp();
  return (
    <>
      {showButton && (
        <div className="mt-3">
          <Button className="w-full" onClick={onInstall}>{t('install.button')}</Button>
          <p className="pt-2 text-footnote text-text-2">{t('help.android.quick')}</p>
        </div>
      )}
      <Steps>
        <li>{t('help.android.step1')}</li>
        <li>{t('help.android.step2')}</li>
        <li>{t('help.android.step3')}</li>
        <li>{t('help.android.step4')}</li>
        <li>{t('help.android.step5')}</li>
      </Steps>
      <p className="mt-3 text-subhead text-text-2">{t('help.android.tip')}</p>
    </>
  );
}

function ShareIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom text-accent" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 3v12M7 8l5-5 5 5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="4" y="11" width="16" height="10" rx="2" />
    </svg>
  );
}
