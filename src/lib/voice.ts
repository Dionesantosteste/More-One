import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExpoSpeechRecognitionErrorCode, ExpoSpeechRecognitionModule as SpeechModule } from 'expo-speech-recognition';

/**
 * Reconhecimento de fala do próprio aparelho (iOS/Android/navegador).
 * O módulo é nativo: no Expo Go ou numa build antiga ele não existe, e aí a voz simplesmente some da interface.
 */
function loadModule(): typeof SpeechModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('expo-speech-recognition') as typeof import('expo-speech-recognition')).ExpoSpeechRecognitionModule;
  } catch {
    return null;
  }
}

const mod = loadModule();

/** O app tem o módulo de voz (não garante que o aparelho reconheça pt-BR — isso é checado ao começar). */
export const voiceSupported = mod !== null;

/** Só uma tela escuta por vez: o assistente abre por cima da tela Hoje e as duas ouvem os mesmos eventos. */
let owner: symbol | null = null;

export type VoiceStatus = 'idle' | 'starting' | 'listening';
export type VoiceStart = 'started' | 'asked' | 'denied' | 'unavailable' | 'busy';

const ERRORS: Partial<Record<ExpoSpeechRecognitionErrorCode, string>> = {
  'no-speech': 'Não ouvi nada. Tente de novo.',
  'speech-timeout': 'Não ouvi nada. Tente de novo.',
  network: 'Sem internet para entender a fala. Tente de novo ou digite.',
  'audio-capture': 'Não consegui usar o microfone agora.',
  interrupted: 'A gravação foi interrompida.',
  busy: 'O microfone está ocupado. Tente de novo em instantes.',
  'language-not-supported': 'Este aparelho não reconhece fala em português. Digite sua mensagem.',
  'service-not-allowed': 'O reconhecimento de voz não está disponível neste aparelho. Digite sua mensagem.',
  'not-allowed': 'Libere o microfone e o reconhecimento de fala nos Ajustes para falar com o assistente.',
};
const FALLBACK_ERROR = 'Não consegui entender. Tente de novo ou digite.';

/** Palavras que o iOS deve priorizar ao transcrever. */
const HINTS = ['meta', 'hábito', 'desafio', 'tarefa', 'lembrete', 'todos os dias', 'vezes por semana', 'capítulos'];

/**
 * Fala → texto. `onText` recebe a frase completa quando a gravação termina.
 * `continuous`: só termina quando `stop()` é chamado (segurar para falar); sem ele, termina na pausa.
 */
export function useVoice(onText: (text: string) => void, { continuous = false }: { continuous?: boolean } = {}) {
  const [me] = useState(() => Symbol('voice'));
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const finals = useRef('');
  const partial = useRef('');
  const cancelled = useRef(false);
  const stopAsked = useRef(false);
  const failed = useRef(false);
  const cb = useRef(onText);

  useEffect(() => {
    cb.current = onText;
  }, [onText]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(t);
  }, [error]);

  useEffect(() => {
    if (!mod) return;
    const subs = [
      mod.addListener('start', () => {
        if (owner !== me) return;
        setStatus('listening');
        if (stopAsked.current) mod.stop();
      }),
      mod.addListener('result', (ev) => {
        if (owner !== me) return;
        const t = ev.results[0]?.transcript?.trim() ?? '';
        if (ev.isFinal) {
          finals.current = [finals.current, t].filter(Boolean).join(' ');
          partial.current = '';
        } else {
          partial.current = t;
        }
        setTranscript([finals.current, partial.current].filter(Boolean).join(' '));
      }),
      mod.addListener('error', (ev) => {
        if (owner !== me || ev.error === 'aborted') return;
        // Pausa sem fala no meio de uma frase já ouvida não é erro para o usuário.
        if ((ev.error === 'no-speech' || ev.error === 'speech-timeout') && (finals.current || partial.current)) return;
        failed.current = true;
        setError(ERRORS[ev.error] ?? FALLBACK_ERROR);
      }),
      mod.addListener('end', () => {
        if (owner !== me) return;
        owner = null;
        const text = [finals.current, partial.current].filter(Boolean).join(' ').trim();
        const deliver = !cancelled.current && !failed.current;
        finals.current = '';
        partial.current = '';
        setStatus('idle');
        setTranscript('');
        if (deliver && text) cb.current(text);
        else if (deliver) setError(ERRORS['no-speech'] ?? FALLBACK_ERROR);
      }),
    ];
    return () => {
      subs.forEach((s) => s.remove());
      if (owner === me) {
        owner = null;
        mod.abort();
      }
    };
  }, [me]);

  /**
   * Começa a ouvir. Na primeira vez pede permissão e devolve 'asked' sem gravar —
   * quem chamou decide se começa de novo (o dedo pode já ter saído do botão).
   */
  const start = useCallback(async (): Promise<VoiceStart> => {
    if (!mod) return 'unavailable';
    if (owner) return 'busy';
    setError(null);
    const perm = await mod.getPermissionsAsync();
    if (!perm.granted) {
      const asked = perm.canAskAgain ? await mod.requestPermissionsAsync() : perm;
      if (!asked.granted) {
        setError(ERRORS['not-allowed'] ?? FALLBACK_ERROR);
        return 'denied';
      }
      return 'asked';
    }
    if (!mod.isRecognitionAvailable()) {
      setError(ERRORS['service-not-allowed'] ?? FALLBACK_ERROR);
      return 'unavailable';
    }
    if (owner) return 'busy';
    owner = me;
    finals.current = '';
    partial.current = '';
    cancelled.current = false;
    stopAsked.current = false;
    failed.current = false;
    setTranscript('');
    setStatus('starting');
    mod.start({ lang: 'pt-BR', interimResults: true, continuous, addsPunctuation: true, contextualStrings: HINTS });
    return 'started';
  }, [me, continuous]);

  /** Para de ouvir e entrega o texto. */
  const stop = useCallback(() => {
    if (!mod || owner !== me) return;
    stopAsked.current = true;
    mod.stop();
  }, [me]);

  /** Para sem entregar nada. */
  const cancel = useCallback(() => {
    if (!mod || owner !== me) return;
    cancelled.current = true;
    mod.abort();
  }, [me]);

  return { supported: voiceSupported, status, listening: status !== 'idle', transcript, error, start, stop, cancel };
}
