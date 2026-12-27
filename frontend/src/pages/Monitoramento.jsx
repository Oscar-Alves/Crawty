import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Activity,
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Clock,
    Database,
    RefreshCw,
    ShieldAlert,
    Sparkles,
    XCircle,
} from 'lucide-react';
import { obterSaudeCrawlersApi } from '../services/api';
import { estaAutenticadoCorretor } from '../utils/authCorretor';

const formatarDataHora = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const BadgeStatus = ({ status }) => {
    if (status === 'falha') {
        return (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#e6c4a8] bg-[#f7eadb] px-2.5 py-0.5 text-[11px] font-bold text-[#8a2c14]">
                <XCircle size={12} />
                <span>Falha</span>
            </span>
        );
    }
    if (status === 'alerta') {
        return (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#e6d4a8] bg-[#f7eedb] px-2.5 py-0.5 text-[11px] font-bold text-[#774708]">
                <AlertTriangle size={12} />
                <span>Alerta</span>
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 rounded-md bg-sage px-2.5 py-0.5 text-[11px] font-bold text-forest">
            <CheckCircle2 size={12} />
            <span>Saudável</span>
        </span>
    );
};

const unificarFontes = (fontesBanco = [], ultimaExecucao = null) => {
    const mapaExec = new Map();
    for (const c of ultimaExecucao?.crawlers || []) {
        if (c.source) {
            mapaExec.set(c.source.toLowerCase(), c);
        }
    }

    const linhas = [];
    const fontesVistas = new Set();

    for (const fb of fontesBanco) {
        const chave = (fb.crawler_source || fb.imobiliaria || '').toLowerCase();
        const exec = mapaExec.get(chave);
        fontesVistas.add(chave);

        const statusFinal = exec?.status || fb.status_inferido || 'ok';
        let motivo = exec?.motivo || '';
        if (!motivo && fb.status_inferido === 'falha') {
            motivo = fb.dias_sem_atualizar !== null
                ? `Sem atualização há ${fb.dias_sem_atualizar} dias`
                : 'Nenhum imóvel ativo no banco';
        } else if (!motivo && fb.status_inferido === 'alerta') {
            motivo = `Última atualização há ${fb.dias_sem_atualizar} dias`;
        }

        linhas.push({
            nome: fb.imobiliaria || exec?.source || 'Desconhecida',
            source: fb.crawler_source || exec?.source || '',
            status: statusFinal,
            ativosBanco: fb.ativos ?? 0,
            inativosBanco: fb.inativos ?? 0,
            capturadosUltima: exec?.total ?? null,
            tempoUltima: exec?.tempo ?? null,
            ultimaAtualizacao: fb.ultima_atualizacao,
            diasSemAtualizar: fb.dias_sem_atualizar,
            motivo,
        });
    }

    for (const [chave, exec] of mapaExec.entries()) {
        if (fontesVistas.has(chave)) continue;
        linhas.push({
            nome: exec.source,
            source: exec.source,
            status: exec.status || 'falha',
            ativosBanco: exec.ativos_no_banco ?? 0,
            inativosBanco: 0,
            capturadosUltima: exec.total ?? 0,
            tempoUltima: exec.tempo ?? 0,
            ultimaAtualizacao: null,
            diasSemAtualizar: null,
            motivo: exec.motivo || 'Fonte sem registros ativos no banco',
        });
    }

    const pesoStatus = { falha: 0, alerta: 1, ok: 2 };
    return linhas.sort((a, b) => {
        const diff = (pesoStatus[a.status] ?? 3) - (pesoStatus[b.status] ?? 3);
        if (diff !== 0) return diff;
        return a.nome.localeCompare(b.nome, 'pt-BR');
    });
};

const BannerAlertas = ({ problemas, anomaliasNorm }) => {
    if (problemas.length === 0 && anomaliasNorm === 0) return null;

    return (
        <div className="mb-6 rounded-xl border border-[#e6d4a8] bg-[#f7eedb] p-5">
            <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 shrink-0 text-[#774708]" size={22} />
                <div className="min-w-0 flex-1">
                    <h2 className="font-display text-xl text-ink">
                        Fontes que precisam de atenção
                    </h2>
                    <ul className="mt-2 space-y-1.5 text-sm text-[#774708]">
                        {problemas.map((p) => (
                            <li key={p.nome}>
                                <strong className="text-ink">{p.nome}</strong> ({p.status === 'falha' ? 'Falha' : 'Alerta'}):{' '}
                                {p.motivo || 'Verificar execução do crawler'}
                            </li>
                        ))}
                        {anomaliasNorm > 0 && (
                            <li>
                                <strong className="text-ink">Normalização:</strong> {anomaliasNorm} registro(s) ativo(s) no banco com cidade/bairro suspeito.
                            </li>
                        )}
                    </ul>
                </div>
            </div>
        </div>
    );
};

const CardsResumoSaude = ({ linhas, ultimaExecucao, qualidade }) => {
    const totalFontes = linhas.length;
    const qtdProblemas = linhas.filter((l) => l.status !== 'ok').length;
    const qtdSaudaveis = totalFontes - qtdProblemas;
    const anomalias = qualidade?.total_anomalias ?? 0;

    return (
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-muted">Fontes saudáveis</span>
                    <CheckCircle2 size={18} className="text-forest" />
                </div>
                <p className="mt-2 font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-tight tracking-tight text-ink">
                    {qtdSaudaveis}/{totalFontes}
                </p>
                <p className="mt-1 text-sm text-muted">Crawlers operando normalmente</p>
            </div>

            <div className="rounded-xl border border-line bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-muted">Falhas / alertas</span>
                    <AlertTriangle size={18} className={qtdProblemas > 0 ? 'text-[#774708]' : 'text-moss'} />
                </div>
                <p className={`mt-2 font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-tight tracking-tight ${qtdProblemas > 0 ? 'text-[#774708]' : 'text-ink'}`}>
                    {qtdProblemas}
                </p>
                <p className="mt-1 text-sm text-muted">
                    {qtdProblemas > 0 ? 'Requer verificação imediata' : 'Nenhum problema ativo'}
                </p>
            </div>

            <div className="rounded-xl border border-line bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-muted">Última rodada</span>
                    <Clock size={18} className="text-moss" />
                </div>
                <p className="mt-2 font-display text-xl leading-tight tracking-tight text-ink">
                    {ultimaExecucao ? formatarDataHora(ultimaExecucao.executado_em) : 'Sem registro'}
                </p>
                <p className="mt-1 text-sm text-muted">
                    {ultimaExecucao
                        ? `${ultimaExecucao.total_imoveis} imóveis em ${Number(ultimaExecucao.duracao_total_s || 0).toFixed(1)}s`
                        : 'Aguardando próxima execução'}
                </p>
            </div>

            <div className="rounded-xl border border-line bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-muted">Normalização</span>
                    <Sparkles size={18} className={anomalias > 0 ? 'text-[#774708]' : 'text-forest'} />
                </div>
                <p className={`mt-2 font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-tight tracking-tight ${anomalias > 0 ? 'text-[#774708]' : 'text-forest'}`}>
                    {anomalias}
                </p>
                <p className="mt-1 text-sm text-muted">
                    {anomalias > 0 ? 'Registros com texto sujo' : 'Base 100% limpa'}
                </p>
            </div>
        </div>
    );
};

const Monitoramento = () => {
    const navigate = useNavigate();
    const [dados, setDados] = useState(null);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState('');
    const [filtro, setFiltro] = useState('todas');

    const carregar = useCallback(async () => {
        setLoading(true);
        setErro('');
        try {
            const res = await obterSaudeCrawlersApi();
            setDados(res);
        } catch (error) {
            if (error.status === 401) {
                navigate('/corretor/login?redirect=/monitoramento', { replace: true });
                return;
            }
            setErro(error.message || 'Erro ao carregar dados de monitoramento.');
        } finally {
            setLoading(false);
        }
    }, [navigate]);

    useEffect(() => {
        if (!estaAutenticadoCorretor()) {
            navigate('/corretor/login?redirect=/monitoramento', { replace: true });
            return;
        }
        void carregar();
    }, [carregar, navigate]);

    const linhas = useMemo(
        () => unificarFontes(dados?.fontes_banco, dados?.ultima_execucao),
        [dados],
    );

    const linhasFiltradas = useMemo(() => {
        if (filtro === 'problemas') return linhas.filter((l) => l.status !== 'ok');
        if (filtro === 'saudaveis') return linhas.filter((l) => l.status === 'ok');
        return linhas;
    }, [linhas, filtro]);

    const problemas = useMemo(() => linhas.filter((l) => l.status !== 'ok'), [linhas]);
    const qualidade = dados?.qualidade_normalizacao;
    const historico = dados?.historico_execucoes || [];

    return (
        <main className="mx-auto max-w-[1440px] px-4 py-9 sm:px-8 sm:py-12 xl:px-12">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="mb-2 text-sm font-bold uppercase tracking-[.12em] text-muted">
                        Operação · Telemetria
                    </p>
                    <h1 className="font-display text-4xl leading-[1.06] tracking-[-.04em] text-ink md:text-5xl">
                        Qualidade dos dados
                    </h1>
                    <p className="mt-3 text-muted">
                        Acompanhamento da coleta das imobiliárias e integridade da normalização no MongoDB.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        to="/corretor"
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-bold text-ink transition-colors hover:bg-sage"
                    >
                        <ArrowLeft size={15} />
                        <span>Área do corretor</span>
                    </Link>
                    <button
                        type="button"
                        onClick={carregar}
                        disabled={loading}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-4 text-sm font-bold text-white transition-colors hover:bg-forest-hover disabled:opacity-60"
                    >
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                        <span>Atualizar painel</span>
                    </button>
                </div>
            </div>

            {erro && (
                <div className="mb-6 rounded-xl border border-[#e6d4a8] bg-[#f7eedb] p-4 text-sm font-medium text-[#774708]">
                    {erro}
                </div>
            )}

            {loading && !dados ? (
                <div className="rounded-xl border border-line bg-white p-10 text-center text-sm text-muted">
                    Carregando telemetria dos crawlers e auditoria do banco...
                </div>
            ) : (
                <>
                    <BannerAlertas
                        problemas={problemas}
                        anomaliasNorm={qualidade?.total_anomalias || 0}
                    />

                    <CardsResumoSaude
                        linhas={linhas}
                        ultimaExecucao={dados?.ultima_execucao}
                        qualidade={qualidade}
                    />

                    <section className="mb-6 overflow-hidden rounded-xl border border-line bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                            <h2 className="flex items-center gap-2 font-display text-2xl text-ink">
                                <Database size={18} className="text-forest" />
                                Saúde por imobiliária ({linhasFiltradas.length})
                            </h2>
                            <div className="flex flex-wrap items-center gap-2">
                                {[
                                    { id: 'todas', label: `Todas (${linhas.length})` },
                                    { id: 'problemas', label: `Com alertas (${problemas.length})` },
                                    { id: 'saudaveis', label: `Saudáveis (${linhas.length - problemas.length})` },
                                ].map((op) => (
                                    <button
                                        key={op.id}
                                        type="button"
                                        onClick={() => setFiltro(op.id)}
                                        className={`inline-flex min-h-10 items-center rounded-lg px-3.5 text-xs font-bold transition-colors ${
                                            filtro === op.id
                                                ? 'bg-forest text-white'
                                                : 'border border-line bg-white text-ink hover:bg-sage'
                                        }`}
                                    >
                                        {op.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs sm:text-sm">
                                <thead className="border-y border-line bg-sage text-xs font-bold text-forest">
                                    <tr>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Imobiliária</th>
                                        <th className="px-4 py-3 text-right">Ativos no banco</th>
                                        <th className="px-4 py-3 text-right">Última captura</th>
                                        <th className="px-4 py-3">Última atualização</th>
                                        <th className="px-4 py-3 text-right">Tempo</th>
                                        <th className="px-4 py-3">Observação / Erro</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {linhasFiltradas.map((item) => (
                                        <tr key={`${item.nome}-${item.source}`} className="transition-colors hover:bg-paper">
                                            <td className="whitespace-nowrap px-4 py-3">
                                                <BadgeStatus status={item.status} />
                                            </td>
                                            <td className="px-4 py-3 font-bold text-ink">
                                                {item.nome}
                                                {item.source && item.source !== item.nome && (
                                                    <span className="block text-[11px] font-normal text-muted">
                                                        {item.source}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold text-ink">
                                                {item.ativosBanco}
                                            </td>
                                            <td className="px-4 py-3 text-right text-muted">
                                                {item.capturadosUltima !== null ? item.capturadosUltima : '—'}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3 text-muted">
                                                {formatarDataHora(item.ultimaAtualizacao)}
                                                {item.diasSemAtualizar !== null && (
                                                    <span className="ml-1.5 text-[11px] text-muted">
                                                        ({item.diasSemAtualizar}d)
                                                    </span>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3 text-right text-muted">
                                                {item.tempoUltima !== null ? `${Number(item.tempoUltima).toFixed(1)}s` : '—'}
                                            </td>
                                            <td className="max-w-xs truncate px-4 py-3 text-muted" title={item.motivo || ''}>
                                                {item.motivo || '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                        <div className="rounded-xl border border-line bg-white p-5">
                            <h2 className="mb-3 font-display text-2xl text-ink">
                                Auditoria de normalização
                            </h2>
                            <div className="mb-4 grid grid-cols-2 gap-3">
                                <div className="rounded-lg border border-line bg-paper p-3">
                                    <span className="text-xs font-bold text-muted">Cidades suspeitas</span>
                                    <p className="mt-0.5 font-display text-2xl text-ink">
                                        {qualidade?.cidades_sujas ?? 0}
                                    </p>
                                </div>
                                <div className="rounded-lg border border-line bg-paper p-3">
                                    <span className="text-xs font-bold text-muted">Bairros suspeitos</span>
                                    <p className="mt-0.5 font-display text-2xl text-ink">
                                        {qualidade?.bairros_sujos ?? 0}
                                    </p>
                                </div>
                            </div>
                            {qualidade?.exemplos?.length > 0 ? (
                                <ul className="space-y-2 text-xs">
                                    {qualidade.exemplos.map((ex, idx) => (
                                        <li
                                            key={`${ex.campo}-${ex.valor}-${idx}`}
                                            className="rounded-lg border border-[#e6d4a8] bg-[#f7eedb] p-2.5 text-[#774708]"
                                        >
                                            <strong className="text-ink">{ex.imobiliaria || 'Desconhecida'}</strong> — {ex.campo}:{' '}
                                            <code className="break-all font-mono">{ex.valor}</code>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="rounded-lg border border-[#d6dec8] bg-sage p-3 text-xs font-bold text-forest">
                                    Nenhuma anomalia de entidade HTML, UF trocada ou descrição longa encontrada nos imóveis ativos.
                                </p>
                            )}
                        </div>

                        <div className="rounded-xl border border-line bg-white p-5">
                            <h2 className="mb-3 font-display text-2xl text-ink">
                                Histórico das últimas execuções
                            </h2>
                            {historico.length === 0 ? (
                                <p className="rounded-lg border border-line bg-paper p-4 text-xs text-muted">
                                    Ainda não há rodadas registradas na coleção <code className="font-mono">crawler_runs</code>.
                                    O histórico passará a ser preenchido automaticamente na próxima execução do GitHub Actions ou <code className="font-mono">loader_mongo.py</code>.
                                </p>
                            ) : (
                                <div className="space-y-2.5">
                                    {historico.map((run, idx) => {
                                        const r = run.resumo_saude || {};
                                        return (
                                            <div
                                                key={`${run.executado_em}-${idx}`}
                                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-paper p-3 text-xs"
                                            >
                                                <div>
                                                    <p className="font-bold text-ink">
                                                        {formatarDataHora(run.executado_em)}
                                                    </p>
                                                    <p className="text-muted">
                                                        {run.total_imoveis} imóveis · {Number(run.duracao_total_s || 0).toFixed(1)}s
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-1.5 font-bold">
                                                    <span className="rounded-md bg-sage px-2 py-0.5 text-forest">
                                                        {r.ok ?? 0} OK
                                                    </span>
                                                    {(r.alerta ?? 0) > 0 && (
                                                        <span className="rounded-md bg-[#f7eedb] px-2 py-0.5 text-[#774708]">
                                                            {r.alerta} Alerta
                                                        </span>
                                                    )}
                                                    {(r.falha ?? 0) > 0 && (
                                                        <span className="rounded-md bg-[#f7eadb] px-2 py-0.5 text-[#8a2c14]">
                                                            {r.falha} Falha
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </main>
    );
};

export default Monitoramento;
