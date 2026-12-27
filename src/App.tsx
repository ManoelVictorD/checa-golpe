import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  analyze,
  applyReputation,
  MAX_INPUT_LENGTH,
  type AnalysisResult,
  type ReputationFinding,
} from './lib/analyze';
import { EXAMPLES } from './lib/examples';
import { checkReputation, DEFAULT_REPUTATION_SETTINGS, type ReputationSettings } from './lib/reputation';
import { checkInputSchema, reputationSettingsSchema } from './lib/schemas';
import {
  clearHistory,
  deleteCheck,
  getSetting,
  listChecks,
  saveCheck,
  setSetting,
} from './db/db';
import { Shield, LogoShield } from './components/Shield';
import { VerdictCard } from './components/VerdictCard';
import { AnalyzingOverlay } from './components/AnalyzingOverlay';
import { VerdictReveal } from './components/VerdictReveal';

type Tab = 'checar' | 'historico' | 'exemplos' | 'aprenda' | 'ajustes';

const TABS: { id: Tab; label: string }[] = [
  { id: 'checar', label: 'Checar' },
  { id: 'historico', label: 'Histórico' },
  { id: 'exemplos', label: 'Exemplos' },
  { id: 'aprenda', label: 'Aprenda' },
  { id: 'ajustes', label: 'Ajustes' },
];

const VERDICT_LABEL: Record<string, string> = {
  golpe: 'É GOLPE',
  suspeito: 'SUSPEITO',
  seguro: 'PARECE SEGURO',
};

const VERDICT_CHIP: Record<string, string> = {
  golpe: 'bg-alert-600 text-white',
  // warn-700 (#92400E) e não warn-600: texto branco sobre #B45309 dá ~4,0:1
  // (abaixo dos 4,5:1 do WCAG AA); sobre #92400E dá ~5,5:1.
  suspeito: 'bg-warn-700 text-white',
  seguro: 'bg-safe-600 text-white',
};

const GOLPE_TYPES = [
  {
    title: 'Conta bloqueada / CPF bloqueado',
    text: 'Mensagem diz que sua conta, CPF ou linha será bloqueada e manda clicar para regularizar. Empresa séria não bloqueia por SMS ou WhatsApp, ela avisa no aplicativo oficial.',
  },
  {
    title: 'Encomenda retida / taxa de entrega',
    text: 'Fala que sua encomenda está parada e cobra uma taxa por link. Os Correios não cobram taxa por mensagem. Se você não espera encomenda, é golpe.',
  },
  {
    title: 'Prêmio, Pix ou dinheiro esquecido',
    text: 'Diz que você ganhou dinheiro, sorteio ou "valores a receber" e pede para clicar e confirmar dados. Prêmio que você não esperava é golpe.',
  },
  {
    title: 'Falso suporte pedindo código',
    text: 'Alguém se passa pelo suporte do WhatsApp, do banco ou da operadora e pede o código de verificação que chegou por SMS. O código é a chave da sua conta: nunca passe para ninguém.',
  },
  {
    title: 'Boleto ou Pix falso',
    text: 'Manda um boleto ou QR Code Pix para pagar, dizendo que é de uma conta que você deve. Antes de pagar, confira no aplicativo oficial se a cobrança existe de verdade.',
  },
  {
    title: 'Emprego ou empréstimo fácil',
    text: 'Promete vaga com salário alto ou empréstimo aprovado sem consulta, e pede uma taxa ou seus dados para "liberar". Vaga e empréstimo de verdade não cobram taxa antes.',
  },
];

const IF_CLICKED_STEPS = [
  'Não digite mais nada e feche a página ou o aplicativo.',
  'Se digitou senha, troque a senha AGORA no aplicativo oficial (não pelo link).',
  'Se passou código de verificação, sua conta pode ter sido tomada: tente recuperar pelo aplicativo oficial e avise seus contatos.',
  'Se digitou dado do cartão, ligue para o banco e peça para bloquear o cartão.',
  'Se fez um Pix, ligue para o seu banco e peça o bloqueio do valor (MED, Mecanismo Especial de Devolução).',
  'Avise o banco ou a empresa que foi imitada, pelo canal oficial.',
  'Denuncie o golpe na SaferNet (safernet.org.br) e, se houve prejuízo, registre um boletim de ocorrência.',
];

// Share target: texto compartilhado (WhatsApp/SMS/e-mail) chega por
// parâmetro de URL (?texto=, ?titulo=, ?link=). Lido uma vez, na
// inicialização do estado — sem efeito de sincronização
// (react-hooks/set-state-in-effect).
function readSharedText(): string {
  const params = new URLSearchParams(window.location.search);
  return [params.get('texto'), params.get('titulo'), params.get('link')]
    .filter((v): v is string => Boolean(v))
    .join('\n')
    .trim();
}

export default function App() {
  const [tab, setTab] = useState<Tab>('checar');

  // Título único por aba (WCAG 2.4.2), para a pessoa saber onde está
  // ao trocar de seção ou ao voltar pela aba do navegador.
  useEffect(() => {
    const titulos: Record<Tab, string> = {
      checar: 'Checar uma mensagem: Checa-Golpe',
      historico: 'Histórico de checagens: Checa-Golpe',
      exemplos: 'Exemplos de golpe: Checa-Golpe',
      aprenda: 'Aprenda a se proteger: Checa-Golpe',
      ajustes: 'Ajustes de reputação: Checa-Golpe',
    };
    document.title = titulos[tab];
  }, [tab]);
  const [input, setInput] = useState(readSharedText);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [reputationUnavailable, setReputationUnavailable] = useState(false);
  const [reputationNote, setReputationNote] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  // Fluxo da experiência: ocioso → escaneamento animado → veredito em tela
  // cheia. Fechar o veredito volta para 'idle' (o cartão continua abaixo).
  const [phase, setPhase] = useState<'idle' | 'analyzing' | 'revealed'>('idle');
  const [copied, setCopied] = useState(false);
  const [settings, setSettings] = useState<ReputationSettings>(DEFAULT_REPUTATION_SETTINGS);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const liveHistory = useLiveQuery(() => listChecks(50), []);
  // O histórico é derivado direto da consulta ao vivo (Dexie): sem estado
  // espelhado e sem efeito de sincronização (react-hooks/set-state-in-effect).
  const history = liveHistory ?? [];

  // Carrega as configurações de reputação (só do aparelho).
  useEffect(() => {
    void (async () => {
      const [enabled, provider, apiKey] = await Promise.all([
        getSetting('reputation.enabled'),
        getSetting('reputation.provider'),
        getSetting('reputation.apiKey'),
      ]);
      setSettings({
        enabled: enabled === 'true',
        provider: provider === 'phishtank' ? 'phishtank' : 'safebrowsing',
        apiKey: apiKey ?? '',
      });
    })();
  }, []);

  const runCheck = useCallback(
    async (text: string) => {
      const parsed = checkInputSchema.safeParse(text);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Texto inválido.');
        setResult(null);
        return;
      }
      setError('');
      setChecking(true);
      setCopied(false);
      setReputationUnavailable(false);
      setReputationNote('');
      try {
        const base = analyze(parsed.data);
        if ('code' in base) {
          setError(base.message);
          setResult(null);
          return;
        }
        let finalResult = base;
        if (settings.enabled && settings.apiKey.trim() && base.urls.length > 0) {
          const { findings, unavailable } = await checkReputation(
            base.urls.map((u) => u.raw),
            settings,
          );
          const flagged: ReputationFinding[] = findings.filter((f) => f.flagged);
          if (flagged.length > 0) {
            finalResult = applyReputation(base, flagged);
          }
          if (unavailable) {
            setReputationUnavailable(true);
            setReputationNote(
              'A checagem de reputação online não respondeu agora, o veredito usou só a análise do aparelho.',
            );
          } else if (findings.length > 0) {
            setReputationNote(
              `Reputação online consultada (${findings.map((f) => f.provider).join(', ')}): nenhum registro de perigo, o veredito segue a análise local.`,
            );
          }
        }
        setResult(finalResult);
        // A revelação começa ANTES de salvar no histórico: o IndexedDB é
        // assíncrono e pode demorar (ou falhar) sem que o veredito espere
        // — a pessoa não fica olhando para "CHECANDO…" por causa do banco.
        setPhase('analyzing');
        await saveCheck({
          input: parsed.data.slice(0, 2000),
          verdict: finalResult.verdict,
          score: finalResult.score,
          reasonCount: finalResult.reasons.length,
          createdAt: Date.now(),
        });
        // Sem scrollIntoView aqui: a revelação em tela cheia já é o destino
        // — rolar o fundo por baixo dela só desloca a página à toa.
      } finally {
        setChecking(false);
      }
    },
    [settings],
  );

  // Share target: texto compartilhado do WhatsApp/SMS/e-mail chega por
  // parâmetro de URL (?texto=, ?titulo=, ?link=) e já abre checado.
  const shareHandled = useRef(false);
  useEffect(() => {
    if (shareHandled.current) return;
    shareHandled.current = true;
    // O texto já está no estado inicial (readSharedText); aqui só falta
    // rodar a checagem e limpar a URL. A checagem é agendada para logo
    // após a montagem (não é setState síncrono dentro do efeito).
    const shared = readSharedText();
    if (shared) {
      queueMicrotask(() => {
        void runCheck(shared);
      });
      // Limpa os parâmetros da URL para não rechecar ao recarregar.
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [runCheck]);

  const handleCopy = useCallback(async () => {
    if (!result) return;
    const lines = [
      `Checa-Golpe, ${VERDICT_LABEL[result.verdict]} (risco ${result.score}/100)`,
      '',
      'Por que:',
      ...result.reasons.map((r) => `- ${r.title}`),
      '',
      'O que fazer:',
      ...result.guidance.map((g, i) => `${i + 1}. ${g}`),
      '',
      result.caveat,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
    } catch {
      setError('Não consegui copiar automaticamente, selecione o texto e copie manualmente.');
    }
  }, [result]);

  const saveSettings = useCallback(async () => {
    const parsed = reputationSettingsSchema.safeParse(settings);
    if (!parsed.success) {
      setSettingsError(parsed.error.issues[0]?.message ?? 'Configuração inválida.');
      setSettingsSaved(false);
      return;
    }
    if (parsed.data.enabled && !parsed.data.apiKey.trim()) {
      setSettingsError('Para ligar a reputação online, cole a sua chave gratuita.');
      setSettingsSaved(false);
      return;
    }
    setSettingsError('');
    await setSetting('reputation.enabled', String(parsed.data.enabled));
    await setSetting('reputation.provider', parsed.data.provider);
    await setSetting('reputation.apiKey', parsed.data.apiKey);
    setSettingsSaved(true);
  }, [settings]);

  const newCheck = useCallback(() => {
    setInput('');
    setResult(null);
    setError('');
    setCopied(false);
    setReputationNote('');
    setPhase('idle');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRevealDone = useCallback(() => {
    setPhase('revealed');
  }, []);

  // Fechar a revelação pousa no cartão do veredito (que fica abaixo do
  // formulário), para a pessoa reler sem procurar.
  const handleRevealClose = useCallback(() => {
    setPhase('idle');
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  return (
    <div className="min-h-screen bg-white text-ink-900">
      {/* Escaneamento animado e revelação do veredito em tela cheia */}
      {phase === 'analyzing' && <AnalyzingOverlay onDone={handleRevealDone} />}
      {phase === 'revealed' && result && (
        <VerdictReveal
          result={result}
          reputationUnavailable={reputationUnavailable}
          onCopy={() => void handleCopy()}
          copied={copied}
          onNewCheck={newCheck}
          onClose={handleRevealClose}
        />
      )}
      {/* Topo */}
      <header className="sticky top-0 z-10 border-b-2 border-alert-600 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <LogoShield size={40} />
          <div>
            <h1 className="font-display text-xl font-extrabold leading-none tracking-tight">
              CHECA-GOLPE
            </h1>
            <p className="mt-0.5 text-xs font-medium text-ink-600">
              Cole o link ou a mensagem e descubra se é golpe, em linguagem simples.
            </p>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 pb-2" aria-label="Seções do app">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-alert-600/40 ${
                tab === t.id ? 'bg-alert-600 text-white' : 'bg-alert-50 text-alert-700 ring-1 ring-alert-600/20 hover:bg-alert-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-5">
        {tab === 'checar' && (
          <div className="lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-start lg:gap-8">
          <div>
            {/* Faixa de confiança */}
            <div className="flex items-start gap-3 rounded-2xl bg-safe-50 p-4 ring-1 ring-safe-600/20">
              <Shield verdict="seguro" size={44} />
              <p className="text-sm leading-relaxed text-ink-600">
                <strong className="text-ink-900">Grátis, sem conta e offline.</strong> A
                checagem acontece no seu aparelho, nada do que você cola sai daqui. A
                reputação online é opcional e desligada por padrão.
              </p>
            </div>

            <form
              className="mt-5"
              onSubmit={(e) => {
                e.preventDefault();
                void runCheck(input);
              }}
            >
              <label htmlFor="suspect-input" className="font-display block text-lg font-extrabold tracking-tight">
                O que chegou para você?
              </label>
              <p className="mt-1 text-sm text-ink-600">
                Cole o link, a mensagem do WhatsApp, o SMS ou o e-mail, do jeito que chegou,
                sem apagar nada.
              </p>
              <textarea
                id="suspect-input"
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, MAX_INPUT_LENGTH))}
                rows={7}
                maxLength={MAX_INPUT_LENGTH}
                placeholder={'Exemplo:\nTIM: Seu CPF sera bloqueado em 24h... Regularize: http://accdntlm.site/...'}
                className="mt-3 w-full rounded-2xl border-2 border-ink-400/40 bg-white p-4 text-base leading-relaxed placeholder:text-ink-400 focus:border-alert-600 focus:outline-none focus:ring-4 focus:ring-alert-600/20"
                aria-describedby="input-help"
              />
              <p id="input-help" className="mt-1 text-right text-xs text-ink-400">
                {input.length.toLocaleString('pt-BR')} / {MAX_INPUT_LENGTH.toLocaleString('pt-BR')} caracteres
              </p>
              {error && (
                <p role="alert" data-estado="erro" className="mt-2 rounded-2xl bg-alert-50 p-3 text-sm font-bold text-alert-700 ring-1 ring-alert-600/30">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={checking || input.trim().length === 0}
                className="mt-3 w-full rounded-2xl bg-alert-600 py-4 text-xl font-extrabold tracking-wide text-white shadow-lg shadow-alert-600/20 transition hover:bg-alert-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-alert-600/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {checking ? 'CHECANDO…' : '🛡 CHECAR AGORA'}
              </button>
              <p className="mt-2 text-center text-xs text-ink-400">
                Ou compartilhe a mensagem direto do WhatsApp, SMS ou e-mail para o Checa-Golpe.
              </p>
            </form>

            {reputationNote && (
              <p className="mt-4 rounded-2xl bg-white p-3 text-sm text-ink-600 ring-1 ring-ink-400/20">
                {reputationNote}
              </p>
            )}

            <div ref={resultRef}>
              {result && (
                <VerdictCard
                  result={result}
                  reputationUnavailable={reputationUnavailable}
                  onCopy={() => void handleCopy()}
                  copied={copied}
                  onNewCheck={newCheck}
                />
              )}
            </div>
          </div>
          {/* Painel lateral desktop: a coluna estreita central com vazio
              dos lados parecia inacabada (auditoria 16/12/2026). */}
          <aside className="mt-8 rounded-2xl bg-white p-5 ring-1 ring-ink-400/20 lg:sticky lg:top-32 lg:mt-0" aria-label="Sinais que entregam o golpe">
            <h2 className="font-display text-lg font-extrabold tracking-tight">Sinais que entregam o golpe</h2>
            <ul className="mt-3 space-y-3 text-sm leading-relaxed text-ink-600">
              <li><strong className="text-ink-900">Urgência e ameaça:</strong> “bloqueado em 24h”, “última chance”, “conta será encerrada”.</li>
              <li><strong className="text-ink-900">Link estranho:</strong> endereço parecido com o do banco, mas com letras trocadas ou domínio esquisito.</li>
              <li><strong className="text-ink-900">Pedido de segredo:</strong> senha, código do SMS ou Pix para “confirmar” a conta, banco nenhum pede isso.</li>
              <li><strong className="text-ink-900">Prêmio do nada:</strong> você ganhou algo sem ter participado de nada, mas precisa pagar uma taxa.</li>
            </ul>
            <button type="button" onClick={() => setTab('exemplos')} className="mt-4 w-full rounded-2xl bg-alert-50 px-4 py-3 text-sm font-bold text-alert-700 ring-1 ring-alert-600/20 transition hover:bg-alert-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-alert-600/40">
              Ver exemplos reais de golpe
            </button>
            <p className="mt-3 text-xs leading-relaxed text-ink-400">Na dúvida, não clique: abra o aplicativo oficial da empresa ou ligue para o número do cartão.</p>
          </aside>
          </div>
        )}

        {tab === 'historico' && (
          <>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Histórico de verificações</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">
              Tudo fica só no seu aparelho. Apague quando quiser, ninguém mais vê isso.
            </p>
            {history.length === 0 ? (
              <p data-estado="vazio" className="mt-5 rounded-2xl bg-alert-50 p-4 text-base text-ink-600 ring-1 ring-alert-600/20">
                Nenhuma verificação ainda. Cole uma mensagem na aba Checar e veja o veredito aqui.
              </p>
            ) : (
              <>
                <ul className="mt-4 space-y-3">
                  {history.map((item) => (
                    <li key={item.id} className="rounded-2xl bg-white p-4 ring-1 ring-ink-400/20">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${VERDICT_CHIP[item.verdict]}`}>
                          {VERDICT_LABEL[item.verdict]} · {item.score}/100
                        </span>
                        <span className="text-xs text-ink-400">
                          {new Date(item.createdAt).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-600">{item.input}</p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setInput(item.input);
                            setTab('checar');
                            window.scrollTo({ top: 0 });
                          }}
                          className="rounded-full bg-alert-50 px-3 py-1.5 text-xs font-bold text-alert-700 ring-1 ring-alert-600/20 hover:bg-alert-100"
                        >
                          Checar de novo
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteCheck(item.id ?? 0)}
                          className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-ink-600 ring-1 ring-ink-400/30 hover:bg-alert-50"
                        >
                          Apagar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmClear) {
                      void clearHistory();
                      setConfirmClear(false);
                    } else {
                      setConfirmClear(true);
                    }
                  }}
                  className="mt-5 w-full rounded-2xl bg-white px-4 py-3 text-base font-bold text-alert-700 ring-2 ring-alert-600 transition hover:bg-alert-50"
                >
                  {confirmClear ? 'Tem certeza? Toque de novo para apagar tudo' : 'Apagar todo o histórico'}
                </button>
              </>
            )}
          </>
        )}

        {tab === 'exemplos' && (
          <>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Exemplos para aprender</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">
              Golpes de verdade (sem dados pessoais) e mensagens legítimas. Toque em
              &ldquo;Testar este exemplo&rdquo; para ver o que o Checa-Golpe diz.
            </p>
            <ul className="mt-4 space-y-3">
              {EXAMPLES.map((example) => (
                <li key={example.id} className="rounded-2xl bg-white p-4 ring-1 ring-ink-400/20 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink-900/5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-extrabold leading-snug">{example.title}</h3>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${VERDICT_CHIP[example.expected]}`}>
                      {VERDICT_LABEL[example.expected]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-ink-400">Chegou por {example.channel}</p>
                  <blockquote className="mt-2 rounded-xl bg-alert-50 p-3 text-sm leading-relaxed text-ink-900">
                    {example.text}
                  </blockquote>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">
                    <strong className="text-ink-900">O que aprender:</strong> {example.lesson}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setInput(example.text);
                      setTab('checar');
                      void runCheck(example.text);
                      window.scrollTo({ top: 0 });
                    }}
                    className="mt-3 w-full rounded-2xl bg-alert-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-alert-700"
                  >
                    Testar este exemplo
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {tab === 'aprenda' && (
          <>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Aprenda a reconhecer um golpe</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">
              Golpe sempre usa os mesmos truques. Aprenda os 6 mais comuns, e o que fazer se
              você já clicou.
            </p>

            <div className="mt-5 rounded-3xl border-2 border-alert-600 bg-alert-50 p-5">
              <h3 className="font-display text-lg font-extrabold tracking-tight">
                A regra de ouro
              </h3>
              <p className="mt-1 text-base leading-relaxed">
                <strong>Nunca clique em link que chegou por mensagem.</strong> Abra o aplicativo
                oficial da empresa ou digite o endereço no navegador. Se a mensagem for real, a
                informação vai estar lá também.
              </p>
            </div>

            <h3 className="font-display mt-6 text-lg font-extrabold tracking-tight">Os 6 golpes mais comuns</h3>
            <ul className="mt-3 space-y-3">
              {GOLPE_TYPES.map((g, i) => (
                <li key={g.title} className="rounded-2xl bg-white p-4 ring-1 ring-ink-400/20">
                  <p className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-alert-600 text-sm font-extrabold text-white">
                      {i + 1}
                    </span>
                    <span>
                      <strong className="block text-base">{g.title}</strong>
                      <span className="mt-0.5 block text-sm leading-relaxed text-ink-600">{g.text}</span>
                    </span>
                  </p>
                </li>
              ))}
            </ul>

            <h3 className="font-display mt-6 text-lg font-extrabold tracking-tight">
              Já cliquei (ou já digitei meus dados). E agora?
            </h3>
            <ol className="mt-3 space-y-2">
              {IF_CLICKED_STEPS.map((step, i) => (
                <li key={step} className="flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-ink-400/20">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-safe-600 text-sm font-extrabold text-white">
                    {i + 1}
                  </span>
                  <span className="text-base leading-snug">{step}</span>
                </li>
              ))}
            </ol>

            <div className="mt-6 rounded-2xl bg-safe-50 p-4 ring-1 ring-safe-600/20">
              <h3 className="font-display text-base font-extrabold">Onde denunciar</h3>
              <ul className="mt-2 space-y-1 text-sm leading-relaxed text-ink-600">
                <li>
                  <strong className="text-ink-900">SaferNet</strong>, safernet.org.br, denúncia de golpe na internet.
                </li>
                <li>
                  <strong className="text-ink-900">Banco Central</strong>, se houve Pix, peça o MED no seu banco.
                </li>
                <li>
                  <strong className="text-ink-900">Delegacia</strong>, boletim de ocorrência se houve prejuízo.
                </li>
                <li>
                  <strong className="text-ink-900">ANPD</strong>, gov.br/anpd, se seus dados pessoais vazaram.
                </li>
              </ul>
            </div>
          </>
        )}

        {tab === 'ajustes' && (
          <>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Ajustes</h2>

            <section className="mt-4 rounded-3xl border-2 border-ink-400/20 bg-white p-5">
              <h3 className="font-display text-lg font-extrabold tracking-tight">
                Reputação online (opcional)
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">
                Por padrão, o Checa-Golpe funciona 100% offline, só com as heurísticas do
                aparelho. Se você tiver uma chave gratuita do Google Safe Browsing ou do
                PhishTank, pode ligar a checagem online: o app consulta se o endereço já está
                numa lista pública de golpes conhecidos.
              </p>
              <p className="mt-2 rounded-2xl bg-alert-50 p-3 text-sm leading-relaxed text-ink-600 ring-1 ring-alert-600/20">
                <strong className="text-ink-900">Privacidade:</strong> só o endereço (URL) é
                enviado à API pública, nunca o texto da mensagem. A chave fica só no seu
                aparelho e nunca vai para nenhum servidor nosso (não temos servidor).
              </p>

              <label className="mt-4 flex items-start gap-3 rounded-2xl bg-alert-50 p-3 ring-1 ring-alert-600/20">
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
                  className="mt-1 h-5 w-5 accent-[#b91c1c]"
                />
                <span className="text-base font-bold">Ligar a checagem de reputação online</span>
              </label>

              <fieldset className="mt-4">
                <legend className="text-sm font-bold text-ink-600">Provedor</legend>
                <div className="mt-1 flex gap-2">
                  {(
                    [
                      { id: 'safebrowsing', label: 'Google Safe Browsing' },
                      { id: 'phishtank', label: 'PhishTank' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSettings({ ...settings, provider: p.id })}
                      aria-pressed={settings.provider === p.id}
                      className={`flex-1 rounded-2xl px-3 py-2.5 text-sm font-bold transition ${
                        settings.provider === p.id
                          ? 'bg-alert-600 text-white'
                          : 'bg-white text-ink-900 ring-1 ring-ink-400/30 hover:bg-alert-50'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label htmlFor="api-key" className="mt-4 block text-sm font-bold text-ink-600">
                Sua chave gratuita ({settings.provider === 'phishtank' ? 'PhishTank' : 'Google Safe Browsing'})
              </label>
              <input
                id="api-key"
                type="password"
                autoComplete="off"
                value={settings.apiKey}
                onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                placeholder="Cole a chave aqui, ela fica só no seu aparelho"
                className="mt-1 w-full rounded-2xl border-2 border-ink-400/40 p-3 text-base placeholder:text-ink-400 focus:border-alert-600 focus:outline-none focus:ring-4 focus:ring-alert-600/20"
              />
              <p className="mt-1 text-xs leading-relaxed text-ink-400">
                Google Safe Browsing: console.cloud.google.com → ative a &ldquo;Safe Browsing
                API&rdquo; → crie uma chave. PhishTank: phishtank.org → conta gratuita →
                &ldquo;Developer&rdquo;. As duas são gratuitas para uso pessoal.
              </p>

              {settingsError && (
                <p role="alert" data-estado="erro" className="mt-3 rounded-2xl bg-alert-50 p-3 text-sm font-bold text-alert-700 ring-1 ring-alert-600/30">
                  {settingsError}
                </p>
              )}
              {settingsSaved && (
                <p role="status" className="mt-3 rounded-2xl bg-safe-50 p-3 text-sm font-bold text-safe-700 ring-1 ring-safe-600/30">
                  Ajustes salvos no aparelho.
                </p>
              )}
              <button
                type="button"
                onClick={() => void saveSettings()}
                className="mt-4 w-full rounded-2xl bg-alert-600 px-4 py-3 text-base font-extrabold text-white transition hover:bg-alert-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-alert-600/40"
              >
                Salvar ajustes
              </button>
            </section>

            <section className="mt-4 rounded-3xl border-2 border-ink-400/20 bg-white p-5">
              <h3 className="font-display text-lg font-extrabold tracking-tight">Sobre o Checa-Golpe</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">
                Versão 1.0.0, PWA instalável (Android e iOS). Nasceu como &ldquo;link-seguro&rdquo;
                e virou Checa-Golpe porque protege contra qualquer golpe, não só links.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                <strong className="text-ink-900">Limite honesto:</strong> este app verifica o
                que você cola ou compartilha. Ele não monitora suas mensagens sozinho, no
                iOS isso não é permitido, e no Android o monitoramento automático é uma
                evolução futura. O caminho hoje é: recebeu algo estranho, compartilhe com o
                Checa-Golpe antes de clicar.
              </p>
            </section>
          </>
        )}
      </main>

      <footer className="border-t-2 border-alert-600 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4 text-center">
          <p className="text-xs leading-relaxed text-ink-400">
            Checa-Golpe, protetor contra golpes para leigos. Grátis, sem conta, offline.
            <br />
            Este app ajuda a identificar golpes, mas não garante que algo é seguro. Na dúvida,
            confirme no canal oficial da empresa.
          </p>
        </div>
      </footer>
    </div>
  );
}
